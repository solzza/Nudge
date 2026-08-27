import AVFoundation
import CoreGraphics
import CoreVideo
import Foundation
import ImageIO

func fail(_ message: String) -> Never {
    FileHandle.standardError.write(Data((message + "\n").utf8))
    exit(1)
}

guard CommandLine.arguments.count == 7 else {
    fail("usage: encode_video_v2 <frames-directory> <output.mp4> <fps> <bitrate> <width> <height>")
}

let framesDirectory = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
let outputURL = URL(fileURLWithPath: CommandLine.arguments[2])
guard let fps = Int32(CommandLine.arguments[3]),
      let bitrate = Int(CommandLine.arguments[4]),
      let width = Int(CommandLine.arguments[5]),
      let height = Int(CommandLine.arguments[6]) else {
    fail("fps, bitrate, width, and height must be integers")
}

let fileManager = FileManager.default
let frameURLs = (try? fileManager.contentsOfDirectory(
    at: framesDirectory,
    includingPropertiesForKeys: nil,
    options: [.skipsHiddenFiles]
).filter { $0.pathExtension.lowercased() == "jpg" }.sorted { $0.lastPathComponent < $1.lastPathComponent }) ?? []

guard !frameURLs.isEmpty else { fail("no JPG frames found") }
try? fileManager.removeItem(at: outputURL)

let writer: AVAssetWriter
do {
    writer = try AVAssetWriter(outputURL: outputURL, fileType: .mp4)
} catch {
    fail("could not create video writer: \(error)")
}

let settings: [String: Any] = [
    AVVideoCodecKey: AVVideoCodecType.h264,
    AVVideoWidthKey: width,
    AVVideoHeightKey: height,
    AVVideoCompressionPropertiesKey: [
        AVVideoAverageBitRateKey: bitrate,
        AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel,
        AVVideoMaxKeyFrameIntervalKey: Int(fps) * 2,
    ],
]

let input = AVAssetWriterInput(mediaType: .video, outputSettings: settings)
input.expectsMediaDataInRealTime = false
let attributes: [String: Any] = [
    kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
    kCVPixelBufferWidthKey as String: width,
    kCVPixelBufferHeightKey as String: height,
]
let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: attributes)
guard writer.canAdd(input) else { fail("video input is not supported") }
writer.add(input)
guard writer.startWriting() else {
    if let nsError = writer.error as NSError? {
        fail("could not start writer: domain=\(nsError.domain) code=\(nsError.code) details=\(nsError.userInfo)")
    }
    fail("could not start writer: unknown error")
}
writer.startSession(atSourceTime: .zero)
guard let pool = adaptor.pixelBufferPool else { fail("pixel buffer pool unavailable") }
let colorSpace = CGColorSpaceCreateDeviceRGB()

for (index, frameURL) in frameURLs.enumerated() {
    autoreleasepool {
        while !input.isReadyForMoreMediaData { Thread.sleep(forTimeInterval: 0.002) }
        guard let source = CGImageSourceCreateWithURL(frameURL as CFURL, nil),
              let cgImage = CGImageSourceCreateImageAtIndex(source, 0, nil) else {
            fail("could not decode \(frameURL.lastPathComponent)")
        }
        var optionalBuffer: CVPixelBuffer?
        guard CVPixelBufferPoolCreatePixelBuffer(nil, pool, &optionalBuffer) == kCVReturnSuccess,
              let pixelBuffer = optionalBuffer else { fail("could not allocate pixel buffer") }
        CVPixelBufferLockBaseAddress(pixelBuffer, [])
        guard let baseAddress = CVPixelBufferGetBaseAddress(pixelBuffer),
              let context = CGContext(
                data: baseAddress,
                width: width,
                height: height,
                bitsPerComponent: 8,
                bytesPerRow: CVPixelBufferGetBytesPerRow(pixelBuffer),
                space: colorSpace,
                bitmapInfo: CGBitmapInfo.byteOrder32Little.rawValue | CGImageAlphaInfo.premultipliedFirst.rawValue
              ) else { fail("could not create frame context") }
        context.interpolationQuality = .high
        context.draw(cgImage, in: CGRect(x: 0, y: 0, width: width, height: height))
        CVPixelBufferUnlockBaseAddress(pixelBuffer, [])
        let time = CMTime(value: CMTimeValue(index), timescale: fps)
        guard adaptor.append(pixelBuffer, withPresentationTime: time) else {
            fail("could not append frame \(index): \(writer.error?.localizedDescription ?? "unknown error")")
        }
        if index % 150 == 0 { print("Encoded frame \(index + 1) of \(frameURLs.count)") }
    }
}

input.markAsFinished()
let group = DispatchGroup()
group.enter()
writer.finishWriting { group.leave() }
group.wait()
guard writer.status == .completed else { fail("video encoding failed: \(writer.error?.localizedDescription ?? "unknown error")") }
print("Encoded \(frameURLs.count) frames to \(outputURL.path)")
