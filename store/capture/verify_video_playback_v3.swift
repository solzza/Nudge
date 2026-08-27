import AVFoundation
import Foundation

func fail(_ message: String) -> Never {
    FileHandle.standardError.write(Data((message + "\n").utf8))
    exit(1)
}

guard CommandLine.arguments.count == 2 else {
    fail("usage: verify_video_playback_v3 <video.mp4>")
}

let url = URL(fileURLWithPath: CommandLine.arguments[1])
let asset = AVURLAsset(url: url)
guard let videoTrack = asset.tracks(withMediaType: .video).first else {
    fail("video track missing")
}

let generator = AVAssetImageGenerator(asset: asset)
generator.appliesPreferredTrackTransform = true
generator.requestedTimeToleranceBefore = CMTime(value: 1, timescale: 60)
generator.requestedTimeToleranceAfter = CMTime(value: 1, timescale: 60)

for seconds in [0.0, 0.5, 1.0, 2.0, 4.0, 8.0, 14.0, 20.0, 29.0, 37.0, 39.5] {
    let requested = CMTime(seconds: seconds, preferredTimescale: 600)
    do {
        var actual = CMTime.zero
        let image = try generator.copyCGImage(at: requested, actualTime: &actual)
        print(String(format: "decoded %.2fs -> %.3fs (%dx%d)", seconds, CMTimeGetSeconds(actual), image.width, image.height))
    } catch {
        fail(String(format: "decode failed at %.2fs: %@", seconds, String(describing: error)))
    }
}

do {
    let reader = try AVAssetReader(asset: asset)
    let output = AVAssetReaderTrackOutput(
        track: videoTrack,
        outputSettings: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA]
    )
    output.alwaysCopiesSampleData = false
    guard reader.canAdd(output) else { fail("cannot add sequential video reader") }
    reader.add(output)
    guard reader.startReading() else { fail("cannot start sequential reader: \(reader.error?.localizedDescription ?? "unknown")") }

    var frames = 0
    var lastTime = CMTime.zero
    while let sample = output.copyNextSampleBuffer() {
        frames += 1
        lastTime = CMSampleBufferGetPresentationTimeStamp(sample)
    }
    guard reader.status == .completed else {
        fail("sequential decode stopped after \(frames) frames: \(reader.error?.localizedDescription ?? "unknown")")
    }
    print("sequentially decoded \(frames) frames through \(String(format: "%.3f", CMTimeGetSeconds(lastTime)))s")
}
