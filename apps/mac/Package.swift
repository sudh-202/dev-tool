// swift-tools-version:5.9
// DevTools for Mac: a small AppKit window around the live site. Build with apps/mac/build.sh.
import PackageDescription

let package = Package(
    name: "DevTools",
    platforms: [.macOS(.v13)],
    targets: [
        .executableTarget(name: "DevTools", path: "Sources/DevTools"),
    ]
)
