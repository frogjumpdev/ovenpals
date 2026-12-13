import Foundation
import Observation
import PetCore

/// The wardrobe on this phone (PRD v0.5 §5.4): coins, wish coins, the capsule machine, what was
/// collected, each pet's outfit. Kept in the App Group's defaults and in iCloud's key-value
/// store, like the pet's other records (§9). The rules themselves are `DressUp`'s and its
/// capsule machine's (PetCore).
@MainActor
@Observable
final class DressUpStore {
    private(set) var state: DressUp

    private let defaults: UserDefaults
    private let cloud: NSUbiquitousKeyValueStore?
    private static let key = "3d.dressUp"
    /// The first day this phone gave coins for health (a workout, an on-time night, a red day
    /// rested, a disciplined week). Days before it are the history the first open read: they
    /// bring no coins, or a new user would start with a flood of them. Kept on this phone only;
    /// what another iPhone already gave comes in through iCloud anyway.
    private static let sinceKey = "3d.coinsSince"
    private let coinsSince: Date

    init(defaults: UserDefaults = AppGroup.defaults, cloud: NSUbiquitousKeyValueStore? = nil) {
        self.defaults = defaults
        self.cloud = cloud
        state = defaults.data(forKey: Self.key).flatMap { try? JSONDecoder().decode(DressUp.self, from: $0) } ?? DressUp()
        if let since = defaults.object(forKey: Self.sinceKey) as? Date {
            coinsSince = since
        } else {
            coinsSince = Calendar.current.startOfDay(for: Date())
            defaults.set(coinsSince, forKey: Self.sinceKey)
        }
        #if DEBUG
        if let seed = UserDefaults.standard.string(forKey: "hp3dDressUp") { debugSeed(seed) }
        #endif
    }

    // MARK: - Reading

    var allCollected: Bool { state.allCollected }
    var collected: Int { state.collected }
    var coins: Int { state.coins }
    var wishCoins: Int { state.wishCoins }
    /// Enough coins for a turn (or capsules are waiting), and something is left to find.
    var canSpin: Bool { state.canSpin }
    var spinsLeft: Int { state.spinsLeft }
    var itemsLeft: Int { state.itemsLeft }
    /// The first visit's turn (the party hat) is still to come.
    var welcomePending: Bool { state.welcomePending }
    /// Capsules out of the machine, waiting to be picked.
    var offer: CapsuleOffer? { state.offer }
    /// The dot on Dress up (the pet's page) and on Pets (home's dock): new coins and enough for a
    /// turn, a wish coin, or the first visit's gift.
    var dressUpDot: Bool { state.dressUpDot }

    func owns(_ id: String) -> Bool { state.owns(id) }
    func isNew(_ id: String) -> Bool { state.fresh.contains(id) }
    /// What the pet (its 3D id) wears, in slot order: what its page and home draw on it.
    func outfit(for pet: String) -> [String] { state.outfit(for: pet) }
    func worn(_ slot: DecorSlot, on pet: String) -> String? { state.worn(slot, on: pet) }

    /// How many of a place's items are collected, and how many it has ("5/11" on its tab).
    func count(_ slot: DecorSlot) -> (have: Int, all: Int) {
        let all = Decor.of(slot)
        return (all.filter { state.owns($0.id) }.count, all.count)
    }

    /// Today's coins so far, for the machine's three source chips.
    func coinsToday(now: Date = Date()) -> [CoinSource] {
        state.coinsEarned(on: DressUp.dayKey(now))
    }

    /// "Toast, wearing Cowboy hat and Bandana" (VoiceOver).
    func wearingLabel(_ pet: Pet3D) -> String {
        "\(pet.name), wearing \(wearing(pet) ?? "nothing yet")"
    }

    /// "Cowboy hat and Bandana"; nil when it wears nothing.
    func wearing(_ pet: Pet3D) -> String? {
        let names = outfit(for: pet.id).compactMap { Decor.with(id: $0)?.name }
        guard let last = names.last else { return nil }
        return names.count == 1 ? last : names.dropLast().joined(separator: ", ") + " and " + last
    }

    // MARK: - Coins coming in

    /// The first time the app is active on a day: that day's opened coin (nothing shows on home;
    /// it flies in the next time Dress up opens).
    @discardableResult
    func collectOpenedCoin(now: Date = Date()) -> Bool {
        change { $0.earn(.opened, on: DressUp.dayKey(now), at: now) }
    }

    /// The health coins (live data only), worked out again on every refresh; a day's place takes
    /// one coin, so nothing is ever counted twice:
    /// - a booked workout or 10k-step day: the workout coin of its day;
    /// - a booked night that was on time, or a leave day: the night coin;
    /// - a Whoop red day rested by the rules (known once the day is over): the rest coin, which
    ///   takes the workout's place;
    /// - a disciplined week: a wish coin.
    /// Only from the day before `coinsSince` on (a red day's rest comes the morning after).
    func collectHealthCoins(records: [CreditRecord], activityLog: [Date: Set<Activity>], leaveDays: Set<Date>,
                            disciplinedWeeks: Set<Date>, calendar: Calendar, now: Date = Date()) {
        let from = calendar.date(byAdding: .day, value: -1, to: coinsSince) ?? coinsSince
        let today = calendar.startOfDay(for: now)
        let key = { (day: Date) in DressUp.dayKey(day, calendar: calendar) }
        change { d in
            for record in records where record.day >= from && record.day <= today {
                switch record.kind {
                case .workout, .steps: d.earn(.workout, on: key(record.day), at: now)
                case .night where record.activity == .onTimeSleep: d.earn(.night, on: key(record.day), at: now)
                default: break
                }
            }
            for day in leaveDays where day >= from && day <= today {
                d.earn(.night, on: key(day), at: now)
            }
            for (day, done) in activityLog where day >= from && day < today && done.contains(.redDayRest) {
                d.earn(.rest, on: key(day), at: now)
            }
            for week in disciplinedWeeks {
                // a week that ended after this phone started giving coins
                guard let end = calendar.date(byAdding: .day, value: 7, to: week), end > coinsSince else { continue }
                d.earnWish(week: key(week), at: now)
            }
        }
    }

    // MARK: - Dress up and the machine

    /// Dress up opened: what came in since the last visit (to fly in), and the dot goes out. The
    /// first visit gives three coins for the party hat's turn.
    func visit(now: Date = Date()) -> CoinArrivals {
        change { $0.visit(at: now) }
    }

    /// Three coins in, three capsules out (or the ones still waiting).
    func spin() -> CapsuleOffer? {
        change { $0.spin() }
    }

    /// The capsule at `index` is opened: its item is the user's.
    func pick(_ index: Int) -> DecorGain? {
        change { $0.pick(index) }
    }

    /// A wish coin spent on `id`.
    func useWish(on id: String) -> DecorGain? {
        change { $0.useWish(on: id) }
    }

    func wear(_ id: String, on pet: String) {
        change { $0.wear(id, on: pet) }
    }

    func takeOff(_ slot: DecorSlot, from pet: String) {
        change { $0.takeOff(slot, from: pet) }
    }

    @discardableResult
    private func change<T>(_ body: (inout DressUp) -> T) -> T {
        var new = state
        let result = body(&new)
        if new != state {
            state = new
            save()
        }
        return result
    }

    // MARK: - iCloud

    /// Takes in another iPhone's (or a reinstall's) wardrobe: coins, turns and items add up, the
    /// newer outfits win. Returns whether anything changed here.
    @discardableResult
    func mergeFromCloud() -> Bool {
        guard let cloud, let data = cloud.data(forKey: Self.key),
              let theirs = try? JSONDecoder().decode(DressUp.self, from: data) else { return false }
        var merged = state
        merged.merge(theirs)
        guard merged != state else { return false }
        state = merged
        save(toCloud: false)
        return true
    }

    func pushToCloud() {
        cloud?.set(defaults.data(forKey: Self.key), forKey: Self.key)
    }

    private func save(toCloud: Bool = true) {
        let data = try? JSONEncoder().encode(state)
        defaults.set(data, forKey: Self.key)
        if toCloud { cloud?.set(data, forKey: Self.key) }
    }

    #if DEBUG
    /// For screenshots on the simulator (-hp3dDressUp …), each a wardrobe of 23 items and the
    /// design's outfits unless said otherwise:
    /// - ready: 2 coins saved, today's three fly in (5, Ready to spin), a wish coin kept;
    /// - short: today's opened coin flies in (1 of 3);
    /// - many: 14 coins came in since the last visit (three fly, then a stack of 11);
    /// - wish: a disciplined week's wish coin arrives (Pick an item / Later);
    /// - last: one item left and 3 coins; all: all 82 collected;
    /// - gift: a new user, the first visit (the party hat's turn).
    private func debugSeed(_ name: String) {
        var d = DressUp()
        let owned = ["party", "cowboy", "crown", "halo", "bulb", "tophat", "sunglasses", "glasses", "starglasses", "monocle",
                     "mustache", "rose", "lollipop", "whiskers", "bandana", "bowtie", "scarf", "pearls", "medal", "wings",
                     "backpack", "cape", "pinwheel"]
        let now = Date()
        let cal = Calendar.current
        func day(_ back: Int) -> String { DressUp.dayKey(cal.date(byAdding: .day, value: -back, to: now) ?? now) }
        func earlier(_ minutes: Double) -> Date { now.addingTimeInterval(-minutes * 60) }
        /// The old points paid for every item but the party hat, `extra` coins left over.
        func paid(_ items: [String], extra: Int) {
            d.owned = items
            d.welcomeGiven = true
            d.pointDays = Set((0..<(DressUp.drawCost * (items.count - 1) + extra)).map { "seed-\($0)" })
        }
        switch name {
        case "gift":
            break
        case "all":
            paid(Decor.all.map(\.id), extra: 6)
            d.lastVisit = earlier(60)
        case "last":
            paid(Decor.all.map(\.id).filter { $0 != "surfboard" }, extra: 3)
            d.lastVisit = earlier(60)
        case "short":
            paid(owned, extra: 0)
            d.lastVisit = earlier(600)
            d.earn(.opened, on: day(0), at: earlier(1))
        case "many":
            paid(owned, extra: 0)
            d.lastVisit = cal.date(byAdding: .day, value: -6, to: now)
            for back in 0..<5 {
                for source in [CoinSource.opened, .workout, .night] where !(back == 0 && source == .night) {
                    d.earn(source, on: day(back), at: earlier(Double(back * 1440 + 30)))
                }
            }
        case "wish":
            paid(owned, extra: 2)
            d.lastVisit = earlier(600)
            d.earnWish(week: day(7), at: earlier(5))
        default:
            paid(owned, extra: 2)
            d.lastVisit = earlier(600)
            d.earn(.opened, on: day(0), at: earlier(20))
            d.earn(.workout, on: day(0), at: earlier(10))
            d.earn(.night, on: day(0), at: earlier(9))
            d.earnWish(week: day(14), at: earlier(20000))
        }
        // the places it has whole, as if collected a few days apart (the Diary shows them), the
        // biggest last, with everything
        let whole = DecorSlot.allCases.filter { s in Decor.of(s).allSatisfy { d.owned.contains($0.id) } }
            .sorted { Decor.of($0).count < Decor.of($1).count }
        for (n, s) in whole.enumerated() {
            let at = cal.date(byAdding: .day, value: -(2 + 4 * (whole.count - 1 - n)), to: now) ?? now
            d.completions["\(s.rawValue):\(Decor.of(s).count)"] = at
            if d.allCollected, n == whole.count - 1 { d.completions["all:\(Decor.all.count)"] = at }
        }
        if name != "gift" {
            let have = Set(d.owned)
            let looks = ["toast": ["cowboy", "bandana"], "chili": ["sunglasses"], "coffee": ["tophat", "bowtie"], "pudding": ["halo"]]
            d.outfits = looks.mapValues { items in items.filter { have.contains($0) } }
        }
        state = d
        // into iCloud too, or the merge at launch would bring back an earlier run's wardrobe
        let data = try? JSONEncoder().encode(d)
        defaults.set(data, forKey: Self.key)
        cloud?.set(data, forKey: Self.key)
    }
    #endif
}
