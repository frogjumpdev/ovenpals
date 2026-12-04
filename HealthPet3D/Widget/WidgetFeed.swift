import SwiftUI
import UIKit
import WidgetKit
import PetCore

/// Keeps the home screen widget fed (PRD §10.3; design v3 「宠物的独处时光」, decided 2026-11-15).
/// The widget can't run the 3D pet or read health data, so the app leaves it two things in the
/// App Group: the day's inputs (`WidgetSnapshot`: the sleep targets, the energy, a workout today,
/// days off, a disciplined week) and pictures of the main pet in its outfit, one per look, by day
/// and at night, photographed from pet.html (`PetSnapper`). A new pet or outfit is photographed
/// first and then swapped in whole; until then the widget keeps the last set.
///
/// The widget only changes on its own from what the app last wrote: a workout or a red day found
/// while the app is closed shows up the next time it opens (HealthKit background delivery, so it
/// can without opening, comes with TestFlight: it needs a real device).
@MainActor
final class WidgetFeed {
    static let shared = WidgetFeed()

    /// What the widget should show; `HealthPet3DApp` hands a new one over whenever it changes.
    struct Order: Equatable {
        var snapshot: WidgetSnapshot
        var pet: String
        var outfit: [String]
    }

    /// Bumped when pet.html draws the pets or their effects differently, so the pictures are taken again.
    static let picturesVersion = 1
    /// The pictures' side in pixels: the pet is about 87 pt wide on a 170 pt widget, its picture
    /// about 184 pt.
    static let pictureSide: CGFloat = 560

    private init() {}

    static func pictureSet(pet: String, outfit: [String]) -> String {
        "v\(picturesVersion)-\(pet)-\(outfit.sorted().joined(separator: "+"))"
    }

    /// Writes the state, photographs a new pet or outfit and swaps it in, then reloads the widget.
    /// Cancelled when a newer order comes in.
    func update(_ order: Order) async {
        guard let folder = WidgetFiles.folder else { return } // a build without the App Group
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let wanted = order.snapshot.pictures ?? Self.pictureSet(pet: order.pet, outfit: order.outfit)
        let previous = WidgetFiles.readState()

        if Self.hasAll(wanted, in: folder) {
            write(order.snapshot, pictures: wanted, over: previous)
            removeOthers(than: wanted, in: folder)
            return
        }
        // the old set stays up meanwhile (or Toast's curious look, the very first time)
        write(order.snapshot, pictures: previous?.pictures, over: previous)
        // not in the middle of the app opening: the living pet comes first
        try? await Task.sleep(for: .seconds(3))
        for dark in [false, true] {
            for look in WidgetLook.photographed {
                guard !Task.isCancelled, let pose = PetSnapper.Pose(rawValue: look.rawValue) else { return }
                let name = WidgetFiles.pictureName(wanted, look, dark: dark)
                let url = folder.appendingPathComponent(name)
                if FileManager.default.fileExists(atPath: url.path) { continue }
                let key = PetSnapper.Key(pet: order.pet, decor: order.outfit, pose: pose, dark: dark, widget: true)
                guard let image = await PetSnapper.shared.picture(for: key) else {
                    PetStage.shared.log("widget: no picture of \(name); the widget keeps what it had")
                    return
                }
                guard let data = Self.downsized(image).pngData() else { return }
                try? data.write(to: url, options: .atomic)
            }
        }
        guard !Task.isCancelled, Self.hasAll(wanted, in: folder) else { return }
        write(order.snapshot, pictures: wanted, over: WidgetFiles.readState())
        removeOthers(than: wanted, in: folder)
    }

    // MARK: - Files

    /// Writes the state and reloads the widget, unless it would show the very same day.
    private func write(_ snapshot: WidgetSnapshot, pictures: String?, over previous: WidgetSnapshot?) {
        var state = snapshot
        state.pictures = pictures
        state.updated = Date()
        if let previous, previous.sameDay(as: state) { return }
        guard let url = WidgetFiles.stateURL, let data = try? JSONEncoder().encode(state) else { return }
        try? data.write(to: url, options: .atomic)
        WidgetCenter.shared.reloadTimelines(ofKind: WidgetFiles.kind)
    }

    private static func hasAll(_ set: String, in folder: URL) -> Bool {
        [false, true].allSatisfy { dark in
            WidgetLook.photographed.allSatisfy {
                FileManager.default.fileExists(atPath: folder.appendingPathComponent(WidgetFiles.pictureName(set, $0, dark: dark)).path)
            }
        }
    }

    /// Only the set the widget shows stays (a pet or an outfit from before goes).
    private func removeOthers(than set: String, in folder: URL) {
        guard let names = try? FileManager.default.contentsOfDirectory(atPath: folder.path) else { return }
        for name in names where name.hasSuffix(".png") && !name.hasPrefix(set + "-") {
            try? FileManager.default.removeItem(at: folder.appendingPathComponent(name))
        }
    }

    private static func downsized(_ image: UIImage) -> UIImage {
        let format = UIGraphicsImageRendererFormat()
        format.scale = 1
        format.opaque = false
        let size = CGSize(width: pictureSide, height: pictureSide)
        return UIGraphicsImageRenderer(size: size, format: format).image { _ in
            image.draw(in: CGRect(origin: .zero, size: size))
        }
    }
}

extension AppModel {
    /// What the widget needs from the app now (`WidgetFeed`); `energy` is the one the pet shows
    /// (the test switch in Settings can override it).
    func widgetOrder(energy: PetEnergy) -> WidgetFeed.Order {
        let pet = mainPet3D
        let outfit = dressUp.outfit(for: pet.id)
        let calendar = Calendar.current
        let today = calendar.startOfDay(for: Date())
        let schedule = sleepSchedule
        // days off: this week's leave nights (by their morning) from yesterday on, and today if
        // it is a Whoop red day taken easy
        var rest = leaveDays.filter { $0 >= calendar.date(byAdding: .day, value: -1, to: today) ?? today }
        if restingOnRedDay { rest.insert(today) }
        let proudUntil = (week?.isDisciplined ?? false) ? week.flatMap { calendar.date(byAdding: .day, value: 7, to: $0.weekStart) } : nil
        // where the feet are in the picture: the pet's box sits at PetSnapper.box in it
        let bottom = PetStage.shared.anchors(for: pet.id)?.bottom ?? PetAnchors.standard.bottom
        let feet = PetSnapper.box.y + PetSnapper.box.size * bottom / 100
        let snapshot = WidgetSnapshot(
            petName: pet.name, pictures: WidgetFeed.pictureSet(pet: pet.id, outfit: outfit), feet: feet,
            bedtimeMinutes: schedule.bedtimeMinutes, wakeMinutes: schedule.wakeMinutes,
            weekendBedtimeMinutes: schedule.weekendBedtimeMinutes, weekendWakeMinutes: schedule.weekendWakeMinutes,
            energy: energy, workoutDays: workoutBookedToday ? [today] : [], restDays: rest.sorted(),
            proudUntil: proudUntil, updated: .distantPast)
        return WidgetFeed.Order(snapshot: snapshot, pet: pet.id, outfit: outfit)
    }
}
