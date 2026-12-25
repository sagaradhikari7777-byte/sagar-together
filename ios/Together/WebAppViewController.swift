import SwiftUI
import WebKit

/// Shows the Together web app full screen and connects it to iOS: the tab bar and
/// top buttons, the share sheet, the clipboard, the status bar and links that leave the app.
final class WebAppViewController: UIViewController {
    private var webView: WKWebView!
    private var themeObservation: NSKeyValueObservation?
    private var darkPage = false
    private let files = AppFiles()
    private var leftAt: Date?
    private let tabs = TabBarModel()
    private lazy var tabBar = UIHostingController(rootView: GlassTabBar(model: tabs))
    private var tabBarShown = false
    private let topButtons = TopButtonsModel()
    private lazy var topBar = UIHostingController(rootView: GlassTopButtons(model: topButtons))
    private let topHolder = TopButtonsHolder()
    private var topInset: CGFloat = 0

    override var preferredStatusBarStyle: UIStatusBarStyle { darkPage ? .lightContent : .darkContent }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemGroupedBackground

        let configuration = WKWebViewConfiguration()
        configuration.setURLSchemeHandler(files, forURLScheme: AppFiles.scheme)
        let content = configuration.userContentController
        addScripts(to: content)
        content.addScriptMessageHandler(WeakReplyHandler(self), contentWorld: .page, name: "native")

        webView = WKWebView(frame: view.bounds, configuration: configuration)
        webView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.isOpaque = false
        webView.backgroundColor = .clear
        webView.navigationDelegate = self
        webView.uiDelegate = self
        #if DEBUG
        webView.isInspectable = true
        #endif
        view.addSubview(webView)
        addTabBar()
        addTopButtons()

        // The app has its own light and dark setting, so the clock follows the page, not the phone.
        themeObservation = webView.observe(\.themeColor) { [weak self] webView, _ in
            MainActor.assumeIsolated { self?.follow(webView.themeColor) }
        }
        Task {
            await SiteUpdater.shared.check(waitingUpTo: .seconds(3))
            SiteUpdater.removeOldCopies()
            showNewest()
        }
        let center = NotificationCenter.default
        center.addObserver(self, selector: #selector(left), name: UIApplication.didEnterBackgroundNotification, object: nil)
        center.addObserver(self, selector: #selector(returned), name: UIApplication.willEnterForegroundNotification, object: nil)
        center.addObserver(self, selector: #selector(solidChanged), name: UIAccessibility.reduceTransparencyStatusDidChangeNotification, object: nil)
        center.addObserver(self, selector: #selector(solidChanged), name: UIAccessibility.darkerSystemColorsStatusDidChangeNotification, object: nil)
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        placeTabBar()
        placeTopButtons()
    }

    private func showNewest() {
        hideControls()
        files.root = SiteUpdater.newestCopy()
        webView.load(URLRequest(url: AppFiles.home))
    }

    @objc private func left() { leftAt = .now }

    /// iOS keeps the app open for days, so look for a new version after a long
    /// break too. A short one never reloads: someone may be midway through a form.
    @objc private func returned() {
        guard let leftAt, Date.now.timeIntervalSince(leftAt) > 30 * 60 else { return }
        Task {
            await SiteUpdater.shared.check(waitingUpTo: .seconds(3))
            if SiteUpdater.newestCopy() != files.root { showNewest() }
        }
    }

    private func follow(_ color: UIColor?) {
        guard let color else { return }
        var white: CGFloat = 1
        color.getWhite(&white, alpha: nil)
        darkPage = white < 0.5
        view.backgroundColor = color
        tabBar.overrideUserInterfaceStyle = darkPage ? .dark : .light
        topBar.overrideUserInterfaceStyle = tabBar.overrideUserInterfaceStyle
        setNeedsStatusBarAppearanceUpdate()
    }

    /// Pages can't rely on hearing about Reduce Transparency or Increase Contrast, so the app passes them on,
    /// now and whenever the page loads.
    private func addScripts(to content: WKUserContentController) {
        let solid = "window.TOGETHER_SOLID = \(wantsSolid);"
        content.removeAllUserScripts()
        content.addUserScript(WKUserScript(source: solid + Self.bridge, injectionTime: .atDocumentStart, forMainFrameOnly: true))
    }

    private var wantsSolid: Bool { UIAccessibility.isReduceTransparencyEnabled || UIAccessibility.isDarkerSystemColorsEnabled }

    @objc private func solidChanged() {
        addScripts(to: webView.configuration.userContentController)
        tellPage("native-solid", wantsSolid)
    }

    /// Browser features the web app expects, answered by iOS.
    private static let bridge = """
    (() => {
      const native = message => webkit.messageHandlers.native.postMessage(message);
      const define = (target, name, value) => Object.defineProperty(target, name, {value, configurable: true});
      const toBase64 = file => new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result.slice(reader.result.indexOf(',') + 1));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
      window.TOGETHER_ORIGIN = '\(AppFiles.service.absoluteString)';
      window.TOGETHER_TAB_BAR = state => native({action: 'tabs', ...state});
      window.TOGETHER_TOP_BUTTONS = state => native({action: 'top-buttons', ...state});
      define(navigator, 'standalone', true);
      define(navigator, 'canShare', () => true);
      define(navigator, 'share', async ({title, text, url, files} = {}) => {
        const sent = await Promise.all([...(files || [])].map(async f => ({name: f.name, data: await toBase64(f)})));
        const done = await native({action: 'share', title: title || '', text: text || '', url: url || '', files: sent});
        if (!done) throw new DOMException('Share cancelled', 'AbortError');
      });
      define(navigator, 'clipboard', {writeText: async text => { await native({action: 'copy', text: String(text)}); }});
    })();
    """
}

// MARK: - Tab bar

/// iOS draws the tab bar over the page. The page says which tab is open and when to
/// show the bar, so it stays hidden for a page that draws its own.
extension WebAppViewController {
    private func addTabBar() {
        tabs.select = { [weak self] tab in self?.tabs.tab = tab; self?.tellPage("native-tab", tab.rawValue) }
        tabs.add = { [weak self] in self?.tellPage("native-tab", "add") }
        addChild(tabBar)
        tabBar.view.backgroundColor = .clear
        tabBar.safeAreaRegions = []
        view.addSubview(tabBar.view)
        tabBar.didMove(toParent: self)
        tabBar.view.isHidden = true
        tabBar.view.transform = Self.lowered
    }

    private static let lowered = CGAffineTransform(translationX: 0, y: 130)

    /// The same place the web app keeps its own bar.
    private func placeTabBar() {
        let bottom = max(16, view.safeAreaInsets.bottom - 8), height = GlassTabBar.height
        tabBar.view.bounds.size = CGSize(width: min(480, view.bounds.width - 28), height: height)
        tabBar.view.center = CGPoint(x: view.bounds.midX, y: view.bounds.maxY - bottom - height / 2)
    }

    /// Slides the bar away while a panel covers the page. Glass can't fade, so it moves.
    private func showTabBar(_ shown: Bool) {
        guard shown != tabBarShown else { return }
        tabBarShown = shown
        if shown { tabBar.view.isHidden = false }
        tabBar.view.isUserInteractionEnabled = shown
        let move = { self.tabBar.view.transform = shown ? .identity : Self.lowered }
        let done = { (_: Bool) in self.tabBar.view.isHidden = !self.tabBarShown }
        if UIAccessibility.isReduceMotionEnabled { move(); return done(true) }
        UIView.animate(withDuration: shown ? 0.45 : 0.25, delay: 0, usingSpringWithDamping: shown ? 0.85 : 1,
                       initialSpringVelocity: 0, options: [.beginFromCurrentState, .allowUserInteraction], animations: move, completion: done)
    }

    private func hideControls() {
        showTabBar(false)
        showTopButtons([])
    }

    private func tellPage(_ event: String, _ detail: Any) {
        webView.callAsyncJavaScript("dispatchEvent(new CustomEvent(event, {detail}))", arguments: ["event": event, "detail": detail], in: nil, in: .page)
    }
}

// MARK: - Top buttons

/// iOS draws a page's top buttons where the page has laid them out. A tap presses the page's own button.
extension WebAppViewController {
    private func addTopButtons() {
        topButtons.press = { [weak self] id in self?.tellPage("native-press", id) }
        topHolder.isButton = { [weak self] point in self?.topButtons.isButton(at: point) ?? false }
        addChild(topBar)
        topBar.view.backgroundColor = .clear
        topBar.safeAreaRegions = []
        topBar.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        topHolder.addSubview(topBar.view)
        view.addSubview(topHolder)
        topBar.didMove(toParent: self)
    }

    private func placeTopButtons() {
        topHolder.frame = CGRect(x: 0, y: topInset, width: view.bounds.width, height: GlassTopButtons.height)
        topBar.view.frame = topHolder.bounds
    }

    private func showTopButtons(_ buttons: [TopButton]) {
        guard buttons != topButtons.buttons else { return }
        withAnimation(UIAccessibility.isReduceMotionEnabled ? nil : .smooth(duration: 0.3)) { topButtons.buttons = buttons }
    }
}

// MARK: - Messages from the page

extension WebAppViewController {
    fileprivate func handle(_ message: WKScriptMessage) async -> (Any?, String?) {
        guard message.frameInfo.isMainFrame, message.frameInfo.securityOrigin.protocol == AppFiles.scheme,
              let body = message.body as? [String: Any] else { return (nil, "Not allowed") }
        switch body["action"] as? String {
        case "tabs":
            if let tab = (body["tab"] as? String).flatMap(AppTab.init) { tabs.tab = tab }
            showTabBar(body["shown"] as? Bool ?? false)
            return (true, nil)
        case "top-buttons":
            if let top = body["top"] as? Double, top != topInset {
                topInset = top
                placeTopButtons()
            }
            let shown = body["shown"] as? Bool ?? false
            showTopButtons(shown ? (body["buttons"] as? [[String: Any]] ?? []).compactMap(TopButton.init) : [])
            return (true, nil)
        case "copy":
            UIPasteboard.general.string = body["text"] as? String
            return (true, nil)
        case "share":
            do { return (try await share(body), nil) } catch { return (nil, error.localizedDescription) }
        default:
            return (nil, "Unknown action")
        }
    }

    private func share(_ body: [String: Any]) async throws -> Bool {
        var items: [Any] = []
        let folder = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: folder) }
        for file in body["files"] as? [[String: String]] ?? [] {
            guard let name = file["name"], let data = Data(base64Encoded: file["data"] ?? "") else { continue }
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            let url = folder.appending(path: (name as NSString).lastPathComponent)
            try data.write(to: url)
            items.append(url)
        }
        if let text = body["text"] as? String, !text.isEmpty { items.append(text) }
        if let link = body["url"] as? String, let url = URL(string: link), !link.isEmpty { items.append(url) }
        guard !items.isEmpty else { return false }

        return await withCheckedContinuation { continuation in
            var answered = false
            let sheet = UIActivityViewController(activityItems: items, applicationActivities: nil)
            sheet.completionWithItemsHandler = { activity, completed, _, _ in
                // Also called when an extension closes but the share sheet stays open.
                guard !answered, completed || activity == nil else { return }
                answered = true
                continuation.resume(returning: completed)
            }
            sheet.overrideUserInterfaceStyle = darkPage ? .dark : .light
            sheet.popoverPresentationController?.sourceView = view
            sheet.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.maxY, width: 0, height: 0)
            present(sheet, animated: true)
        }
    }
}

/// The web view keeps its message handler alive, so it holds the screen weakly.
private final class WeakReplyHandler: NSObject, WKScriptMessageHandlerWithReply {
    weak var screen: WebAppViewController?
    init(_ screen: WebAppViewController) { self.screen = screen }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) async -> (Any?, String?) {
        await screen?.handle(message) ?? (nil, "Closed")
    }
}

// MARK: - Navigation

extension WebAppViewController: WKNavigationDelegate, WKUIDelegate {
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
        guard let url = action.request.url else { return .cancel }
        if [AppFiles.scheme, "about", "blob"].contains(url.scheme) { return .allow }
        if action.navigationType == .linkActivated, ["https", "mailto", "tel"].contains(url.scheme) {
            await UIApplication.shared.open(url)
        }
        return .cancel
    }

    /// iOS ends the page's process when memory is short; bring the app back instead of a blank screen.
    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        hideControls()
        webView.load(URLRequest(url: AppFiles.home))
    }
}
