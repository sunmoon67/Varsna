import AppKit
import Foundation
import WebKit

private let nativeDownloadBridgeJS = """
(function() {
  if (window.__offlineGraphNativeBridge) return;
  window.__offlineGraphNativeBridge = true;
  const origClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function() {
    if (this.hasAttribute('download') && this.href && window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.nativeSave) {
      const filename = this.getAttribute('download') || 'export';
      const href = this.href;
      if (href.startsWith('data:')) {
        window.webkit.messageHandlers.nativeSave.postMessage({ filename, dataUrl: href });
        return;
      }
      if (href.startsWith('blob:')) {
        fetch(href)
          .then(r => r.blob())
          .then(blob => {
            const reader = new FileReader();
            reader.onload = () => {
              window.webkit.messageHandlers.nativeSave.postMessage({ filename, dataUrl: reader.result });
            };
            reader.readAsDataURL(blob);
          })
          .catch(() => origClick.call(this));
        return;
      }
    }
    return origClick.call(this);
  };
})();
"""

final class KioskWindow: NSWindow {
    override var canBecomeKey: Bool { true }
    override var canBecomeMain: Bool { true }
}

final class AppDelegate: NSObject, NSApplicationDelegate, NSWindowDelegate, WKUIDelegate, WKNavigationDelegate, WKScriptMessageHandler {
    private var window: KioskWindow!
    private var webView: WKWebView!
    private var isLockedDown = false
    private var savedFrame: NSRect = .zero
    private var savedStyleMask: NSWindow.StyleMask = [.titled, .closable, .miniaturizable, .resizable]

    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.setActivationPolicy(.regular)
        setupMenu()

        let contentController = WKUserContentController()
        contentController.add(self, name: "nativeSave")
        contentController.add(self, name: "lockdown")
        contentController.addUserScript(
            WKUserScript(source: nativeDownloadBridgeJS, injectionTime: .atDocumentStart, forMainFrameOnly: true)
        )

        let config = WKWebViewConfiguration()
        config.userContentController = contentController
        config.websiteDataStore = WKWebsiteDataStore.default()
        config.preferences.setValue(true, forKey: "allowFileAccessFromFileURLs")

        let screenFrame = NSScreen.main?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1280, height: 800)
        let winW = min(1260, max(920, screenFrame.width * 0.82))
        let winH = min(820, max(640, screenFrame.height * 0.82))
        let winRect = NSRect(
            x: screenFrame.midX - winW / 2,
            y: screenFrame.midY - winH / 2,
            width: winW,
            height: winH
        )

        window = KioskWindow(
            contentRect: winRect,
            styleMask: [.titled, .closable, .miniaturizable, .resizable],
            backing: .buffered,
            defer: false
        )
        window.title = "OfflineGraph"
        window.minSize = NSSize(width: 520, height: 420)
        window.collectionBehavior = [.fullScreenPrimary]
        window.delegate = self

        webView = WKWebView(frame: window.contentView!.bounds, configuration: config)
        webView.autoresizingMask = [.width, .height]
        webView.uiDelegate = self
        webView.navigationDelegate = self

        window.contentView?.addSubview(webView)
        loadLocalApp()

        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
    }

    private func loadLocalApp() {
        guard let resourceURL = Bundle.main.resourceURL else {
            showFatalError("App resources directory could not be found.")
            return
        }
        let webDir = resourceURL.appendingPathComponent("web", isDirectory: true)
        let indexURL = webDir.appendingPathComponent("index.html")
        guard FileManager.default.fileExists(atPath: indexURL.path) else {
            showFatalError("Missing bundled web/index.html at \(indexURL.path)")
            return
        }
        webView.loadFileURL(indexURL, allowingReadAccessTo: webDir)
    }

    private func showFatalError(_ message: String) {
        let alert = NSAlert()
        alert.alertStyle = .critical
        alert.messageText = "OfflineGraph Error"
        alert.informativeText = message
        alert.runModal()
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        return !isLockedDown
    }

    func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
        if isLockedDown {
            webView.evaluateJavaScript("window.__offlineGraphPromptUnlock && window.__offlineGraphPromptUnlock()", completionHandler: nil)
            return .terminateCancel
        }
        return .terminateNow
    }

    func windowShouldClose(_ sender: NSWindow) -> Bool {
        if isLockedDown {
            webView.evaluateJavaScript("window.__offlineGraphPromptUnlock && window.__offlineGraphPromptUnlock()", completionHandler: nil)
            return false
        }
        return true
    }

    private func setLockdown(_ locked: Bool) {
        if locked == isLockedDown { return }
        isLockedDown = locked

        if locked {
            savedFrame = window.frame
            savedStyleMask = window.styleMask
            let kioskOptions: NSApplication.PresentationOptions = [
                .hideDock,
                .hideMenuBar,
                .disableProcessSwitching,
                .disableHideApplication,
                .disableForceQuit,
            ]
            NSApp.presentationOptions = kioskOptions
            window.level = NSWindow.Level(rawValue: Int(CGWindowLevelForKey(.mainMenuWindow)) + 1)
            window.styleMask = [.borderless]
            if let screen = window.screen ?? NSScreen.main {
                window.setFrame(screen.frame, display: true, animate: false)
            }
            window.makeKeyAndOrderFront(nil)
            window.makeFirstResponder(webView)
            NSApp.activate(ignoringOtherApps: true)
        } else {
            NSApp.presentationOptions = []
            window.level = .normal
            window.styleMask = savedStyleMask
            if savedFrame.width > 100 && savedFrame.height > 100 {
                window.setFrame(savedFrame, display: true, animate: false)
            }
            window.title = "OfflineGraph"
            window.makeKeyAndOrderFront(nil)
        }
    }

    // MARK: - Native Menu Bar
    private func setupMenu() {
        let mainMenu = NSMenu()

        // App Menu
        let appItem = NSMenuItem()
        let appMenu = NSMenu()
        appMenu.addItem(withTitle: "About OfflineGraph", action: #selector(showAbout), keyEquivalent: "")
        appMenu.addItem(NSMenuItem.separator())
        appMenu.addItem(withTitle: "Hide OfflineGraph", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        let hideOthers = NSMenuItem(title: "Hide Others", action: #selector(NSApplication.hideOtherApplications(_:)), keyEquivalent: "h")
        hideOthers.keyEquivalentModifierMask = [.command, .option]
        appMenu.addItem(hideOthers)
        appMenu.addItem(withTitle: "Show All", action: #selector(NSApplication.unhideAllApplications(_:)), keyEquivalent: "")
        appMenu.addItem(NSMenuItem.separator())
        appMenu.addItem(withTitle: "Quit OfflineGraph", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        appItem.submenu = appMenu
        mainMenu.addItem(appItem)

        // File Menu
        let fileItem = NSMenuItem()
        let fileMenu = NSMenu(title: "File")
        fileMenu.addItem(withTitle: "Save Graph…", action: #selector(triggerSave), keyEquivalent: "s")
        fileMenu.addItem(withTitle: "Open Graph…", action: #selector(triggerOpen), keyEquivalent: "o")
        fileMenu.addItem(withTitle: "Export PNG…", action: #selector(triggerExportPNG), keyEquivalent: "e")
        fileMenu.addItem(NSMenuItem.separator())
        fileMenu.addItem(withTitle: "Close Window", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
        fileItem.submenu = fileMenu
        mainMenu.addItem(fileItem)

        // Edit Menu (required for Cmd+C / Cmd+V / Cmd+X / Cmd+A / Cmd+Z in WKWebView)
        let editItem = NSMenuItem()
        let editMenu = NSMenu(title: "Edit")
        editMenu.addItem(withTitle: "Undo", action: Selector(("undo:")), keyEquivalent: "z")
        let redo = NSMenuItem(title: "Redo", action: Selector(("redo:")), keyEquivalent: "z")
        redo.keyEquivalentModifierMask = [.command, .shift]
        editMenu.addItem(redo)
        editMenu.addItem(NSMenuItem.separator())
        editMenu.addItem(withTitle: "Cut", action: #selector(NSText.cut(_:)), keyEquivalent: "x")
        editMenu.addItem(withTitle: "Copy", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
        editMenu.addItem(withTitle: "Paste", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
        editMenu.addItem(withTitle: "Select All", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
        editItem.submenu = editMenu
        mainMenu.addItem(editItem)

        // View Menu
        let viewItem = NSMenuItem()
        let viewMenu = NSMenu(title: "View")
        viewMenu.addItem(withTitle: "Toggle Dark / Light Theme", action: #selector(triggerTheme), keyEquivalent: "d")
        viewMenu.addItem(withTitle: "Reset View", action: #selector(triggerHome), keyEquivalent: "0")
        viewMenu.addItem(NSMenuItem.separator())
        viewMenu.addItem(withTitle: "Reload", action: #selector(reloadApp), keyEquivalent: "r")
        let fullScreen = NSMenuItem(title: "Toggle Full Screen", action: #selector(NSWindow.toggleFullScreen(_:)), keyEquivalent: "f")
        fullScreen.keyEquivalentModifierMask = [.command, .control]
        viewMenu.addItem(fullScreen)
        viewItem.submenu = viewMenu
        mainMenu.addItem(viewItem)

        // Window Menu
        let winItem = NSMenuItem()
        let winMenu = NSMenu(title: "Window")
        winMenu.addItem(withTitle: "Minimize", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
        winMenu.addItem(withTitle: "Zoom", action: #selector(NSWindow.performZoom(_:)), keyEquivalent: "")
        winItem.submenu = winMenu
        mainMenu.addItem(winItem)

        NSApp.mainMenu = mainMenu
        NSApp.windowsMenu = winMenu
    }

    @objc private func showAbout() {
        let alert = NSAlert()
        alert.messageText = "OfflineGraph"
        alert.informativeText = "A fast, native offline graphing calculator.\n\nVersion 1.0 • 100% Offline (no internet required)."
        alert.runModal()
    }

    @objc private func triggerSave() { webView.evaluateJavaScript("document.getElementById('btn-save')?.click()", completionHandler: nil) }
    @objc private func triggerOpen() { webView.evaluateJavaScript("document.getElementById('btn-load')?.click()", completionHandler: nil) }
    @objc private func triggerExportPNG() { webView.evaluateJavaScript("document.getElementById('btn-export')?.click()", completionHandler: nil) }
    @objc private func triggerTheme() { webView.evaluateJavaScript("document.getElementById('btn-theme')?.click()", completionHandler: nil) }
    @objc private func triggerHome() { webView.evaluateJavaScript("document.getElementById('btn-home')?.click()", completionHandler: nil) }
    @objc private func reloadApp() { loadLocalApp() }

    // MARK: - Strict Offline Enforcement
    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = navigationAction.request.url else {
            decisionHandler(.cancel)
            return
        }
        let scheme = (url.scheme ?? "").lowercased()
        if scheme == "file" || scheme == "about" || scheme == "blob" || scheme == "data" {
            decisionHandler(.allow)
        } else {
            decisionHandler(.cancel)
        }
    }

    // MARK: - Native Bridges (Save JSON/PNG & Test Lockdown Kiosk Mode)
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        if message.name == "lockdown" {
            let locked = (message.body as? [String: Any])?["locked"] as? Bool ?? false
            DispatchQueue.main.async { self.setLockdown(locked) }
            return
        }
        guard message.name == "nativeSave",
              let body = message.body as? [String: Any],
              let filename = body["filename"] as? String,
              let dataUrl = body["dataUrl"] as? String,
              let commaIdx = dataUrl.firstIndex(of: ",")
        else { return }

        let base64Str = String(dataUrl[dataUrl.index(after: commaIdx)...])
        guard let data = Data(base64Encoded: base64Str, options: .ignoreUnknownCharacters) else { return }

        let panel = NSSavePanel()
        panel.nameFieldStringValue = filename
        panel.canCreateDirectories = true
        panel.beginSheetModal(for: window) { response in
            guard response == .OK, let destURL = panel.url else { return }
            do {
                try data.write(to: destURL, options: .atomic)
            } catch {
                let alert = NSAlert(error: error)
                alert.beginSheetModal(for: self.window, completionHandler: nil)
            }
        }
    }

    // MARK: - WKUIDelegate (alert, confirm, file open panel)
    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        let alert = NSAlert()
        alert.messageText = "OfflineGraph"
        alert.informativeText = message
        alert.beginSheetModal(for: window) { _ in completionHandler() }
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        let alert = NSAlert()
        alert.messageText = "OfflineGraph"
        alert.informativeText = message
        alert.addButton(withTitle: "OK")
        alert.addButton(withTitle: "Cancel")
        alert.beginSheetModal(for: window) { response in
            completionHandler(response == .alertFirstButtonReturn)
        }
    }

    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
        let panel = NSOpenPanel()
        panel.allowsMultipleSelection = parameters.allowsMultipleSelection
        panel.canChooseDirectories = false
        panel.canChooseFiles = true
        panel.beginSheetModal(for: window) { response in
            completionHandler(response == .OK ? panel.urls : nil)
        }
    }
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.run()
