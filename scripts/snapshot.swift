// Renders src/index.html in WebKit (the engine Tauri uses on macOS) with the fake API
// from demo-tauri.js and saves a PNG. For README screenshots and design checks.
// Usage: swift scripts/snapshot.swift out.png [width height] [js to run after load]
import AppKit
import WebKit

let args = CommandLine.arguments
let out = args[1]
let w = args.count > 3 ? Double(args[2])! : 1180
let h = args.count > 3 ? Double(args[3])! : 820
let after = args.count > 4 ? args[4] : ""
let root = URL(fileURLWithPath: #filePath).deletingLastPathComponent().deletingLastPathComponent()

final class Delegate: NSObject, WKNavigationDelegate {
    func webView(_ web: WKWebView, didFinish navigation: WKNavigation!) {
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) {
            web.evaluateJavaScript(after) { _, err in
                if let err { FileHandle.standardError.write("js: \(err)\n".data(using: .utf8)!) }
                DispatchQueue.main.asyncAfter(deadline: .now() + 1.0) {
                    web.takeSnapshot(with: nil) { img, _ in
                        guard let img, let tiff = img.tiffRepresentation, let rep = NSBitmapImageRep(data: tiff),
                              let png = rep.representation(using: .png, properties: [:]) else { exit(1) }
                        try! png.write(to: URL(fileURLWithPath: out))
                        exit(0)
                    }
                }
            }
        }
    }
}

let app = NSApplication.shared
app.setActivationPolicy(.prohibited)
let config = WKWebViewConfiguration()
let demo = try! String(contentsOf: root.appendingPathComponent("scripts/demo-tauri.js"), encoding: .utf8)
let reset = "localStorage.clear();"
config.userContentController.addUserScript(WKUserScript(source: reset + demo, injectionTime: .atDocumentStart, forMainFrameOnly: true))
let window = NSWindow(contentRect: NSRect(x: -4000, y: 0, width: w, height: h), styleMask: [.borderless], backing: .buffered, defer: false)
let web = WKWebView(frame: NSRect(x: 0, y: 0, width: w, height: h), configuration: config)
window.contentView = web
window.orderBack(nil)
let delegate = Delegate()
web.navigationDelegate = delegate
let src = root.appendingPathComponent("src")
web.loadFileURL(src.appendingPathComponent("index.html"), allowingReadAccessTo: src)
app.run()
