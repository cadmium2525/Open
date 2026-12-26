// OS に入っている WebKit (iPhone の Safari と同じ世代) で、1 枚の画面を開くだけの小さなアプリ: wk URL 秒
import Cocoa
import WebKit
final class D: NSObject, NSApplicationDelegate, WKNavigationDelegate {
  var w: NSWindow!, v: WKWebView!
  func applicationDidFinishLaunching(_ n: Notification) {
    let c = WKWebViewConfiguration(); c.mediaTypesRequiringUserActionForPlayback = []; let r = NSRect(x: 0, y: 0, width: 390, height: 760)
    w = NSWindow(contentRect: r, styleMask: [.titled], backing: .buffered, defer: false); v = WKWebView(frame: r, configuration: c); v.navigationDelegate = self; w.contentView = v; w.makeKeyAndOrderFront(nil); NSApp.activate(ignoringOtherApps: true)
    v.load(URLRequest(url: URL(string: CommandLine.arguments[1])!)); let end = Date().addingTimeInterval(Double(CommandLine.arguments[2]) ?? 200)
    Timer.scheduledTimer(withTimeInterval: 10, repeats: true) { _ in self.v.evaluateJavaScript("document.getElementById('r')?.textContent || ''") { x, _ in let t = x as? String ?? ""; if !t.isEmpty { print("--- " + t); fflush(stdout) }; self.v.evaluateJavaScript("document.getElementById('n')?.textContent || ''") { y, _ in if ((y as? String) ?? "").contains("おわりました") || Date() > end { exit(0) } } } }
  }
  func webViewWebContentProcessDidTerminate(_ v: WKWebView) { print("ページのプロセスが落ちた"); fflush(stdout); exit(3) }
}
let a = NSApplication.shared; a.setActivationPolicy(.regular); let d = D(); a.delegate = d; a.run()
