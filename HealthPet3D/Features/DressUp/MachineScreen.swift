import SwiftUI
import UIKit
import WebKit
import PetCore

/// The capsule machine (PRD v0.5 §5.4; design v6, approved 2026-11-28): a page of its own over
/// Dress up, opened from the pill at the bottom. The machine, its capsules and the pet that rises
/// to put the new item on are one web page (Resources/PetWeb/machine.html, built from
/// PetWeb/machine/), drawn like the pet; the rules stay here (PetCore's capsule machine): the
/// page asks to spin and to pick, and only shows what it is told. Sounds and haptics are the
/// app's own, played when the page asks for them.
struct MachineScreen: View {
    let petID: String
    /// Back to Dress up, on the tab of the last thing that came out.
    let leave: (DecorSlot?) -> Void
    @Environment(AppModel.self) private var model
    @Environment(\.colorScheme) private var scheme
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var host: MachineHost?

    var body: some View {
        ZStack {
            Jade.canvas.ignoresSafeArea()
            if let host {
                MachineWebView(host: host)
                    .ignoresSafeArea()
                    .accessibilityElement(children: .contain)
            }
        }
        .onAppear {
            guard host == nil else { return }
            let made = MachineHost(model: model, pet: Pet3D.with(id: petID) ?? .toast,
                                   dark: scheme == .dark, reduce: reduceMotion)
            made.onLeave = leave
            host = made
        }
        .onChange(of: scheme) { _, now in host?.configure(dark: now == .dark, reduce: reduceMotion) }
        .onChange(of: reduceMotion) { _, now in host?.configure(dark: scheme == .dark, reduce: now) }
        .statusBarHidden(false)
    }
}

/// The machine's web view and both sides of its conversation with the page.
@MainActor
final class MachineHost: NSObject {
    let webView: WKWebView
    var onLeave: ((DecorSlot?) -> Void)?

    private let model: AppModel
    private let pet: Pet3D
    private var dark: Bool
    private var reduce: Bool
    private var opened = false

    init(model: AppModel, pet: Pet3D, dark: Bool, reduce: Bool) {
        self.model = model
        self.pet = pet
        self.dark = dark
        self.reduce = reduce
        let content = WKUserContentController()
        let configuration = WKWebViewConfiguration()
        configuration.userContentController = content
        configuration.suppressesIncrementalRendering = true
        webView = WKWebView(frame: CGRect(x: 0, y: 0, width: 402, height: 874), configuration: configuration)
        super.init()
        content.add(MachineMessages(host: self), name: "machine")
        webView.isOpaque = false
        webView.backgroundColor = .clear
        webView.scrollView.backgroundColor = .clear
        webView.scrollView.isScrollEnabled = false
        webView.scrollView.bounces = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.allowsLinkPreview = false
        #if DEBUG
        webView.isInspectable = true
        #endif
        if let url = Bundle.main.url(forResource: "machine", withExtension: "html") {
            webView.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
        }
    }

    func configure(dark: Bool, reduce: Bool) {
        self.dark = dark
        self.reduce = reduce
        run("Machine.configure(\(Self.json(["dark": dark, "reduce": reduce])))")
    }

    // MARK: - The page's messages

    fileprivate func receive(_ body: Any) {
        guard let message = body as? [String: Any], let type = message["type"] as? String else { return }
        let store = model.dressUp
        switch type {
        case "ready":
            guard !opened else { return }
            opened = true
            run("Machine.open(\(Self.json(openState())))")
            #if DEBUG
            if UserDefaults.standard.bool(forKey: "hp3dMachineAuto") { run("Machine.auto(true)") }
            #endif
        case "spin":
            let offer = store.spin()
            let items = offer?.capsules.map(\.item) ?? []
            reply("spin", ["items": items, "welcome": offer?.welcome ?? false, "coins": store.coins,
                           "icons": Self.icons(items)])
        case "pick":
            let index = (message["index"] as? Int) ?? (message["index"] as? Double).map(Int.init) ?? 0
            let gain = store.pick(index)
            var answer: [String: Any] = ["coins": store.coins, "last": gain?.completedAll ?? false]
            if let item = gain?.item {
                answer["item"] = item
                answer["icon"] = Self.icon(item)
            }
            reply("pick", answer)
        case "wear":
            if let id = message["id"] as? String { store.wear(id, on: pet.id) }
        case "takeOff":
            if let id = message["id"] as? String, let decor = Decor.with(id: id), store.worn(decor.slot, on: pet.id) == id {
                store.takeOff(decor.slot, from: pet.id)
            }
        case "sound":
            let name = message["name"] as? String ?? ""
            let arg = (message["arg"] as? Int) ?? (message["arg"] as? Double).map(Int.init) ?? 0
            let gain = (message["gain"] as? Double).map(Float.init) ?? 1
            Cues.machine(name, arg: arg, gain: gain)
        case "haptic":
            Self.haptic(message["kind"] as? String ?? "")
        case "share":
            share()
        case "leave":
            onLeave?((message["lastSlot"] as? String).flatMap(DecorSlot.init(rawValue:)))
        default:
            break
        }
    }

    /// Everything the page shows: see `Machine.open` in machine.js.
    private func openState() -> [String: Any] {
        let store = model.dressUp
        var worn: [String: String] = [:]
        for id in store.outfit(for: pet.id) {
            if let slot = Decor.with(id: id)?.slot { worn[slot.rawValue] = id }
        }
        let today = store.coinsToday()
        let offer = store.offer
        let offerItems = offer?.capsules.map(\.item) ?? []
        var state: [String: Any] = [
            "dark": dark, "reduce": reduce,
            "pet": ["id": pet.id, "name": pet.name],
            "petImage": UIImage(named: pet.happyStill).flatMap(Self.dataURL) ?? "",
            "worn": worn,
            "coins": store.coins,
            "all": Decor.all.map { ["id": $0.id, "slot": $0.slot.rawValue, "name": $0.name] },
            "owned": Decor.all.map(\.id).filter { store.owns($0) },
            "today": ["opened": today.contains(.opened), "workout": today.contains(.workout) || today.contains(.rest),
                      "night": today.contains(.night)],
            "restDay": model.today.map { model.activityTracker.isRestingOnRedDay($0) } ?? false,
            "icons": Self.icons(offerItems),
            "canShare": true,
        ]
        state["offer"] = offer.map { ["items": $0.capsules.map(\.item), "welcome": $0.welcome] as [String: Any] } ?? NSNull()
        return state
    }

    private func reply(_ type: String, _ data: [String: Any]) {
        run("Machine.reply('\(type)', \(Self.json(data)))")
    }

    private func run(_ js: String) {
        webView.evaluateJavaScript(js, completionHandler: nil)
    }

    /// The last item of all: the pet in its whole wardrobe's look, on a card, to the share sheet.
    private func share() {
        let store = model.dressUp
        let pet = pet
        let outfit = store.outfit(for: pet.id)
        Task { @MainActor in
            var picture: UIImage?
            if !outfit.isEmpty { picture = await PetSnapper.shared.picture(for: .init(pet: pet.id, decor: outfit, pose: .proud)) }
            let card = WardrobeDoneCard(pet: pet, picture: picture, count: Decor.all.count)
            let renderer = ImageRenderer(content: card)
            renderer.scale = 3
            guard let image = renderer.uiImage else { return }
            let sheet = UIActivityViewController(activityItems: [image], applicationActivities: nil)
            sheet.popoverPresentationController?.sourceView = webView
            Cues.photo.play()
            webView.window?.rootViewController?.topMost.present(sheet, animated: true)
        }
    }

    // MARK: - Helpers

    private static func haptic(_ kind: String) {
        switch kind {
        case "light": Haptics.shared.tap(.light, 0.5)
        case "selection": Haptics.shared.tap(.selection, 1)
        case "soft": Haptics.shared.tap(.soft, 0.6)
        case "rigid": Haptics.shared.tap(.rigid, 0.7)
        case "success": Haptics.shared.tap(.success, 1)
        case "bigcheer": Haptics.shared.pattern("big_cheer")
        default: break
        }
    }

    private static func icons(_ items: [String]) -> [String: String] {
        var icons: [String: String] = [:]
        for id in items { icons[id] = icon(id) }
        return icons
    }

    /// An item's wardrobe picture, for the page.
    private static func icon(_ id: String) -> String {
        Decor.with(id: id).flatMap { UIImage(named: $0.icon) }.flatMap(dataURL) ?? ""
    }

    private static func dataURL(_ image: UIImage) -> String? {
        image.pngData().map { "data:image/png;base64," + $0.base64EncodedString() }
    }

    static func json(_ value: Any) -> String {
        guard JSONSerialization.isValidJSONObject(value),
              let data = try? JSONSerialization.data(withJSONObject: value),
              let text = String(data: data, encoding: .utf8) else { return "{}" }
        return text
    }
}

/// WebKit keeps its message handlers, so the host is held weakly.
private final class MachineMessages: NSObject, WKScriptMessageHandler {
    weak var host: MachineHost?

    init(host: MachineHost) {
        self.host = host
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        let body = message.body
        MainActor.assumeIsolated { host?.receive(body) }
    }
}

private struct MachineWebView: UIViewRepresentable {
    let host: MachineHost

    func makeUIView(context: Context) -> WKWebView { host.webView }
    func updateUIView(_ view: WKWebView, context: Context) {}
}

/// The share card for the last item of all: the pet in its look, "All 82 collected".
private struct WardrobeDoneCard: View {
    let pet: Pet3D
    let picture: UIImage?
    let count: Int

    var body: some View {
        VStack(spacing: 14) {
            Group {
                if let picture {
                    Image(uiImage: picture).resizable().interpolation(.high).scaledToFit()
                } else {
                    Image(pet.proudStill).resizable().interpolation(.high).scaledToFit()
                }
            }
            .frame(width: 220, height: 220)
            Text("All \(count) collected")
                .font(.rounded(26, .bold))
                .foregroundStyle(Jade.ink)
            Text("\(pet.name)’s whole wardrobe · Ovenpals")
                .font(.rounded(15, .semibold))
                .foregroundStyle(Jade.ink2)
        }
        .padding(.horizontal, 28)
        .padding(.vertical, 30)
        .frame(width: 340)
        .background(Jade.card)
        .environment(\.colorScheme, .light)
    }
}

private extension UIViewController {
    /// The controller on top, so the share sheet opens over the machine's full-screen cover.
    var topMost: UIViewController {
        var top = self
        while let next = top.presentedViewController { top = next }
        return top
    }
}
