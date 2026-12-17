import SwiftUI

/// Home's background (decided 2026-12-15: A 柔光呼吸 and B 一天的天色 together). Two things move,
/// each with its own meaning:
///
/// - The sky follows the user's own day (`DaySky`): morning light after the wake-up target, a misty
///   jade by day, a warm afternoon, dusk in the two hours before the bedtime target, then night (with
///   a few stars in dark mode). The sun and moon are only a faint light crossing the top, never
///   drawn, so they don't clash with the pet's own sun and moon. Two bands of mist drift across.
///   By day (2026-12-17, the daytime match for the stars): a few faint beams slant down from the
///   sun's light, with motes glinting in them. They follow the sun, from the top left after waking
///   to the top right in the afternoon, are strongest while it is low and fade out by dusk.
/// - A soft light behind the pet swells and settles at a resting breath (in 5 s, out 5 s). Its colour
///   and pace follow Whoop's recovery today, in Whoop's own zones: fresher and a little quicker in
///   the green, warm white in the yellow, warmer, paler and slower in the red; never red itself.
///   No recovery (not scored yet, or not a Whoop user) is the yellow's warm white.
///
/// The sky's lower part is always the plain canvas, so the rows and the dock sit where they did; by
/// day its top is no darker than the canvas, so grey labels keep their contrast (PRD v0.3 §8.1).
/// Only this layer is new: the pet's page is transparent, and everything else sits on top as before.
/// Gradients and a slow clock, no blur. With Reduce Motion, off screen or in the background nothing
/// drifts or breathes; the sky still turns with the time.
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
    var sky: DaySky
    /// The middle of the pet, in this view's own points; nil = a little above the middle.
    var focus: CGPoint?
    var moving: Bool

    @Environment(\.colorScheme) private var scheme
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        GeometryReader { geo in
            let size = geo.size
            TimelineView(.animation(minimumInterval: 1.0 / 30, paused: !moving || reduceMotion)) { context in
                layers(size: size, t: moving && !reduceMotion ? context.date.timeIntervalSinceReferenceDate : nil)
            }
        }
        .background(Jade.canvas)
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }

    /// `t`: seconds on a running clock, nil = held still.
    private func layers(size: CGSize, t: TimeInterval?) -> some View {
        let dark = scheme == .dark
        let w = size.width, h = size.height
        // there and back: 0 → 1 → 0, eased at both ends; held still half way
        func wave(_ period: Double, from start: Double = 0) -> Double {
            guard let t else { return 0.5 }
            return (1 - cos(2 * .pi * (t / period + start))) / 2
        }
        // to and fro: -1 … 1; held still in the middle
        func sway(_ period: Double, from start: Double = 0) -> Double {
            guard let t else { return 0 }
            return sin(2 * .pi * (t / period + start))
        }
        let colors = dark ? sky.dark : sky.light
        let sun = dark ? sky.sunDark : sky.sunLight
        let p = palette(dark: dark)
        let breath = wave(p.breath)
        let centre = focus ?? CGPoint(x: w / 2, y: h * 0.47)
        let glow = w * 1.2
        let mist = Color.white.opacity(dark ? 0.035 : 0.42)
        return ZStack(alignment: .topLeading) {
            LinearGradient(stops: [
                .init(color: colors[0], location: 0),
                .init(color: colors[1], location: 0.46),
                .init(color: Jade.canvas, location: 0.78),
            ], startPoint: .top, endPoint: .bottom)
            // the sun or the moon: a faint light, never drawn
            glowDisc(sun, diameter: w * 0.7)
                .position(x: w * sky.sunAt.x, y: h * sky.sunAt.y)
            if sky.rays > 0 {
                ForEach(Array(Self.beams(size: size, sky: sky, sway: sway(41)).enumerated()), id: \.offset) { i, beam in
                    sunbeam(dark ? sky.rayDark : sky.rayLight, beam: beam, peak: dark ? 0.75 : 0.95)
                        .opacity(sky.rays * (0.45 + 0.55 * wave(beam.swell, from: Double(i) * 0.3)))
                }
            }
            // two bands of mist, 48 s and 63 s each way
            band(mist, width: w * 1.8, height: h * 0.3)
                .position(x: w * (0.5 + 0.396 * wave(96)), y: h * 0.37)
            band(mist, width: w * 1.8, height: h * 0.3)
                .position(x: w * (0.5 + 0.396 * wave(126, from: 0.5)), y: h * 0.73)
            if dark, sky.stars > 0 {
                stars(width: w, height: h * 0.55, t: t)
                    .opacity(sky.stars)
            }
            if sky.rays > 0 {
                motes(size: size, dark: dark, t: t)
                    .opacity(sky.rays)
            }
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

    private func glowDisc(_ color: Color, diameter: CGFloat) -> some View {
        Circle()
            .fill(RadialGradient(colors: [color, color.opacity(0)], center: .center, startRadius: 0, endRadius: diameter / 2))
            .frame(width: diameter, height: diameter)
    }

    private func band(_ color: Color, width: CGFloat, height: CGFloat) -> some View {
        Ellipse()
            .fill(EllipticalGradient(colors: [color, color.opacity(0)], center: .center,
                                     startRadiusFraction: 0, endRadiusFraction: 0.5))
            .frame(width: width, height: height)
    }

    /// One beam of the day's light: where it starts, which way it points, how wide and long.
    private struct Beam {
        var origin: CGPoint
        /// Degrees from straight down, clockwise (to the left) positive.
        var angle: Double
        var width: CGFloat
        var length: CGFloat
        /// Seconds for it to brighten and dim again.
        var swell: Double

        var direction: CGVector {
            let r = angle * .pi / 180
            return CGVector(dx: CGFloat(-sin(r)), dy: CGFloat(cos(r)))
        }
        var across: CGVector {
            let r = angle * .pi / 180
            return CGVector(dx: CGFloat(cos(r)), dy: CGFloat(sin(r)))
        }
    }

    // angle off the aim (°), width (× screen width), length (× height), seconds per swell
    private static let beamShapes: [(Double, CGFloat, CGFloat, Double)] = [
        (-13, 0.26, 0.8, 13), (-4, 0.12, 0.95, 17), (5, 0.2, 0.86, 11), (14, 0.1, 0.7, 19),
    ]

    /// Four beams fanning out of the sun's light towards the middle of the screen. They start a
    /// little above it, so they stream in from the top edge; the fan sways ±1.5° every 41 s.
    private static func beams(size: CGSize, sky: DaySky, sway: Double) -> [Beam] {
        let w = size.width, h = size.height
        let origin = CGPoint(x: sky.sunAt.x * w, y: (sky.sunAt.y - 0.12) * h)
        let aim = Double(atan2(origin.x - 0.5 * w, 0.7 * h - origin.y)) * 180 / .pi + 1.5 * sway
        return beamShapes.map { off, width, length, swell in
            Beam(origin: origin, angle: aim + off, width: width * w, length: length * h, swell: swell)
        }
    }

    /// Soft across, fading out along its length (and at its very start, so there is no bright point).
    private func sunbeam(_ color: Color, beam: Beam, peak: Double) -> some View {
        Rectangle()
            .fill(LinearGradient(colors: [color.opacity(0), color.opacity(peak), color.opacity(0)],
                                 startPoint: .leading, endPoint: .trailing))
            .mask(LinearGradient(stops: [
                .init(color: .clear, location: 0),
                .init(color: .black, location: 0.14),
                .init(color: .black.opacity(0.55), location: 0.55),
                .init(color: .clear, location: 1),
            ], startPoint: .top, endPoint: .bottom))
            .frame(width: beam.width, height: beam.length)
            .rotationEffect(.degrees(beam.angle), anchor: .top)
            .position(x: beam.origin.x, y: beam.origin.y + beam.length / 2)
    }

    /// Twelve motes in the beams: each rises a little over 19–29 s, fading in and out, and glints
    /// every 3–5 s. Golden glints by day, a dim warm light in dark mode.
    private func motes(size: CGSize, dark: Bool, t: TimeInterval?) -> some View {
        let beams = Self.beams(size: size, sky: sky, sway: t.map { sin(2 * .pi * $0 / 41) } ?? 0)
        let stops: [Gradient.Stop] = dark ? [
            .init(color: Color(.sRGB, red: 1, green: 0.957, blue: 0.863, opacity: 0.85), location: 0.18),
            .init(color: Color(.sRGB, red: 1, green: 0.886, blue: 0.667, opacity: 0.25), location: 0.45),
            .init(color: Color(.sRGB, red: 1, green: 0.886, blue: 0.667, opacity: 0), location: 1),
        ] : [
            .init(color: Color(.sRGB, red: 1, green: 1, blue: 0.988, opacity: 1), location: 0.18),
            .init(color: Color(.sRGB, red: 1, green: 0.808, blue: 0.431, opacity: 0.55), location: 0.42),
            .init(color: Color(.sRGB, red: 1, green: 0.808, blue: 0.431, opacity: 0), location: 1),
        ]
        return Canvas { context, _ in
            func frac(_ x: Double) -> Double { x - floor(x) }
            for i in 0..<12 {
                let n = Double(i)
                let rise = 19 + Double((i * 7) % 11)
                let q: Double = t.map { frac($0 / rise + n * 0.37) } ?? 0.5
                let drift: Double = t.map { sin(2 * .pi * ($0 / (rise * 0.7) + n * 0.13)) } ?? 0
                let glint: Double = t.map { (1 - cos(2 * .pi * ($0 / (3.2 + Double(i % 4) * 0.7) + n * 0.21))) / 2 } ?? 0.5
                let beam = beams[i % beams.count]
                let along = CGFloat(0.22 + 0.5 * frac(n * 0.618)) * beam.length
                let side = CGFloat((frac(n * 0.381) - 0.5) * 0.7) * beam.width
                let dir = beam.direction, across = beam.across
                let x: CGFloat = beam.origin.x + dir.dx * along + across.dx * side + size.width * CGFloat(0.012 * drift)
                let y: CGFloat = beam.origin.y + dir.dy * along + across.dy * side - size.height * CGFloat(0.05 * q)
                let r: CGFloat = size.width * (0.02 + 0.008 * CGFloat(i % 3)) / 2
                context.opacity = sin(.pi * q) * (0.5 + 0.5 * glint)
                context.fill(Path(ellipseIn: CGRect(x: x - r, y: y - r, width: r * 2, height: r * 2)),
                             with: .radialGradient(Gradient(stops: stops), center: CGPoint(x: x, y: y), startRadius: 0, endRadius: r))
            }
        }
        .frame(width: size.width, height: size.height)
    }

    /// Sixteen small stars over the top half, each twinkling every 4 s.
    private func stars(width: CGFloat, height: CGFloat, t: TimeInterval?) -> some View {
        Canvas { context, _ in
            for i in 0..<16 {
                let x = CGFloat((i * 37 + 11) % 97) / 100 * width
                let y = CGFloat((i * 53 + 7) % 90) / 100 * height
                let r = width * 0.004 * (0.6 + CGFloat(i % 3) * 0.3)
                let twinkle = t.map { 1 - 0.75 * (1 - cos(2 * .pi * ($0 / 4 + Double(i) * 0.175))) / 2 } ?? 1
                context.opacity = twinkle
                context.fill(Path(ellipseIn: CGRect(x: x - r, y: y - r, width: r * 2, height: r * 2)),
                             with: .color(Color(UIColor(hex: 0xE9EEF6))))
            }
        }
        .frame(width: width, height: height)
    }

    private struct Palette {
        var glow: Color
        /// Seconds for one breath, in and out.
        var breath: Double
        var glowMax: Double
    }

    private func palette(dark: Bool) -> Palette {
        switch tone {
        // at night the three are told apart by hue: jade, olive, brown
        case .lively: Palette(glow: .hex(dark ? 0x223A26 : 0xF3FBE6), breath: 8.6, glowMax: 1)
        case .normal: Palette(glow: .hex(dark ? 0x303323 : 0xFFFCF2), breath: 10, glowMax: 1)
        case .low: Palette(glow: .hex(dark ? 0x30281F : 0xFBF0E4), breath: 13, glowMax: 0.8)
        }
    }
}

/// B 一天的天色: the sky at a moment of the user's day, between their own wake-up and bedtime
/// targets (weekend targets on weekend days). The day's places, for 07:00 and 23:00:
/// 05:00 before dawn · 07:00 morning light · 09:30 day · 13:00 midday · 17:00 afternoon ·
/// 21:00 dusk · 23:00 night, and back to before dawn. A shorter or longer day stretches between them.
struct DaySky: Equatable {
    /// The sky's top and middle, by day and at night (its lower part is the canvas).
    var light: [Color]
    var dark: [Color]
    var sunLight: Color
    var sunDark: Color
    /// Where the sun or moon's light is, as fractions of the screen.
    var sunAt: CGPoint
    /// 0...1, dark mode only.
    var stars: Double
    /// 0...1: the beams and motes of daylight, strongest while the sun is low in the morning and
    /// afternoon, fainter at midday, gone by bedtime.
    var rays: Double
    /// The beams' colour: the sun's own, leaning warm gold by day so it shows on a pale sky.
    var rayLight: Color
    var rayDark: Color

    private struct Key {
        var light: (UInt32, UInt32)
        var dark: (UInt32, UInt32)
        var sunLight: (UInt32, Double)
        var sunDark: (UInt32, Double)
        var stars: Double
        var rays: Double = 0
    }

    // by day the top is lifted to the canvas's lightness: the grey labels keep 4.5:1
    private static let beforeDawn = Key(light: (0xE9E7F2, 0xEAE9EB), dark: (0x0E141A, 0x111619), sunLight: (0xE2E8F4, 0), sunDark: (0x3C485C, 0), stars: 0.6)
    private static let keys: [Key] = [
        beforeDawn,
        Key(light: (0xFDE4CE, 0xF2E7DB), dark: (0x2A241D, 0x1A1B16), sunLight: (0xFFECCE, 0.85), sunDark: (0x5C4830, 0.55), stars: 0, rays: 0.85),  // wake-up
        Key(light: (0xE4ECE0, 0xE8EBE3), dark: (0x1A251E, 0x151B15), sunLight: (0xFFF8E2, 0.75), sunDark: (0x3C4632, 0.4), stars: 0, rays: 1),     // day
        Key(light: (0xDFECE9, 0xE5EBE6), dark: (0x172420, 0x141C17), sunLight: (0xFFFCF0, 0.7), sunDark: (0x38483C, 0.38), stars: 0, rays: 0.7),   // midday
        Key(light: (0xF2E9D1, 0xEEE9DD), dark: (0x25241A, 0x181A14), sunLight: (0xFFEEC8, 0.75), sunDark: (0x544A2C, 0.45), stars: 0, rays: 1),    // afternoon
        Key(light: (0xF8E3E7, 0xF1E7E3), dark: (0x251E29, 0x18171A), sunLight: (0xFFD6C8, 0.6), sunDark: (0x5C3C48, 0.45), stars: 0, rays: 0.35),  // dusk
        Key(light: (0xE7E8F5, 0xE8E8EE), dark: (0x0D1421, 0x10161B), sunLight: (0xDEE6F4, 0.6), sunDark: (0x42526C, 0.5), stars: 1),     // bedtime
        beforeDawn,
    ]

    /// The sky at `date` for these targets.
    init(at date: Date, schedule: SleepSchedule, calendar: Calendar = .current) {
        let today = calendar.startOfDay(for: date)
        let tomorrow = calendar.date(byAdding: .day, value: 1, to: today) ?? today
        let now = Double(calendar.component(.hour, from: date) * 60 + calendar.component(.minute, from: date))
            + Double(calendar.component(.second, from: date)) / 60
        self.init(minute: now, wake: schedule.targets(nightEnding: today, calendar: calendar).wake,
                  bed: schedule.targets(nightEnding: tomorrow, calendar: calendar).bed)
    }

    /// `minute`, `wake`, `bed`: minutes after midnight (a bedtime before noon is after midnight).
    init(minute: Double, wake: Int, bed: Int) {
        let w = Double(wake)
        let b = Double(bed < 12 * 60 ? bed + 1440 : bed)
        let day = max(b - w, 60), night = 1440 - day
        let marks = [w - min(120, night / 4), w, w + min(150, day * 0.15), w + day * 0.375,
                     b - min(360, day * 0.375), b - min(120, day * 0.125), b, w + 1440 - min(120, night / 4)]
        var m = minute
        if m < marks[0] { m += 1440 }
        if m >= marks[7] { m -= 1440 }
        let i = max(0, min(marks.count - 2, (marks.lastIndex { $0 <= m }) ?? 0))
        let f = max(0, min(1, (m - marks[i]) / max(marks[i + 1] - marks[i], 1)))
        let a = Self.keys[i], z = Self.keys[i + 1]
        light = [Self.mix(a.light.0, z.light.0, f), Self.mix(a.light.1, z.light.1, f)]
        dark = [Self.mix(a.dark.0, z.dark.0, f), Self.mix(a.dark.1, z.dark.1, f)]
        sunLight = Self.mix(a.sunLight.0, z.sunLight.0, f).opacity(a.sunLight.1 + (z.sunLight.1 - a.sunLight.1) * f)
        sunDark = Self.mix(a.sunDark.0, z.sunDark.0, f).opacity(a.sunDark.1 + (z.sunDark.1 - a.sunDark.1) * f)
        stars = a.stars + (z.stars - a.stars) * f
        rays = a.rays + (z.rays - a.rays) * f
        rayLight = Self.mix(a.sunLight.0, z.sunLight.0, f, towards: 0xFFE4A5, by: 0.5)
        rayDark = Self.mix(a.sunDark.0, z.sunDark.0, f)
        // the sun crosses from the left (waking) to the right (bedtime) in a low arc; the moon after it
        if m <= b {
            let p = max(0, min(1, (m - w) / day))
            sunAt = CGPoint(x: 0.14 + p * 0.72, y: 0.2 - sin(p * .pi) * 0.1)
        } else {
            let p = max(0, min(1, (m - b) / night))
            sunAt = CGPoint(x: 0.2 + p * 0.6, y: 0.14)
        }
    }

    /// From `a` to `b` by `f`, then `by` of the way on to `towards`.
    private static func mix(_ a: UInt32, _ b: UInt32, _ f: Double, towards c: UInt32 = 0, by g: Double = 0) -> Color {
        func part(_ v: UInt32, _ shift: UInt32) -> Double { Double((v >> shift) & 0xFF) / 255 }
        func at(_ shift: UInt32) -> Double {
            let ab = part(a, shift) + (part(b, shift) - part(a, shift)) * f
            return ab + (part(c, shift) - ab) * g
        }
        return Color(.sRGB, red: at(16), green: at(8), blue: at(0))
    }
}

private extension Color {
    static func hex(_ value: UInt32) -> Color { Color(UIColor(hex: value)) }
}
