import XCTest
@testable import PetCore

final class SunTimesTests: XCTestCase {
    private func date(_ y: Int, _ m: Int, _ d: Int, _ tz: TimeZone) -> Date {
        var c = Calendar(identifier: .gregorian)
        c.timeZone = tz
        return c.date(from: DateComponents(year: y, month: m, day: d, hour: 15))!
    }

    private func hm(_ minutes: Double) -> String {
        String(format: "%02d:%02d", Int(minutes) / 60, Int(minutes) % 60)
    }

    /// Against published almanac times for the zone's own city (timeanddate.com), within 3 minutes.
    func testKnownCities() throws {
        let cases: [(String, Int, Int, Double, Double)] = [
            ("Asia/Taipei", 12, 17, 6 * 60 + 32, 17 * 60 + 7),
            ("Europe/London", 12, 17, 8 * 60 + 2, 15 * 60 + 52),
            ("America/New_York", 12, 17, 7 * 60 + 15, 16 * 60 + 31),
            ("America/New_York", 6, 21, 5 * 60 + 25, 20 * 60 + 31),   // daylight saving
            ("Australia/Sydney", 12, 17, 5 * 60 + 39, 20 * 60 + 2),
        ]
        for (id, m, d, rise, set) in cases {
            let tz = try XCTUnwrap(TimeZone(identifier: id))
            let sun = try XCTUnwrap(SunTimes.estimate(on: date(2026, m, d, tz), in: tz), id)
            XCTAssertEqual(sun.sunrise, rise, accuracy: 3, "\(id) \(m)-\(d) sunrise \(hm(sun.sunrise))")
            XCTAssertEqual(sun.sunset, set, accuracy: 3, "\(id) \(m)-\(d) sunset \(hm(sun.sunset))")
        }
    }

    func testOldNamesAndUnknownZones() {
        XCTAssertNotNil(TimeZoneSpots.coordinate(for: "Asia/Calcutta"))
        XCTAssertNotNil(TimeZoneSpots.coordinate(for: "Asia/Kolkata"))
        XCTAssertNil(TimeZoneSpots.coordinate(for: "UTC"))
        XCTAssertNil(SunTimes.estimate(on: Date(), in: TimeZone(identifier: "UTC")!))
    }

    /// Polar night and polar day: no sunrise or sunset, the sky falls back to the user's targets.
    func testPolar() {
        XCTAssertNil(SunTimes.at(latitude: 78.2, longitude: 15.6, dayOfYear: 351, utcOffsetMinutes: 60))
        XCTAssertNil(SunTimes.at(latitude: 78.2, longitude: 15.6, dayOfYear: 172, utcOffsetMinutes: 120))
    }
}
