import AVFoundation
import CoreGraphics
import CoreVideo
import Foundation
import ImageIO

func fail(_ message: String) -> Never {
    FileHandle.standardError.write(Data((message + "\n").utf8))
    exit(1)
}

guard CommandLine.arguments.count == 5 else {
    fail("usage: encode_video <frames-directory> <output.mp4> <fps> <bitrate>")
}

let framesDirectory = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
let outputURL = URL(fileURLWithPath: CommandLine.arguments[2])
guard let fps = Int32(CommandLine.arguments[3]), let bitrate = Int(CommandLine.arguments[4]) else {
    fail("fps and bitrate must be integers")
}

let fileManager = FileManager.default
let frameURLs = (try? fileManager.contentsOfDirectory(
    at: framesDirectory,
    includingPropertiesForKeys: nil,
    options: [.skipsHiddenFiles]
).filter { $0.pathExtension.lowercased() == "jpg" }.sorted { $0.lastPathComponent < $1.lastPathComponent }) ?? []

guard !frameURLs.isEmpty else { fail("no JPG frames found") }
try? fileManager.removeItem(at: outputURL)

let width = 1280
let height = 720
let useProResIntermediate = outputURL.pathExtension.lowercased() == "mov"
let writer: AVAssetWriter
do {
    writer = try AVAssetWriter(outputURL: outputURL, fileType: useProResIntermediate ? .mov : .mp4)
} catch {
    fail("could not create video writer: \(error)")
}

let settings: [String: Any]
if useProResIntermediate {
    settings = [
        AVVideoCodecKey: AVVideoCodecType.proRes422,
        AVVideoWidthKey: width,
        AVVideoHeightKey: height,
    ]
} else {
    settings = [
        AVVideoCodecKey: AVVideoCodecType.h264,
        AVVideoWidthKey: width,
        AVVideoHeightKey: height,
        AVVideoCompressionPropertiesKey: [
            AVVideoAverageBitRateKey: bitrate,
            AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel,
            AVVideoMaxKeyFrameIntervalKey: Int(fps) * 2,
        ],
    ]
}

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
    while !input.isReadyForMoreMediaData {
        Thread.sleep(forTimeInterval: 0.002)
    }
    guard let source = CGImageSourceCreateWithURL(frameURL as CFURL, nil),
          let cgImage = CGImageSourceCreateImageAtIndex(source, 0, nil) else {
        fail("could not decode \(frameURL.lastPathComponent)")
    }
    var optionalBuffer: CVPixelBuffer?
    let status = CVPixelBufferPoolCreatePixelBuffer(nil, pool, &optionalBuffer)
    guard status == kCVReturnSuccess, let pixelBuffer = optionalBuffer else {
        fail("could not allocate pixel buffer")
    }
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
          ) else {
        fail("could not create frame context")
    }
    context.interpolationQuality = .high
    context.draw(cgImage, in: CGRect(x: 0, y: 0, width: width, height: height))
    CVPixelBufferUnlockBaseAddress(pixelBuffer, [])
    let presentationTime = CMTime(value: CMTimeValue(index), timescale: fps)
    guard adaptor.append(pixelBuffer, withPresentationTime: presentationTime) else {
        fail("could not append frame \(index): \(writer.error?.localizedDescription ?? "unknown error")")
    }
}

input.markAsFinished()
let group = DispatchGroup()
group.enter()
writer.finishWriting { group.leave() }
group.wait()

guard writer.status == .completed else {
    fail("video encoding failed: \(writer.error?.localizedDescription ?? "unknown error")")
}
print("Encoded \(frameURLs.count) frames to \(outputURL.path)")
