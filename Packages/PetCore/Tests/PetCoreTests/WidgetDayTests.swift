import XCTest
@testable import PetCore

/// The home screen widget's day (design v3 「宠物的独处时光」, decided 2026-11-15; PRD §10.3).
final class WidgetDayTests: XCTestCase {
    private var calendar: Calendar = {
        var c = Calendar(identifier: .gregorian)
        c.timeZone = TimeZone(identifier: "UTC")!
        return c
    }()

    /// Monday 2026-10-26, 00:00 UTC.
    private let monday = Date(timeIntervalSince1970: 1_792_972_800)

    private func at(_ dayOffset: Int, _ hour: Int, _ minute: Int = 0) -> Date {
        let day = calendar.date(byAdding: .day, value: dayOffset, to: monday)!
        return calendar.date(bySettingHour: hour, minute: minute, second: 0, of: day)!
    }

    private var day: WidgetDay { WidgetDay(calendar: calendar) }

    /// Bed 23:00, up 07:30 (the design's example day).
    private func snapshot(energy: PetEnergy = .normal, workoutDays: [Date] = [], restDays: [Date] = [],
                          proudUntil: Date? = nil) -> WidgetSnapshot {
        WidgetSnapshot(petName: "Toast", pictures: "toast-party+bandana", bedtimeMinutes: 23 * 60, wakeMinutes: 7 * 60 + 30,
                       energy: energy, workoutDays: workoutDays, restDays: restDays, proudUntil: proudUntil, updated: monday)
    }

    /// Every look from 08:30 to 21:59 on day `offset`, a quarter hour apart.
    private func daytime(_ offset: Int, _ s: WidgetSnapshot) -> [WidgetLook] {
        stride(from: 8 * 60 + 30, to: 22 * 60, by: 15).map { day.look(at: at(offset, $0 / 60, $0 % 60), s) }
    }

    func testTheNightTheMorningAndTheHourBeforeBed() {
        let s = snapshot()
        XCTAssertEqual(day.look(at: at(0, 3), s), .sleep)
        XCTAssertEqual(day.look(at: at(0, 7, 29), s), .sleep)
        XCTAssertEqual(day.look(at: at(0, 7, 30), s), .wakeup, "the sun comes up at the wake target")
        XCTAssertEqual(day.look(at: at(0, 8, 29), s), .wakeup, "for an hour")
        XCTAssertNotEqual(day.look(at: at(0, 8, 30), s), .wakeup)
        XCTAssertEqual(day.look(at: at(0, 21, 59), s) == .moon, false)
        XCTAssertEqual(day.look(at: at(0, 22), s), .moon, "看月亮 the hour before bed")
        XCTAssertEqual(day.look(at: at(0, 22, 59), s), .moon)
        XCTAssertEqual(day.look(at: at(0, 23), s), .sleep)
        XCTAssertEqual(day.look(at: at(0, 23, 59), s), .sleep)
    }

    func testTheWeekendTargets() {
        var s = snapshot()
        s.weekendBedtimeMinutes = 30          // Friday and Saturday nights: bed 00:30
        s.weekendWakeMinutes = 9 * 60         // Saturday and Sunday mornings: up at 09:00
        // Friday 23:30 is still up: the night ends on Saturday morning
        XCTAssertEqual(day.look(at: at(4, 23, 30), s), .moon)
        XCTAssertEqual(day.look(at: at(5, 0, 30), s), .sleep)
        XCTAssertEqual(day.look(at: at(5, 8, 30), s), .sleep, "Saturday: asleep till 09:00")
        XCTAssertEqual(day.look(at: at(5, 9), s), .wakeup)
        XCTAssertEqual(day.look(at: at(0, 7, 30), s), .wakeup, "Monday keeps the weekday targets")
    }

    func testABedtimeAfterMidnight() {
        var s = snapshot()
        s.bedtimeMinutes = 60
        s.wakeMinutes = 8 * 60
        XCTAssertEqual(day.look(at: at(1, 0, 0), s), .moon)
        XCTAssertEqual(day.look(at: at(1, 0, 59), s), .moon)
        XCTAssertEqual(day.look(at: at(1, 1), s), .sleep)
        XCTAssertEqual(day.look(at: at(1, 7, 59), s), .sleep)
        XCTAssertEqual(day.look(at: at(1, 8), s), .wakeup)
        XCTAssertFalse([WidgetLook.sleep, .moon, .wakeup].contains(day.look(at: at(0, 23, 30), s)),
                       "still up before an after-midnight bedtime")
    }

    func testADayOffIsHolidayAllDayButTheNightStaysTheNight() {
        let s = snapshot(restDays: [at(2, 0)])
        XCTAssertEqual(Set(daytime(2, s)), [.holiday])
        XCTAssertEqual(day.look(at: at(2, 7, 45), s), .wakeup)
        XCTAssertEqual(day.look(at: at(2, 22, 15), s), .moon)
        XCTAssertEqual(day.look(at: at(2, 23, 15), s), .sleep)
        XCTAssertFalse(daytime(1, s).contains(.holiday), "only that day")
    }

    func testTheDayChangesEvery45MinutesAndNeverRepeatsAtOnce() {
        let s = snapshot()
        for offset in 0..<14 {
            // one look per slot: 08:30, 09:15, 10:00, ...
            let slots = stride(from: 8 * 60 + 30, to: 22 * 60, by: 45).map { day.look(at: at(offset, $0 / 60, $0 % 60), s) }
            for (a, b) in zip(slots, slots.dropFirst()) { XCTAssertNotEqual(a, b, "day \(offset): \(slots)") }
            // and it holds through the slot
            for start in stride(from: 8 * 60 + 30, to: 21 * 60, by: 45) {
                let first = day.look(at: at(offset, start / 60, start % 60), s)
                let late = day.look(at: at(offset, (start + 44) / 60, (start + 44) % 60), s)
                XCTAssertEqual(first, late)
            }
        }
        XCTAssertEqual(daytime(3, s), daytime(3, s), "the same day plays out the same way")
    }

    func testEnergyTipsTheDay() {
        let week = 0..<28
        let low = Set(week.flatMap { daytime($0, snapshot(energy: .low)) })
        let lively = Set(week.flatMap { daytime($0, snapshot(energy: .lively)) })
        let normal = Set(week.flatMap { daytime($0, snapshot(energy: .normal)) })
        XCTAssertTrue(low.isDisjoint(with: [.hop, .starry, .hum]), "a low week: no hops or sparkles")
        XCTAssertTrue(low.isSuperset(of: [.yawn, .daydream, .doze, .tired]))
        XCTAssertTrue(lively.isSuperset(of: [.hum, .hop, .starry]))
        XCTAssertTrue(lively.isDisjoint(with: [.yawn, .doze, .tired]))
        XCTAssertTrue(normal.isSuperset(of: [.lookaround, .daydream, .hum, .stretch, .yawn]))
        let never: Set<WidgetLook> = [.sleep, .moon, .wakeup, .holiday, .tilt, .puff, .proud]
        for set in [low, lively, normal] { XCTAssertTrue(set.isDisjoint(with: never)) }
    }

    func testAWorkoutDayBringsPuffOnlyThatDay() {
        let workouts = (0..<14).map { at($0, 0) }
        let s = snapshot(workoutDays: workouts)
        let looks = (0..<14).flatMap { daytime($0, s) }
        let share = Double(looks.filter { $0 == .puff }.count) / Double(looks.count)
        XCTAssertGreaterThan(share, 0.15, "呼呼 about one slot in three")
        XCTAssertLessThan(share, 0.55)
        let quiet = snapshot(workoutDays: [at(0, 0)])
        XCTAssertFalse((1..<14).flatMap { daytime($0, quiet) }.contains(.puff))
    }

    func testProudThroughADisciplinedWeekOnly() {
        let s = snapshot(proudUntil: at(7, 0))      // this week is done; it ends next Monday
        let thisWeek = (0..<7).flatMap { daytime($0, s) }
        XCTAssertTrue(thisWeek.contains(.proud))
        XCTAssertFalse((7..<21).flatMap { daytime($0, s) }.contains(.proud))
    }

    func testEntriesAreTheChanges() {
        let s = snapshot(workoutDays: [at(0, 0)])
        let start = at(0, 15, 41)
        let entries = day.entries(from: start, hours: 24, s)
        XCTAssertEqual(entries.first?.date, start)
        XCTAssertEqual(entries.first?.look, day.look(at: start, s))
        for (a, b) in zip(entries, entries.dropFirst()) {
            XCTAssertNotEqual(a.look, b.look)
            XCTAssertLessThan(a.date, b.date)
            XCTAssertEqual(calendar.component(.minute, from: b.date) % 15, 0)
            XCTAssertEqual(b.look, day.look(at: b.date, s))
        }
        XCTAssertLessThan(entries.last!.date, start.addingTimeInterval(24 * 3600))
        XCTAssertTrue(entries.contains { $0.date == at(0, 22) && $0.look == .moon })
        XCTAssertTrue(entries.contains { $0.date == at(0, 23) && $0.look == .sleep })
        XCTAssertTrue(entries.contains { $0.date == at(1, 7, 30) && $0.look == .wakeup })
        XCTAssertFalse(entries.dropFirst().contains { $0.look == .sleep && $0.date != at(0, 23) }, "asleep once, all night")
    }

    func testTheSnapshotRoundTrips() throws {
        var s = snapshot(energy: .lively, workoutDays: [at(0, 0)], restDays: [at(3, 0)], proudUntil: at(7, 0))
        s.weekendWakeMinutes = 540
        let data = try JSONEncoder().encode(s)
        XCTAssertEqual(try JSONDecoder().decode(WidgetSnapshot.self, from: data), s)
        var later = s
        later.updated = at(1, 0)
        XCTAssertTrue(later.sameDay(as: s))
        later.energy = .low
        XCTAssertFalse(later.sameDay(as: s))
    }

    func testEveryLookIsSpoken() {
        for look in WidgetLook.allCases { XCTAssertTrue(look.spoken("Toast").hasPrefix("Toast is ")) }
        XCTAssertFalse(WidgetLook.photographed.contains(.tilt))
        XCTAssertEqual(WidgetLook.photographed.count, 15)
    }
}
