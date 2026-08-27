import AVFoundation
import Foundation

func fail(_ message: String) -> Never {
    FileHandle.standardError.write(Data((message + "\n").utf8))
    exit(1)
}

guard CommandLine.arguments.count == 4 else {
    fail("usage: mux_video_audio <video.mp4> <audio.wav> <output.mp4>")
}

let videoURL = URL(fileURLWithPath: CommandLine.arguments[1])
let audioURL = URL(fileURLWithPath: CommandLine.arguments[2])
let outputURL = URL(fileURLWithPath: CommandLine.arguments[3])
let videoAsset = AVURLAsset(url: videoURL)
let audioAsset = AVURLAsset(url: audioURL)
guard let videoTrack = videoAsset.tracks(withMediaType: .video).first,
      let audioTrack = audioAsset.tracks(withMediaType: .audio).first else {
    fail("source video or audio track is missing")
}

let composition = AVMutableComposition()
guard let compositionVideo = composition.addMutableTrack(withMediaType: .video, preferredTrackID: kCMPersistentTrackID_Invalid),
      let compositionAudio = composition.addMutableTrack(withMediaType: .audio, preferredTrackID: kCMPersistentTrackID_Invalid) else {
    fail("could not create composition tracks")
}

do {
    try compositionVideo.insertTimeRange(CMTimeRange(start: .zero, duration: videoAsset.duration), of: videoTrack, at: .zero)
    let audioDuration = CMTimeMinimum(audioAsset.duration, videoAsset.duration)
    try compositionAudio.insertTimeRange(CMTimeRange(start: .zero, duration: audioDuration), of: audioTrack, at: .zero)
} catch {
    fail("could not build composition: \(error)")
}

compositionVideo.preferredTransform = videoTrack.preferredTransform
try? FileManager.default.removeItem(at: outputURL)
guard let exporter = AVAssetExportSession(asset: composition, presetName: AVAssetExportPresetHighestQuality) else {
    fail("could not create exporter")
}
exporter.outputURL = outputURL
exporter.outputFileType = .mp4
exporter.shouldOptimizeForNetworkUse = true

let group = DispatchGroup()
group.enter()
exporter.exportAsynchronously { group.leave() }
group.wait()
guard exporter.status == .completed else {
    fail("mux failed: \(exporter.error?.localizedDescription ?? "unknown error")")
}
print("Muxed video and audio to \(outputURL.path)")
