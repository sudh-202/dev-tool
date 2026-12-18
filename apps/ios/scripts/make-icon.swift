// Renders the 1024x1024 app icon: dark gradient + the web app's blue mark (public/favicon.svg).
// Usage: swift scripts/make-icon.swift <favicon.svg> <out.png>
import AppKit
import CoreGraphics

let args = CommandLine.arguments
guard args.count == 3, let svg = NSImage(contentsOf: URL(fileURLWithPath: args[1])) else {
    FileHandle.standardError.write(Data("usage: make-icon.swift favicon.svg out.png\n".utf8)); exit(1)
}
let size = 1024
let cs = CGColorSpace(name: CGColorSpace.sRGB)!
let ctx = CGContext(data: nil, width: size, height: size, bitsPerComponent: 8, bytesPerRow: 0, space: cs,
                    bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!

func color(_ r: CGFloat, _ g: CGFloat, _ b: CGFloat, _ a: CGFloat = 1) -> CGColor {
    CGColor(colorSpace: cs, components: [r, g, b, a])!
}
let bg = CGGradient(colorsSpace: cs, colors: [color(0.12, 0.13, 0.19), color(0.02, 0.02, 0.05)] as CFArray, locations: [0, 1])!
ctx.drawLinearGradient(bg, start: CGPoint(x: 0, y: CGFloat(size)), end: CGPoint(x: CGFloat(size), y: 0), options: [])
let glow = CGGradient(colorsSpace: cs, colors: [color(0, 0.49, 0.99, 0.38), color(0, 0.49, 0.99, 0)] as CFArray, locations: [0, 1])!
ctx.drawRadialGradient(glow, startCenter: CGPoint(x: 512, y: 512), startRadius: 0,
                       endCenter: CGPoint(x: 512, y: 512), endRadius: 440, options: [])

let mark: CGFloat = 560
let gc = NSGraphicsContext(cgContext: ctx, flipped: false)
NSGraphicsContext.saveGraphicsState()
NSGraphicsContext.current = gc
svg.draw(in: NSRect(x: (CGFloat(size) - mark) / 2, y: (CGFloat(size) - mark) / 2, width: mark, height: mark),
         from: .zero, operation: .sourceOver, fraction: 1)
NSGraphicsContext.restoreGraphicsState()

let rep = NSBitmapImageRep(cgImage: ctx.makeImage()!)
try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: args[2]))
