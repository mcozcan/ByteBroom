// ByteBroom logo generator.
// Usage: swift icon.swift <out-dir>
//   -> <out-dir>/icon_1024.png  (app icon, macOS grid)
//   -> <out-dir>/logo.png       (wordmark banner for README)
import AppKit

func rgb(_ hex: UInt32, _ a: CGFloat = 1) -> CGColor {
    CGColor(srgbRed: CGFloat((hex >> 16) & 0xFF) / 255, green: CGFloat((hex >> 8) & 0xFF) / 255,
            blue: CGFloat(hex & 0xFF) / 255, alpha: a)
}

func gradient(_ colors: [CGColor], _ locs: [CGFloat]? = nil) -> CGGradient {
    CGGradient(colorsSpace: CGColorSpace(name: CGColorSpace.sRGB), colors: colors as CFArray, locations: locs)!
}

func makeContext(_ w: Int, _ h: Int) -> CGContext {
    CGContext(data: nil, width: w, height: h, bitsPerComponent: 8, bytesPerRow: 0,
              space: CGColorSpace(name: CGColorSpace.sRGB)!,
              bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
}

func save(_ ctx: CGContext, _ path: String) {
    let rep = NSBitmapImageRep(cgImage: ctx.makeImage()!)
    try! rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: path))
}

/// Draws the ByteBroom icon into a square `r` (r is the full 1024-style canvas; body uses the macOS 824/1024 grid).
func drawIcon(_ ctx: CGContext, _ r: CGRect) {
    let s = r.width / 1024
    func P(_ x: CGFloat, _ y: CGFloat) -> CGPoint { CGPoint(x: r.minX + x * s, y: r.minY + y * s) }

    let body = CGRect(x: r.minX + 100 * s, y: r.minY + 100 * s, width: 824 * s, height: 824 * s)
    let shape = CGPath(roundedRect: body, cornerWidth: 185 * s, cornerHeight: 185 * s, transform: nil)

    // Drop shadow
    ctx.saveGState()
    ctx.setShadow(offset: CGSize(width: 0, height: -12 * s), blur: 30 * s, color: rgb(0x000000, 0.45))
    ctx.addPath(shape); ctx.setFillColor(rgb(0x070A14)); ctx.fillPath()
    ctx.restoreGState()

    ctx.saveGState()
    ctx.addPath(shape); ctx.clip()

    // Background: deep navy with aurora glows
    ctx.drawLinearGradient(gradient([rgb(0x141A33), rgb(0x070912)]),
                           start: P(512, 924), end: P(512, 100), options: [])
    ctx.drawRadialGradient(gradient([rgb(0x22E3FF, 0.30), rgb(0x22E3FF, 0)]),
                           startCenter: P(250, 820), startRadius: 0, endCenter: P(250, 820), endRadius: 520 * s, options: [])
    ctx.drawRadialGradient(gradient([rgb(0xA855F7, 0.30), rgb(0xA855F7, 0)]),
                           startCenter: P(820, 200), startRadius: 0, endCenter: P(820, 200), endRadius: 560 * s, options: [])

    // Oscilloscope grid
    ctx.setLineWidth(2 * s)
    ctx.setStrokeColor(rgb(0xFFFFFF, 0.055))
    for i in stride(from: 100 + 103, to: 924, by: 103) {
        ctx.move(to: P(CGFloat(i), 100)); ctx.addLine(to: P(CGFloat(i), 924))
        ctx.move(to: P(100, CGFloat(i))); ctx.addLine(to: P(924, CGFloat(i)))
    }
    ctx.strokePath()

    // Broom, drawn upright around its binding and then tilted.
    func glowFill(_ path: CGPath, _ glow: CGColor, _ grad: CGGradient, _ a: CGPoint, _ b: CGPoint, blur: CGFloat = 50) {
        ctx.saveGState()
        ctx.setShadow(offset: .zero, blur: blur * s, color: glow)
        ctx.addPath(path); ctx.setFillColor(glow); ctx.fillPath()
        ctx.restoreGState()
        ctx.saveGState()
        ctx.addPath(path); ctx.clip()
        ctx.drawLinearGradient(grad, start: a, end: b, options: [.drawsBeforeStartLocation, .drawsAfterEndLocation])
        ctx.restoreGState()
    }
    var t = CGAffineTransform(translationX: P(545, 575).x, y: P(545, 575).y).rotated(by: -35 * .pi / 180).scaledBy(x: s, y: s)

    let handle = CGMutablePath()
    handle.move(to: .zero, transform: t); handle.addLine(to: CGPoint(x: 0, y: 380), transform: t)
    let handleShape = handle.copy(strokingWithWidth: 40 * s, lineCap: .round, lineJoin: .round, miterLimit: 10)
    glowFill(handleShape, rgb(0x4F7BFF, 0.85), gradient([rgb(0x22E3FF), rgb(0x4F7BFF), rgb(0xC06BFF)], [0, 0.5, 1]),
             CGPoint(x: 0, y: 380).applying(t), CGPoint.zero.applying(t))

    let bristles = CGMutablePath()
    bristles.move(to: CGPoint(x: -62, y: -20), transform: t)
    bristles.addLine(to: CGPoint(x: 62, y: -20), transform: t)
    bristles.addQuadCurve(to: CGPoint(x: 150, y: -300), control: CGPoint(x: 120, y: -150), transform: t)
    bristles.addQuadCurve(to: CGPoint(x: -150, y: -300), control: CGPoint(x: 0, y: -330), transform: t)
    bristles.addQuadCurve(to: CGPoint(x: -62, y: -20), control: CGPoint(x: -120, y: -150), transform: t)
    bristles.closeSubpath()
    glowFill(bristles, rgb(0xFF7A59, 0.8), gradient([rgb(0xFFD36E), rgb(0xFFB347), rgb(0xFF5C7A)], [0, 0.45, 1]),
             CGPoint(x: 0, y: -20).applying(t), CGPoint(x: 0, y: -310).applying(t), blur: 60)

    // Bristle lines
    ctx.saveGState()
    ctx.addPath(bristles); ctx.clip()
    ctx.setStrokeColor(rgb(0x7A1E2E, 0.35)); ctx.setLineWidth(7 * s); ctx.setLineCap(.round)
    for i in -3...3 {
        let x = CGFloat(i)
        ctx.move(to: CGPoint(x: x * 16, y: -60).applying(t))
        ctx.addLine(to: CGPoint(x: x * 40, y: -290).applying(t))
    }
    ctx.strokePath()
    ctx.restoreGState()

    // Binding band
    let band = CGPath(roundedRect: CGRect(x: -78, y: -40, width: 156, height: 62), cornerWidth: 22, cornerHeight: 22, transform: &t)
    glowFill(band, rgb(0xC06BFF, 0.7), gradient([rgb(0xE9D5FF), rgb(0xC06BFF)]),
             CGPoint(x: 0, y: 22).applying(t), CGPoint(x: 0, y: -40).applying(t), blur: 30)

    // Swept bytes
    let bytes: [(CGFloat, CGFloat, CGFloat, UInt32)] = [(205, 215, 74, 0x22E3FF), (318, 150, 50, 0x4F7BFF),
                                                        (172, 335, 40, 0xC06BFF), (420, 205, 30, 0x22E3FF),
                                                        (285, 270, 24, 0xC06BFF)]
    for (x, y, d, c) in bytes {
        let rect = CGRect(x: P(x, y).x - d * s / 2, y: P(x, y).y - d * s / 2, width: d * s, height: d * s)
        var rot = CGAffineTransform(translationX: rect.midX, y: rect.midY).rotated(by: (x - 250) / 300)
            .translatedBy(x: -rect.midX, y: -rect.midY)
        let sq = CGPath(roundedRect: rect, cornerWidth: d * 0.26 * s, cornerHeight: d * 0.26 * s, transform: &rot)
        ctx.saveGState()
        ctx.setShadow(offset: .zero, blur: 34 * s, color: rgb(c, 0.95))
        ctx.addPath(sq); ctx.setFillColor(rgb(c)); ctx.fillPath()
        ctx.restoreGState()
        ctx.saveGState()
        ctx.addPath(sq); ctx.setFillColor(rgb(0xFFFFFF, 0.28)); ctx.fillPath()
        ctx.restoreGState()
    }
    ctx.restoreGState()

    // Inner rim highlight
    ctx.saveGState()
    ctx.addPath(CGPath(roundedRect: body.insetBy(dx: 2 * s, dy: 2 * s), cornerWidth: 183 * s, cornerHeight: 183 * s, transform: nil))
    ctx.setLineWidth(4 * s); ctx.setStrokeColor(rgb(0xFFFFFF, 0.12)); ctx.strokePath()
    ctx.restoreGState()
}

let outDir = CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : "."

// 1) App icon
let iconCtx = makeContext(1024, 1024)
drawIcon(iconCtx, CGRect(x: 0, y: 0, width: 1024, height: 1024))
save(iconCtx, outDir + "/icon_1024.png")

// 2) Wordmark banner
let W = 1600, H = 520
let b = makeContext(W, H)
let banner = CGPath(roundedRect: CGRect(x: 0, y: 0, width: W, height: H), cornerWidth: 48, cornerHeight: 48, transform: nil)
b.addPath(banner); b.clip()
b.drawLinearGradient(gradient([rgb(0x10152A), rgb(0x06080F)]), start: CGPoint(x: 0, y: CGFloat(H)), end: CGPoint(x: CGFloat(W), y: 0), options: [])
b.drawRadialGradient(gradient([rgb(0x22E3FF, 0.16), rgb(0x22E3FF, 0)]), startCenter: CGPoint(x: 260, y: 420), startRadius: 0,
                     endCenter: CGPoint(x: 260, y: 420), endRadius: 600, options: [])
b.drawRadialGradient(gradient([rgb(0xA855F7, 0.16), rgb(0xA855F7, 0)]), startCenter: CGPoint(x: 1400, y: 80), startRadius: 0,
                     endCenter: CGPoint(x: 1400, y: 80), endRadius: 700, options: [])
drawIcon(b, CGRect(x: 40, y: 30, width: 460, height: 460))

NSGraphicsContext.current = NSGraphicsContext(cgContext: b, flipped: false)
func rounded(_ size: CGFloat, _ weight: NSFont.Weight) -> NSFont {
    let f = NSFont.systemFont(ofSize: size, weight: weight)
    return NSFont(descriptor: f.fontDescriptor.withDesign(.rounded) ?? f.fontDescriptor, size: size) ?? f
}
let title = NSMutableAttributedString(string: "Byte", attributes: [.font: rounded(138, .bold), .foregroundColor: NSColor.white])
title.append(NSAttributedString(string: "Broom", attributes: [
    .font: rounded(138, .bold),
    .foregroundColor: NSColor(srgbRed: 1, green: 0xA8 / 255, blue: 0x4C / 255, alpha: 1)]))
title.draw(at: CGPoint(x: 540, y: 240))
NSAttributedString(string: "Disk cleaner for Mac, Windows & Linux", attributes: [
    .font: rounded(44, .medium), .foregroundColor: NSColor(white: 1, alpha: 0.55), .kern: 1.0,
]).draw(at: CGPoint(x: 546, y: 150))
save(b, outDir + "/logo.png")
print("ok")
