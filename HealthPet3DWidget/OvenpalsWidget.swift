import SwiftUI
import WidgetKit
import PetCore

/// The home screen widget (PRD §10.3; design v3 「宠物的独处时光」, decided 2026-11-15): the main pet
/// on its own, living its day. The app leaves its state and pictures in the App Group
/// (`WidgetFeed`); the widget lays the day out ahead (`WidgetDay`) and changes on its own, without
/// opening the app. A tap anywhere opens the app.
@main
struct OvenpalsWidgets: WidgetBundle {
    var body: some Widget {
        PetWidget()
    }
}

struct PetWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: WidgetFiles.kind, provider: PetTimeline()) { entry in
            PetWidgetView(look: entry.look, petName: entry.petName, pictures: entry.pictures, feet: entry.feet)
                .containerBackground(for: .widget) { PetWidgetCanvas() }
        }
        .configurationDisplayName("Ovenpals")
        .description("Your pet, on its own.")
        .supportedFamilies([.systemSmall])
        .contentMarginsDisabled()
    }
}

struct PetEntry: TimelineEntry {
    let date: Date
    let look: WidgetLook
    let petName: String
    let pictures: String?
    var feet = 0.772

    /// Before the app has been opened: Toast tilts its head at you (歪头好奇).
    static func curious(at date: Date = Date()) -> PetEntry {
        PetEntry(date: date, look: .tilt, petName: "Toast", pictures: nil)
    }
}

struct PetTimeline: TimelineProvider {
    func placeholder(in context: Context) -> PetEntry { .curious() }

    func getSnapshot(in context: Context, completion: @escaping (PetEntry) -> Void) {
        let now = Date()
        guard let state = WidgetFiles.readState() else { completion(.curious(at: now)); return }
        completion(entry(now, WidgetDay().look(at: now, state), state))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<PetEntry>) -> Void) {
        let now = Date()
        // nothing from the app yet: it reloads the widget once it has written its state
        guard let state = WidgetFiles.readState() else {
            completion(Timeline(entries: [.curious(at: now)], policy: .never))
            return
        }
        let entries = WidgetDay().entries(from: now, hours: 24, state).map { entry($0.date, $0.look, state) }
        // the next day is laid out a little before this one runs out
        completion(Timeline(entries: entries, policy: .after(now.addingTimeInterval(23 * 3600))))
    }

    private func entry(_ date: Date, _ look: WidgetLook, _ state: WidgetSnapshot) -> PetEntry {
        PetEntry(date: date, look: look, petName: state.petName, pictures: state.pictures, feet: state.feet)
    }
}
