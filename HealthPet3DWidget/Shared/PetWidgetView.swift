import SwiftUI
import WidgetKit
import PetCore

/// What the app leaves for the home screen widget in the App Group (PRD §10.3): `state.json`
/// (a `WidgetSnapshot`) and the main pet's pictures, one per look and appearance. Built into the
/// widget and the app (which writes them, and shows the widget's day in a debug gallery).
enum WidgetFiles {
    static let group = "group.com.ovenpals.app"
    /// The widget's kind, for reloading its timeline.
    static let kind = "PetWidget"

    static var folder: URL? {
        FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group)?
            .appendingPathComponent("Widget", isDirectory: true)
    }

    static var stateURL: URL? { folder?.appendingPathComponent("state.json") }

    static func pictureName(_ set: String, _ look: WidgetLook, dark: Bool) -> String {
        "\(set)-\(look.rawValue)-\(dark ? "dark" : "light").png"
    }

    static func readState() -> WidgetSnapshot? {
        guard let url = stateURL, let data = try? Data(contentsOf: url) else { return nil }
        return try? JSONDecoder().decode(WidgetSnapshot.self, from: data)
    }

    /// The picture of `look`, or else any picture of the set it belongs to (nil: none there).
    static func picture(_ set: String?, _ look: WidgetLook, dark: Bool) -> UIImage? {
        guard let set, let folder else { return nil }
        for candidate in [look, .lookaround, .daydream] {
            let url = folder.appendingPathComponent(pictureName(set, candidate, dark: dark))
            if let image = UIImage(contentsOfFile: url.path) { return image }
        }
        return nil
    }
}

/// The small widget (design v3 「宠物的独处时光」, decided 2026-11-15): only the main pet, in its
/// outfit, doing something on its own; no words, no week, no bubbles. It stands on a flat round
/// floor a little below the middle, with room above for a hat and the sun, moon, cloud or Zzz.
struct PetWidgetView: View {
    let look: WidgetLook
    let petName: String
    /// The set of pictures (`WidgetSnapshot.pictures`); nil = the built-in Toast.
    let pictures: String?
    /// Where the pet's feet are in its pictures (`WidgetSnapshot.feet`).
    var feet = 0.772

    @Environment(\.colorScheme) private var scheme
    @Environment(\.widgetRenderingMode) private var renderingMode

    /// The pet's picture is a little wider than the widget (the pet itself about half of it, about
    /// 87 pt on a 170 pt widget), its effects reach into the corners.
    static let pictureScale = 1.08
    /// The floor, from the top of the widget.
    static let floorY = 0.77

    var body: some View {
        GeometryReader { geo in
            let w = geo.size.width, h = geo.size.height
            let side = min(w, h) * Self.pictureScale
            let dark = scheme == .dark
            let image = WidgetFiles.picture(pictures, look, dark: dark)
            let feetAt = image == nil ? 0.772 : feet
            let floor = h * Self.floorY
            ZStack {
                Ellipse()
                    .fill(floorColor(dark: dark))
                    .frame(width: side * 0.5, height: side * 0.068)
                    .position(x: w / 2, y: floor + side * 0.004)
                petImage(image, dark: dark)
                    .frame(width: side, height: side)
                    .position(x: w / 2, y: floor - side * feetAt + side / 2)
            }
            .frame(width: w, height: h)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(look.spoken(pictures == nil ? "Toast" : petName))
    }

    @ViewBuilder
    private func petImage(_ image: UIImage?, dark: Bool) -> some View {
        let base = image.map { Image(uiImage: $0) } ?? Image("WidgetToastTilt")
        if #available(iOS 18.0, *) {
            base.resizable()
                .interpolation(.high)
                .widgetAccentedRenderingMode(.accentedDesaturated)
        } else {
            base.resizable().interpolation(.high)
        }
    }

    /// #CAD3C0 by day, #2E372B at night (the home floor's flat round); faint when the home
    /// screen is tinted or clear, so the pet stays the one thing in colour.
    private func floorColor(dark: Bool) -> Color {
        if renderingMode == .accented { return Color.white.opacity(0.22) }
        return dark ? Color(red: 0x2E / 255, green: 0x37 / 255, blue: 0x2B / 255)
                    : Color(red: 0xCA / 255, green: 0xD3 / 255, blue: 0xC0 / 255)
    }
}

/// The widget's own background: the app's canvas (#EBE9E3 by day, the forest night #121611).
struct PetWidgetCanvas: View {
    @Environment(\.colorScheme) private var scheme

    var body: some View {
        scheme == .dark ? Color(red: 0x12 / 255, green: 0x16 / 255, blue: 0x11 / 255)
                        : Color(red: 0xEB / 255, green: 0xE9 / 255, blue: 0xE3 / 255)
    }
}
