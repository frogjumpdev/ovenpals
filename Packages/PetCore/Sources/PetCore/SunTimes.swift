import Foundation

/// Today's sunrise and sunset where the user is, worked out on the phone (NOAA's solar equations,
/// good to a minute or two), with no network and no location permission: the place is the main city
/// of the phone's time zone (`TimeZoneSpots`). Home's sky follows these (decided 2026-12-17).
public struct SunTimes: Equatable, Sendable {
    /// Minutes after local midnight.
    public var sunrise: Double
    public var sunset: Double

    public init(sunrise: Double, sunset: Double) {
        self.sunrise = sunrise
        self.sunset = sunset
    }

    /// The sun on `date`'s day in `timeZone` (daylight saving included), or nil when the zone is
    /// unknown or the sun doesn't rise or set that day (polar day or night).
    public static func estimate(on date: Date, in timeZone: TimeZone) -> SunTimes? {
        guard let spot = TimeZoneSpots.coordinate(for: timeZone.identifier) else { return nil }
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = timeZone
        let day = calendar.ordinality(of: .day, in: .year, for: date) ?? 1
        let year = calendar.component(.year, from: date)
        let daysInYear = calendar.range(of: .day, in: .year, for: date)?.count ?? (year % 4 == 0 ? 366 : 365)
        let noon = calendar.date(bySettingHour: 12, minute: 0, second: 0, of: date) ?? date
        return at(latitude: spot.latitude, longitude: spot.longitude, dayOfYear: day, daysInYear: daysInYear,
                  utcOffsetMinutes: Double(timeZone.secondsFromGMT(for: noon)) / 60)
    }

    /// NOAA's general solar position equations; the sun is up when its centre is 0.833° below the
    /// horizon (refraction and its radius), as almanacs count it.
    public static func at(latitude: Double, longitude: Double, dayOfYear: Int, daysInYear: Int = 365,
                          utcOffsetMinutes: Double) -> SunTimes? {
        let g = 2 * Double.pi / Double(daysInYear) * Double(dayOfYear - 1)
        let equationOfTime = 229.18 * (0.000075 + 0.001868 * cos(g) - 0.032077 * sin(g)
            - 0.014615 * cos(2 * g) - 0.040849 * sin(2 * g))
        let declination = 0.006918 - 0.399912 * cos(g) + 0.070257 * sin(g) - 0.006758 * cos(2 * g)
            + 0.000907 * sin(2 * g) - 0.002697 * cos(3 * g) + 0.00148 * sin(3 * g)
        let lat = latitude * .pi / 180
        let c = cos(90.833 * .pi / 180) / (cos(lat) * cos(declination)) - tan(lat) * tan(declination)
        guard c >= -1, c <= 1 else { return nil }
        let hourAngle = acos(c) * 180 / .pi
        let solarNoon = 720 - 4 * longitude - equationOfTime + utcOffsetMinutes
        return SunTimes(sunrise: solarNoon - 4 * hourAngle, sunset: solarNoon + 4 * hourAngle)
    }
}
