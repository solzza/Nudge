import AVFoundation
import Foundation

guard CommandLine.arguments.count == 2 else {
    FileHandle.standardError.write(Data("usage: verify_video_v3 <video.mp4>\n".utf8))
    exit(1)
}

let url = URL(fileURLWithPath: CommandLine.arguments[1])
let asset = AVURLAsset(url: url)
guard let video = asset.tracks(withMediaType: .video).first else {
    FileHandle.standardError.write(Data("video track missing\n".utf8))
    exit(1)
}

let transformed = video.naturalSize.applying(video.preferredTransform)
let audio = asset.tracks(withMediaType: .audio).first
let videoCodec: String = {
    guard let rawDescription = video.formatDescriptions.first else { return "unknown" }
    let description = rawDescription as! CMFormatDescription
    let subtype = CMFormatDescriptionGetMediaSubType(description)
    let bytes: [UInt8] = [
        UInt8((subtype >> 24) & 0xff),
        UInt8((subtype >> 16) & 0xff),
        UInt8((subtype >> 8) & 0xff),
        UInt8(subtype & 0xff),
    ]
    return String(bytes: bytes, encoding: .ascii) ?? "unknown"
}()
let result: [String: Any] = [
    "durationSeconds": CMTimeGetSeconds(asset.duration),
    "width": abs(transformed.width),
    "height": abs(transformed.height),
    "nominalFrameRate": video.nominalFrameRate,
    "videoCodec": videoCodec,
    "hasAudio": audio != nil,
    "audioSampleRate": audio?.naturalTimeScale ?? 0,
]

let data = try JSONSerialization.data(withJSONObject: result, options: [.prettyPrinted, .sortedKeys])
print(String(decoding: data, as: UTF8.self))
