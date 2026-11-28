import SwiftUI
import PetCore

/// The wardrobe's own colours (Dress up design v1 of 2026-11-12; the coins and the machine's
/// from design v6 of 2026-11-27).
enum Wardrobe {
    /// The round backing under an item's picture: light at night too, so dark hats and beards
    /// stay readable.
    static let well = Color(UIColor { $0.userInterfaceStyle == .dark ? UIColor(hex: 0xE6E2D8) : UIColor(hex: 0xECE9E2) })
    /// Items not collected yet: their silhouette.
    static let silhouette = Color(UIColor { $0.userInterfaceStyle == .dark ? UIColor(hex: 0x39423A) : UIColor(hex: 0xD6D2C8) })
    /// The wish coin's star, the 「Disciplined week」 tag.
    static let lime = Color(UIColor(hex: 0xD9D387))
    /// A coin: its face, its rim and the ring inside.
    static let coin = Color(UIColor(hex: 0xD9D387))
    static let coinEdge = Color(UIColor { $0.userInterfaceStyle == .dark ? UIColor(hex: 0x9E984A) : UIColor(hex: 0xA9A24A) })
    static let coinFace = Color(UIColor { $0.userInterfaceStyle == .dark ? UIColor(hex: 0xC2BB66) : UIColor(hex: 0xC7C06A) })
    /// The machine on the pill: its body and its darker side.
    static let machineBody = Color(UIColor { $0.userInterfaceStyle == .dark ? UIColor(hex: 0x5E7B56) : UIColor(hex: 0x4B6844) })
    static let machineSide = Color(UIColor { $0.userInterfaceStyle == .dark ? UIColor(hex: 0x475E41) : UIColor(hex: 0x3A5234) })
    /// A place's capsule colour (the machine's, too).
    static func color(_ slot: DecorSlot) -> Color {
        switch slot {
        case .head: Color(UIColor(hex: 0xE98A6E))
        case .eyes: Color(UIColor(hex: 0x7FB3DE))
        case .mouth: Color(UIColor(hex: 0xEE9CB9))
        case .neck: Color(UIColor(hex: 0x8DBA7E))
        case .back: Color(UIColor(hex: 0xB7A3E0))
        }
    }
}

/// One coin: full (the coin, its rim and inner ring) or an empty place for one. On the dark
/// Ready pill at night the coin is drawn dark on the lime.
struct CoinDot: View {
    var full = true
    var size: CGFloat = 15
    var onLime = false

    var body: some View {
        ZStack {
            if full {
                Circle().fill(onLime ? Color(UIColor(hex: 0x2D392A)) : Wardrobe.coin)
                if !onLime { Circle().strokeBorder(Wardrobe.coinEdge, lineWidth: 1.5) }
                Circle()
                    .strokeBorder(onLime ? Color(UIColor(hex: 0x8A8331)) : Wardrobe.coinFace, lineWidth: 1.3)
                    .padding(size * 0.25)
            } else {
                Circle().strokeBorder(Jade.cellStroke, lineWidth: 1)
            }
        }
        .frame(width: size, height: size)
    }
}

/// The little capsule machine on the pill: a globe of five capsules on a green body, a coin slot.
struct MachineIcon: View {
    var body: some View {
        Canvas { context, size in
            let k = min(size.width / 30, size.height / 42)
            func rect(_ x: CGFloat, _ y: CGFloat, _ w: CGFloat, _ h: CGFloat) -> CGRect { CGRect(x: x * k, y: y * k, width: w * k, height: h * k) }
            func circle(_ x: CGFloat, _ y: CGFloat, _ r: CGFloat) -> Path { Path(ellipseIn: rect(x - r, y - r, 2 * r, 2 * r)) }
            context.fill(Path(roundedRect: rect(10, 1, 10, 4), cornerRadius: 2 * k), with: .color(Wardrobe.machineBody))
            context.fill(circle(15, 14, 10.5), with: .color(Wardrobe.well))
            let dots: [(DecorSlot, CGFloat, CGFloat)] = [(.head, 11, 15), (.eyes, 17, 17), (.neck, 14, 10), (.back, 19, 12), (.mouth, 10, 10)]
            for (slot, x, y) in dots { context.fill(circle(x, y, 2.7), with: .color(Wardrobe.color(slot))) }
            context.fill(Path(roundedRect: rect(5, 22, 20, 17), cornerRadius: 5 * k), with: .color(Wardrobe.machineBody))
            context.fill(circle(15, 30, 4.2), with: .color(Wardrobe.coin))
            context.fill(Path(roundedRect: rect(12, 29.2, 6, 1.6), cornerRadius: 0.8 * k), with: .color(Wardrobe.machineSide))
            context.fill(Path(roundedRect: rect(3, 38, 24, 3.4), cornerRadius: 1.7 * k), with: .color(Wardrobe.machineSide))
        }
        .frame(width: 30, height: 42)
        .accessibilityHidden(true)
    }
}

/// The design's five-point star (24-unit box).
struct StarShape: Shape {
    func path(in rect: CGRect) -> Path {
        let points: [(CGFloat, CGFloat)] = [(12, 2.6), (14.7, 8.7), (21.3, 9.3), (16.3, 13.7), (17.8, 20.2),
                                            (12, 16.8), (6.2, 20.2), (7.7, 13.7), (2.7, 9.3), (9.3, 8.7)]
        let k = min(rect.width, rect.height) / 24
        let dx = rect.midX - 12 * k, dy = rect.midY - 12 * k
        var path = Path()
        for (i, p) in points.enumerated() {
            let at = CGPoint(x: dx + p.0 * k, y: dy + p.1 * k)
            if i == 0 { path.move(to: at) } else { path.addLine(to: at) }
        }
        path.closeSubpath()
        return path
    }
}

/// A wish coin: the lime star on the forest green.
struct WishCoin: View {
    var size: CGFloat = 26

    var body: some View {
        Circle()
            .fill(Jade.accent)
            .frame(width: size, height: size)
            .overlay(StarShape().fill(Wardrobe.lime).frame(width: size * 0.58, height: size * 0.58))
            .accessibilityHidden(true)
    }
}

/// The wish capsule (design v6): a glossy shell, sage over cream, a star on top. `twist` turns
/// the top half; `open` (0…1) springs the halves apart and fades them.
struct WishCapsule: View {
    var size: CGFloat
    var twist: Double = 0
    var open: Double = 0

    private static let top = Color(UIColor(hex: 0x8DBA7E))
    private static let bottom = Color(UIColor(hex: 0xE6F0E3))

    var body: some View {
        let r = size / 2
        ZStack {
            // the bottom half, with a soft disc of the top's colour inside
            HalfDisc(top: false)
                .fill(Self.bottom)
                .overlay(HalfDisc(top: false).fill(Self.top.opacity(0.28)).scaleEffect(0.62).offset(y: r * 0.16 * 0.62))
                .rotationEffect(.degrees(12 * open))
                .offset(y: 0.8 * r * open)
            // the top half and its star turn as it is twisted
            ZStack {
                HalfDisc(top: true).fill(Self.top)
                StarShape().fill(.white)
                    .frame(width: r * 0.8, height: r * 0.8)
                    .offset(y: -r * 0.5)
                Rectangle().fill(.white.opacity(0.55)).frame(height: max(1, r * 0.11)).clipShape(Capsule())
                    .offset(y: 0)
                    .mask { Circle() }
            }
            // twisted all the way (150°) the top stands at 135°, and opens on from there
            .rotationEffect(.degrees(open > 0 ? 135 + 40 * open : twist * 0.9))
            .offset(x: -0.8 * r * open, y: -2.4 * r * open)
            // the gloss, the rim and a glint, gone as it opens
            ZStack {
                Circle().fill(RadialGradient(stops: [.init(color: .white.opacity(0.8), location: 0), .init(color: .white.opacity(0), location: 0.34),
                                                     .init(color: .black.opacity(0), location: 0.78), .init(color: .black.opacity(0.14), location: 1)],
                                             center: UnitPoint(x: 0.32, y: 0.26), startRadius: 0, endRadius: size * 0.8))
                Circle().strokeBorder(Color(red: 30 / 255, green: 50 / 255, blue: 30 / 255).opacity(0.22), lineWidth: max(0.8, size / 30))
                Ellipse().fill(.white.opacity(0.95))
                    .frame(width: r * 0.51, height: r * 0.26)
                    .rotationEffect(.degrees(-38))
                    .offset(x: -r * 0.37, y: -r * 0.48)
            }
            .opacity(max(0, 1 - open * 3))
            .allowsHitTesting(false)
        }
        .frame(width: size, height: size)
        .opacity(1 - max(0, (open - 0.25) / 0.75))
        .accessibilityHidden(true)
    }
}

/// Half of a capsule's disc, cut through the middle.
private struct HalfDisc: Shape {
    let top: Bool

    func path(in rect: CGRect) -> Path {
        var path = Path()
        let c = CGPoint(x: rect.midX, y: rect.midY)
        path.move(to: CGPoint(x: rect.minX, y: c.y))
        path.addArc(center: c, radius: rect.width / 2, startAngle: .degrees(180), endAngle: .degrees(0), clockwise: !top)
        path.closeSubpath()
        return path
    }
}

/// Two curved arrows around the wish capsule: turn it. They breathe until it is touched.
struct TwistArrows: View {
    let radius: CGFloat
    @State private var breathe = false

    var body: some View {
        ZStack {
            arrow.rotationEffect(.degrees(0))
            arrow.rotationEffect(.degrees(180))
        }
        .frame(width: radius * 2 + 20, height: radius * 2 + 20)
        .opacity(breathe ? 1 : 0.3)
        .onAppear { withAnimation(.easeInOut(duration: 0.75).repeatForever(autoreverses: true)) { breathe = true } }
        .accessibilityHidden(true)
    }

    /// From the left, a quarter round up to the top, with its head.
    private var arrow: some View {
        Canvas { context, size in
            let c = CGPoint(x: size.width / 2, y: size.height / 2)
            var arc = Path()
            arc.addArc(center: c, radius: radius, startAngle: .degrees(184), endAngle: .degrees(266), clockwise: false)
            var head = Path()
            head.move(to: CGPoint(x: c.x - 16, y: c.y - radius - 7))
            head.addLine(to: CGPoint(x: c.x - 7, y: c.y - radius))
            head.addLine(to: CGPoint(x: c.x - 16, y: c.y - radius + 7))
            let style = StrokeStyle(lineWidth: 4.5, lineCap: .round, lineJoin: .round)
            context.stroke(arc, with: .color(Jade.accent), style: style)
            context.stroke(head, with: .color(Jade.accent), style: style)
        }
    }
}

/// Confetti in the capsules' colours, once, from the middle (nothing under Reduce Motion).
struct CapsuleConfetti: View {
    var count = 14
    var spread: CGFloat = 110
    @State private var go = false

    private static let colors: [Color] = DecorSlot.allCases.map(Wardrobe.color) + [Wardrobe.coin]

    var body: some View {
        ZStack {
            ForEach(0..<count, id: \.self) { i in
                // fixed spread, a little uneven, so every burst looks the same
                let angle = -Double.pi / 2 + (Double(i) / Double(count) - 0.5) * 2.6 + Double((i * 37) % 10) * 0.02
                let reach = spread * (0.55 + CGFloat((i * 53) % 60) / 100)
                RoundedRectangle(cornerRadius: 1.5)
                    .fill(Self.colors[i % Self.colors.count])
                    .frame(width: 7, height: 9)
                    .rotationEffect(.degrees(go ? Double((i * 97) % 400) : 0))
                    .offset(x: go ? cos(angle) * reach : 0, y: go ? sin(angle) * reach + 80 : 0)
                    .opacity(go ? 0 : 1)
                    .animation(.timingCurve(0.2, 0.7, 0.4, 1, duration: 1.1 + Double(i % 5) * 0.1), value: go)
            }
        }
        .allowsHitTesting(false)
        .onAppear { go = true }
        .accessibilityHidden(true)
    }
}

/// Moves a view along an arc from `from` to `to` (in its parent's space) as `t` goes 0 → 1,
/// lifted `lift` points at the middle.
struct ArcMove: ViewModifier, Animatable {
    var from: CGPoint
    var to: CGPoint
    var lift: CGFloat
    var t: CGFloat

    var animatableData: CGFloat {
        get { t }
        set { t = newValue }
    }

    func body(content: Content) -> some View {
        content.position(x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t - sin(t * .pi) * lift)
    }
}

/// The dark line on the stage: what just happened, for a moment.
struct DressToast: View {
    let text: String

    var body: some View {
        // one line, as in the design: a long one shrinks rather than wrapping over the pet's hat
        Text(text)
            .scaledFont(13.5, .bold)
            .foregroundStyle(Jade.onPrimary)
            .lineLimit(1)
            .minimumScaleFactor(0.7)
            .padding(.horizontal, 16)
            .padding(.vertical, 10)
            .background(Capsule().fill(Jade.primary))
            .shadow(color: Jade.popShadow, radius: 10, y: 4)
            .allowsHitTesting(false)
    }
}

/// A sheet from the bottom of Dress up (the wish coin's two questions), over a dimmed page.
struct DressSheet<Content: View>: View {
    let dismiss: () -> Void
    @ViewBuilder var content: () -> Content

    var body: some View {
        VStack(spacing: 14) {
            content()
        }
        .padding(.horizontal, 22)
        .padding(.top, 24)
        .padding(.bottom, 22)
        .frame(maxWidth: .infinity)
        .background(
            UnevenRoundedRectangle(topLeadingRadius: 32, bottomLeadingRadius: 32, bottomTrailingRadius: 32,
                                   topTrailingRadius: 32, style: .continuous)
                .fill(Jade.card)
                .ignoresSafeArea(edges: .bottom)
        )
        .padding(.horizontal, 12)
        .padding(.bottom, 8)
        .accessibilityElement(children: .contain)
        .accessibilityAddTraits(.isModal)
        .accessibilityAction(.escape, dismiss)
    }
}
