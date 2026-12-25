import AppKit
import CoreGraphics
import Foundation

guard CommandLine.arguments.count >= 2 else {
    fputs("Usage: generate_icon <output_iconset_dir>\n", stderr)
    exit(1)
}

let outDir = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
try FileManager.default.createDirectory(at: outDir, withIntermediateDirectories: true)

func renderIcon(size: Int) -> NSBitmapImageRep {
    let rep = NSBitmapImageRep(
        bitmapDataPlanes: nil,
        pixelsWide: size,
        pixelsHigh: size,
        bitsPerSample: 8,
        samplesPerPixel: 4,
        hasAlpha: true,
        isPlanar: false,
        colorSpaceName: .deviceRGB,
        bytesPerRow: 0,
        bitsPerPixel: 0
    )!
    NSGraphicsContext.saveGraphicsState()
    let ctx = NSGraphicsContext(bitmapImageRep: rep)!
    NSGraphicsContext.current = ctx
    let cg = ctx.cgContext

    let s = CGFloat(size)
    let pad = s * 0.08
    let rect = CGRect(x: pad, y: pad, width: s - pad * 2, height: s - pad * 2)
    let corner = s * 0.21

    let clipPath = NSBezierPath(roundedRect: rect, xRadius: corner, yRadius: corner)
    clipPath.addClip()

    // Background gradient (deep slate-navy to rich Desmos blue)
    let cs = CGColorSpaceCreateDeviceRGB()
    let colors = [
        NSColor(calibratedRed: 0.09, green: 0.14, blue: 0.24, alpha: 1.0).cgColor,
        NSColor(calibratedRed: 0.16, green: 0.36, blue: 0.62, alpha: 1.0).cgColor,
    ] as CFArray
    let grad = CGGradient(colorsSpace: cs, colors: colors, locations: [0.0, 1.0])!
    cg.drawLinearGradient(
        grad,
        start: CGPoint(x: 0, y: s),
        end: CGPoint(x: s, y: 0),
        options: []
    )

    // Subtle gridlines
    cg.setStrokeColor(NSColor(white: 1.0, alpha: 0.13).cgColor)
    cg.setLineWidth(max(1.0, s * 0.008))
    let gridSteps = 6
    let step = rect.width / CGFloat(gridSteps)
    for i in 1..<gridSteps {
        let x = rect.minX + step * CGFloat(i)
        let y = rect.minY + step * CGFloat(i)
        cg.move(to: CGPoint(x: x, y: rect.minY))
        cg.addLine(to: CGPoint(x: x, y: rect.maxY))
        cg.move(to: CGPoint(x: rect.minX, y: y))
        cg.addLine(to: CGPoint(x: rect.maxX, y: y))
    }
    cg.strokePath()

    // Crisp axes
    cg.setStrokeColor(NSColor(white: 1.0, alpha: 0.45).cgColor)
    cg.setLineWidth(max(1.5, s * 0.016))
    cg.move(to: CGPoint(x: rect.minX, y: rect.midY))
    cg.addLine(to: CGPoint(x: rect.maxX, y: rect.midY))
    cg.move(to: CGPoint(x: rect.midX, y: rect.minY))
    cg.addLine(to: CGPoint(x: rect.midX, y: rect.maxY))
    cg.strokePath()

    // Secondary parabola curve
    let paraPath = CGMutablePath()
    let samples = 120
    for i in 0...samples {
        let t = -1.0 + 2.0 * CGFloat(i) / CGFloat(samples)
        let x = rect.midX + t * rect.width * 0.42
        let y = rect.midY - rect.height * 0.24 + (t * t) * rect.height * 0.56
        if i == 0 { paraPath.move(to: CGPoint(x: x, y: y)) }
        else { paraPath.addLine(to: CGPoint(x: x, y: y)) }
    }
    cg.setLineCap(.round)
    cg.setLineJoin(.round)
    cg.setStrokeColor(NSColor(calibratedRed: 0.99, green: 0.55, blue: 0.30, alpha: 0.95).cgColor)
    cg.setLineWidth(max(2.0, s * 0.036))
    cg.addPath(paraPath)
    cg.strokePath()

    // Primary glowing sine wave curve
    let sinPath = CGMutablePath()
    for i in 0...samples {
        let t = -1.0 + 2.0 * CGFloat(i) / CGFloat(samples)
        let x = rect.midX + t * rect.width * 0.44
        let y = rect.midY + sin(t * CGFloat.pi * 1.15) * rect.height * 0.28
        if i == 0 { sinPath.move(to: CGPoint(x: x, y: y)) }
        else { sinPath.addLine(to: CGPoint(x: x, y: y)) }
    }
    cg.setStrokeColor(NSColor(calibratedRed: 0.32, green: 0.92, blue: 0.85, alpha: 0.35).cgColor)
    cg.setLineWidth(max(4.0, s * 0.095))
    cg.addPath(sinPath)
    cg.strokePath()

    cg.setStrokeColor(NSColor(calibratedRed: 0.62, green: 0.98, blue: 0.94, alpha: 1.0).cgColor)
    cg.setLineWidth(max(2.5, s * 0.048))
    cg.addPath(sinPath)
    cg.strokePath()

    // Highlighted intersection dot
    let dotR = s * 0.062
    let dotCenter = CGPoint(x: rect.midX, y: rect.midY)
    cg.setFillColor(NSColor.white.cgColor)
    cg.fillEllipse(in: CGRect(x: dotCenter.x - dotR, y: dotCenter.y - dotR, width: dotR * 2, height: dotR * 2))
    let innerR = dotR * 0.56
    cg.setFillColor(NSColor(calibratedRed: 0.16, green: 0.36, blue: 0.62, alpha: 1.0).cgColor)
    cg.fillEllipse(in: CGRect(x: dotCenter.x - innerR, y: dotCenter.y - innerR, width: innerR * 2, height: innerR * 2))

    // Subtle inner rim highlight
    let rim = NSBezierPath(roundedRect: rect.insetBy(dx: s * 0.008, dy: s * 0.008), xRadius: corner, yRadius: corner)
    rim.lineWidth = max(1.0, s * 0.014)
    NSColor(white: 1.0, alpha: 0.22).setStroke()
    rim.stroke()

    NSGraphicsContext.restoreGraphicsState()
    return rep
}

let specs: [(String, Int)] = [
    ("icon_16x16.png", 16),
    ("icon_16x16@2x.png", 32),
    ("icon_32x32.png", 32),
    ("icon_32x32@2x.png", 64),
    ("icon_128x128.png", 128),
    ("icon_128x128@2x.png", 256),
    ("icon_256x256.png", 256),
    ("icon_256x256@2x.png", 512),
    ("icon_512x512.png", 512),
    ("icon_512x512@2x.png", 1024),
]

for (name, px) in specs {
    let rep = renderIcon(size: px)
    let data = rep.representation(using: .png, properties: [:])!
    try data.write(to: outDir.appendingPathComponent(name))
}
print("Generated iconset in \(outDir.path)")
