import Foundation

/// What the home screen widget shows at one moment (design v3 「宠物的独处时光」, decided
/// 2026-11-15, PRD §10.3): the main pet on its own, in one of these looks. Each is an expression's
/// key pose in pet.html, so the raw values are the expression ids there.
public enum WidgetLook: String, Codable, Sendable, CaseIterable {
    /// The hour after the target wake time: the sun is up and so is the pet (醒来).
    case wakeup
    // the day: one of these every 45 minutes
    case lookaround, daydream, hum, stretch, yawn
    /// The hour before the target bedtime (看月亮).
    case moon
    /// From the target bedtime to the target wake time (熟睡).
    case sleep
    // the pet's energy, a workout booked today and a disciplined week mix these into the day
    case hop, starry, puff, proud, tired, doze
    /// A leave day, or a Whoop red day taken easy (放假).
    case holiday
    /// No data yet: Toast tilts its head (歪头好奇). The widget has this one built in.
    case tilt

    /// The looks the app photographs for the widget (`tilt` is built into it).
    public static var photographed: [WidgetLook] { allCases.filter { $0 != .tilt } }

    /// "Toast is daydreaming", for VoiceOver.
    public func spoken(_ name: String) -> String {
        switch self {
        case .wakeup: "\(name) is waking up"
        case .lookaround: "\(name) is looking around"
        case .daydream: "\(name) is daydreaming"
        case .hum: "\(name) is humming"
        case .stretch: "\(name) is stretching"
        case .yawn: "\(name) is yawning"
        case .moon: "\(name) is watching the moon"
        case .sleep: "\(name) is asleep"
        case .hop: "\(name) is hopping about"
        case .starry: "\(name) is starry-eyed"
        case .puff: "\(name) is catching its breath"
        case .proud: "\(name) is feeling proud"
        case .tired: "\(name) is taking it slow"
        case .doze: "\(name) is dozing"
        case .holiday: "\(name) is taking the day off"
        case .tilt: "\(name) is curious"
        }
    }
}

/// What the app leaves in the App Group for the widget, and what its day is worked out from.
/// The app writes it whenever one of these changes; the widget never reads health data itself.
public struct WidgetSnapshot: Codable, Sendable, Equatable {
    /// The main pet ("Toast").
    public var petName: String
    /// Which set of pictures in the widget folder is this pet in this outfit: the files are
    /// `<pictures>-<look>-<light|dark>.png`. nil while none is ready yet.
    public var pictures: String?
    /// Where the pet's feet are in its pictures, as a fraction of their height (pets stand at
    /// different heights in their box), so every pet stands on the widget's floor.
    public var feet: Double
    /// Sleep targets, minutes after midnight, as in Settings; weekend = Friday and Saturday nights.
    public var bedtimeMinutes: Int
    public var wakeMinutes: Int
    public var weekendBedtimeMinutes: Int?
    public var weekendWakeMinutes: Int?
    /// The slow condition of the last 7 days (PRD §5.5).
    public var energy: PetEnergy
    /// Days (their start) with a workout or a 10k day booked: 呼呼 comes up now and then.
    public var workoutDays: [Date]
    /// Days (their start) the pet takes off: leave nights (keyed by their morning) and a Whoop red
    /// day taken easy.
    public var restDays: [Date]
    /// While the current week is disciplined: the moment it ends. The pet looks proud now and then.
    public var proudUntil: Date?
    public var updated: Date

    public init(petName: String, pictures: String?, feet: Double = 0.772, bedtimeMinutes: Int, wakeMinutes: Int,
                weekendBedtimeMinutes: Int? = nil, weekendWakeMinutes: Int? = nil, energy: PetEnergy = .normal,
                workoutDays: [Date] = [], restDays: [Date] = [], proudUntil: Date? = nil, updated: Date = Date()) {
        self.petName = petName
        self.pictures = pictures
        self.feet = feet
        self.bedtimeMinutes = bedtimeMinutes
        self.wakeMinutes = wakeMinutes
        self.weekendBedtimeMinutes = weekendBedtimeMinutes
        self.weekendWakeMinutes = weekendWakeMinutes
        self.energy = energy
        self.workoutDays = workoutDays
        self.restDays = restDays
        self.proudUntil = proudUntil
        self.updated = updated
    }

    /// The same apart from when it was written: nothing for the widget to redo.
    public func sameDay(as other: WidgetSnapshot) -> Bool {
        var a = self, b = other
        a.updated = .distantPast
        b.updated = .distantPast
        return a == b
    }
}

/// The widget's day, laid out ahead (iOS widgets can't move, but they can change on the minute):
/// asleep from the target bedtime to the target wake time, 醒来 for the hour after it, 看月亮 for
/// the hour before bed, and in between a new look of its own every 45 minutes, which the pet's
/// energy, a workout and a disciplined week tip one way or another (the same rules as the home
/// screen's idle). A day off is 放假 all day. No numbers, no reminders, never sad.
public struct WidgetDay: Sendable {
    public var calendar: Calendar
    /// How long one look of the day lasts.
    public static let slotMinutes = 45
    /// The looks change only on these steps (the targets are in half hours, slots in 45 minutes).
    public static let stepMinutes = 15

    public init(calendar: Calendar = .current) {
        self.calendar = calendar
    }

    /// The look at `date`.
    public func look(at date: Date, _ s: WidgetSnapshot) -> WidgetLook {
        let now = minutes(of: date)
        let today = calendar.startOfDay(for: date)
        if isAsleep(now: now, today: today, s) { return .sleep }
        let wake = targets(nightEnding: today, s).wake
        let sinceWake = now - wake
        if sinceWake >= 0 && sinceWake < 60 { return .wakeup }
        if isHourBeforeBed(now: now, today: today, s) { return .moon }
        if s.restDays.contains(where: { calendar.isDate($0, inSameDayAs: today) }) { return .holiday }
        // the slots of the day count from an hour after waking (before that, from midnight)
        let slot = sinceWake >= 60 ? (sinceWake - 60) / Self.slotMinutes : 1000 + now / Self.slotMinutes
        return dayLook(slot: slot, today: today, date: date, s)
    }

    /// The looks from `start` for `hours`, one entry for each change (the first at `start`).
    public func entries(from start: Date, hours: Int = 24, _ s: WidgetSnapshot) -> [(date: Date, look: WidgetLook)] {
        var out: [(date: Date, look: WidgetLook)] = [(start, look(at: start, s))]
        // from the next quarter hour on, every quarter hour
        let step = Self.stepMinutes * 60
        let startOfDay = calendar.startOfDay(for: start)
        let into = Int(start.timeIntervalSince(startOfDay))
        var t = startOfDay.addingTimeInterval(Double((into / step + 1) * step))
        let end = start.addingTimeInterval(Double(hours * 3600))
        while t < end {
            let l = look(at: t, s)
            if l != out[out.count - 1].look { out.append((t, l)) }
            t = t.addingTimeInterval(Double(step))
        }
        return out
    }

    // MARK: - The day's own looks

    /// The pool one slot draws from: the usual idle, tipped by the energy, 呼呼 on a workout day
    /// (about one slot in three), 骄傲 now and then through a disciplined week.
    func pool(energy: PetEnergy, workedOut: Bool, proud: Bool) -> [WidgetLook] {
        var pool: [WidgetLook]
        switch energy {
        case .lively: pool = [.hum, .hum, .hop, .hop, .starry, .lookaround, .daydream]
        case .normal: pool = [.lookaround, .lookaround, .daydream, .daydream, .hum, .stretch, .yawn]
        case .low: pool = [.yawn, .yawn, .daydream, .daydream, .doze, .tired, .lookaround]
        }
        if workedOut { pool += [.puff, .puff, .puff] }
        if proud { pool += [.proud] }
        return pool
    }

    private func dayLook(slot: Int, today: Date, date: Date, _ s: WidgetSnapshot) -> WidgetLook {
        let workedOut = s.workoutDays.contains { calendar.isDate($0, inSameDayAs: today) }
        let proud = s.proudUntil.map { date < $0 } ?? false
        let pool = pool(energy: s.energy, workedOut: workedOut, proud: proud)
        let day = Int(today.timeIntervalSinceReferenceDate / 86_400)
        // the same day always plays out the same way, and never shows one look twice in a row:
        // the slots are drawn in order from the first, each one against the one before
        var before: WidgetLook?
        var pick = pool[0]
        for k in (slot >= 1000 ? 1000 : 0)...slot {
            pick = pool[Self.mix(day, k) % pool.count]
            if pick == before { pick = pool[(Self.mix(day, k) + 1 + pool.count / 2) % pool.count] }
            if pick == before { pick = pool.first { $0 != before } ?? pick }
            before = pick
        }
        return pick
    }

    /// A small stable hash (not Swift's Hasher, which changes every launch).
    static func mix(_ a: Int, _ b: Int) -> Int {
        // splitmix64 of the two
        var z = UInt64(bitPattern: Int64(a)) &* 0x9E37_79B9_7F4A_7C15 &+ UInt64(bitPattern: Int64(b)) &* 0xD1B5_4A32_D192_ED03
        z = z &+ 0x9E37_79B9_7F4A_7C15
        z = (z ^ (z >> 30)) &* 0xBF58_476D_1CE4_E5B9
        z = (z ^ (z >> 27)) &* 0x94D0_49BB_1331_11EB
        z ^= z >> 31
        return Int(z % 1_000_003)
    }

    // MARK: - The targets (as SleepSchedule in the app)

    private func minutes(of date: Date) -> Int {
        calendar.component(.hour, from: date) * 60 + calendar.component(.minute, from: date)
    }

    /// Targets for the night ending on the morning of `morning`.
    func targets(nightEnding morning: Date, _ s: WidgetSnapshot) -> (bed: Int, wake: Int) {
        let weekend = calendar.isDateInWeekend(morning)
        return ((weekend ? s.weekendBedtimeMinutes : nil) ?? s.bedtimeMinutes,
                (weekend ? s.weekendWakeMinutes : nil) ?? s.wakeMinutes)
    }

    /// Before noon the night ends this morning, otherwise the next one.
    private func morning(now: Int, today: Date) -> Date {
        now < 12 * 60 ? today : calendar.date(byAdding: .day, value: 1, to: today) ?? today
    }

    private func isAsleep(now: Int, today: Date, _ s: WidgetSnapshot) -> Bool {
        let (bed, wake) = targets(nightEnding: morning(now: now, today: today), s)
        return bed > wake ? (now >= bed || now < wake) : (now >= bed && now < wake)
    }

    private func isHourBeforeBed(now: Int, today: Date, _ s: WidgetSnapshot) -> Bool {
        let bed = targets(nightEnding: morning(now: now, today: today), s).bed
        let untilBed = ((bed - now) % 1440 + 1440) % 1440
        return untilBed > 0 && untilBed <= 60 && !isAsleep(now: now, today: today, s)
    }
}
