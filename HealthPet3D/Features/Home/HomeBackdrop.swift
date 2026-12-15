import SwiftUI

/// Home's background, A 柔光呼吸 (proposed 2026-12-15): the plain canvas, two very faint washes
/// of jade and lemon at the corners that drift there and back over half a minute, and a soft
/// light behind the pet that swells and settles at a resting breath (in 5 s, out 5 s).
///
/// The light's colour and pace follow Whoop's recovery today, in Whoop's own zones: fresher and a
/// little quicker in the green, warm white in the yellow, warmer, paler and slower in the red; never
/// red itself. No recovery (not scored yet, or not a Whoop user) is the yellow's warm white.
///
/// Only this layer changes: the pet's page is transparent, and the rows, bubbles and dock sit on
/// top as before. Gradients and a slow clock only, no blur. With Reduce Motion, off screen or in
/// the background it holds still, half way through a breath.
struct HomeBackdrop: View {
    enum Tone: Equatable {
        case lively, normal, low

        /// Whoop's zones: green from 67%, red below 34% (the red-day rule's line).
        init(recovery: Double?) {
            guard let recovery else { self = .normal; return }
            if recovery >= 0.67 { self = .lively } else if recovery < 0.34 { self = .low } else { self = .normal }
        }
    }

    var tone: Tone
    /// The middle of the pet, in this view's own points; nil = a little above the middle.
    var focus: CGPoint?
    var moving: Bool

    @Environment(\.colorScheme) private var scheme
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        GeometryReader { geo in
            let size = geo.size
            TimelineView(.animation(minimumInterval: 1.0 / 30, paused: !moving || reduceMotion)) { context in
                let t = moving && !reduceMotion ? context.date.timeIntervalSinceReferenceDate : 0
                layers(size: size, t: t)
            }
        }
        .background(Jade.canvas)
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }

    private func layers(size: CGSize, t: TimeInterval) -> some View {
        let p = palette
        let w = size.width, h = size.height
        // there and back: 0 → 1 → 0, eased at both ends
        func wave(_ period: Double) -> Double { (1 - cos(2 * .pi * t / period)) / 2 }
        let breath = t == 0 ? 0.5 : wave(p.breath)
        let d1 = wave(52), d2 = wave(66)
        let centre = focus ?? CGPoint(x: w / 2, y: h * 0.47)
        let glow = w * 1.2
        return ZStack(alignment: .topLeading) {
            // jade, top left
            wash(p.wash1, width: w * 0.9, height: h * 0.83)
                .scaleEffect(1 + 0.1 * d1)
                .position(x: w * 0.15 + w * 0.112 * d1, y: h * 0.12 + h * 0.08 * d1)
            // lemon, bottom right
            wash(p.wash2, width: w * 0.83, height: h * 0.96)
                .scaleEffect(1 + 0.08 * d2)
                .position(x: w * 0.88 - w * 0.096 * d2, y: h * 0.82 - h * 0.064 * d2)
            // the light behind the pet
            Circle()
                .fill(RadialGradient(stops: [
                    .init(color: p.glow, location: 0),
                    .init(color: p.glow.opacity(0.55), location: 0.45),
                    .init(color: p.glow.opacity(0), location: 1),
                ], center: .center, startRadius: 0, endRadius: glow / 2))
                .frame(width: glow, height: glow)
                .scaleEffect(0.9 + 0.17 * breath)
                .opacity(p.glowMax * (0.6 + 0.4 * breath))
                .position(centre)
        }
        .frame(width: w, height: h)
        .clipped()
    }

    private func wash(_ color: Color, width: CGFloat, height: CGFloat) -> some View {
        Ellipse()
            .fill(EllipticalGradient(colors: [color, color.opacity(0)], center: .center,
                                     startRadiusFraction: 0, endRadiusFraction: 0.5))
            .frame(width: width, height: height)
    }

    private struct Palette {
        var wash1: Color, wash2: Color, glow: Color
        /// Seconds for one breath, in and out.
        var breath: Double
        var glowMax: Double
    }

    private var palette: Palette {
        let dark = scheme == .dark
        switch tone {
        case .lively:
            return dark ? Palette(wash1: .hex(0x1D2D1F), wash2: .hex(0x2A2E19), glow: .hex(0x283622), breath: 8.6, glowMax: 1)
                        : Palette(wash1: .hex(0xCFE0C0), wash2: .hex(0xE8E5B2), glow: .hex(0xF7FBE9), breath: 8.6, glowMax: 1)
        case .normal:
            return dark ? Palette(wash1: .hex(0x1C291E), wash2: .hex(0x27291B), glow: .hex(0x2A3624), breath: 10, glowMax: 1)
                        : Palette(wash1: .hex(0xD5E0CB), wash2: .hex(0xECE4C8), glow: .hex(0xFFFCF2), breath: 10, glowMax: 1)
        case .low:
            return dark ? Palette(wash1: .hex(0x211F1B), wash2: .hex(0x262219), glow: .hex(0x28241F), breath: 13, glowMax: 0.8)
                        : Palette(wash1: .hex(0xE2DCD3), wash2: .hex(0xEADBC9), glow: .hex(0xFBF2E7), breath: 13, glowMax: 0.8)
        }
    }
}

private extension Color {
    static func hex(_ value: UInt32) -> Color { Color(UIColor(hex: value)) }
}
