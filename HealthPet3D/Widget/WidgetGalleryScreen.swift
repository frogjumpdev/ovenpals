#if DEBUG
import SwiftUI
import PetCore

/// For screenshots on the simulator (`-hp3dRoute widget|widget:looks`): the home screen widget as
/// `WidgetFeed` left it, at the design board's times of day (`widget`) or in every look
/// (`widget:looks`), with the very view and pictures the widget uses. Adding a widget to the
/// simulator's home screen can't be scripted.
struct WidgetGalleryScreen: View {
    var everyLook = false

    @State private var state: WidgetSnapshot?
    @Environment(\.colorScheme) private var scheme

    /// The design board's day (v3, 11-15): 07:30 醒来 … 23:30 睡着了.
    private static let times = [(7, 30), (10, 0), (13, 0), (15, 30), (17, 0), (22, 30), (23, 30), (3, 0)]

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                Text(everyLook ? "Every look" : "One day on its own")
                    .font(.title2.weight(.bold))
                Text(caption)
                    .font(.footnote)
                    .foregroundStyle(Jade.ink2)
                let columns = Array(repeating: GridItem(.flexible(), spacing: 14), count: everyLook ? 3 : 2)
                LazyVGrid(columns: columns, spacing: 14) {
                    ForEach(tiles, id: \.label) { tile in
                        VStack(alignment: .leading, spacing: 6) {
                            PetWidgetView(look: tile.look, petName: state?.petName ?? "Toast",
                                          pictures: tile.look == .tilt ? nil : state?.pictures, feet: state?.feet ?? 0.772)
                                .background(PetWidgetCanvas())
                                .clipShape(RoundedRectangle(cornerRadius: everyLook ? 18 : 24, style: .continuous))
                                .aspectRatio(1, contentMode: .fit)
                            Text(tile.label)
                                .font(.caption.weight(.semibold))
                                .foregroundStyle(Jade.ink)
                        }
                    }
                }
            }
            .padding(Metrics.gutter)
        }
        .background(wallpaper.ignoresSafeArea())
        .navigationTitle("Widget")
        .navigationBarTitleDisplayMode(.inline)
        .task {
            // the pictures are being taken: look again until they are all there
            while !Task.isCancelled {
                state = WidgetFiles.readState()
                try? await Task.sleep(for: .seconds(2))
            }
        }
    }

    private var caption: String {
        guard let state else { return "No widget state yet." }
        let energy = state.energy.rawValue
        let pictures = state.pictures == nil ? "pictures not ready" : "\(state.petName)'s pictures"
        return "Bed \(SleepSchedule.clock(state.bedtimeMinutes)) · up \(SleepSchedule.clock(state.wakeMinutes)) · energy \(energy) · \(pictures)"
    }

    private struct Tile {
        let label: String
        let look: WidgetLook
    }

    private var tiles: [Tile] {
        if everyLook {
            return WidgetLook.allCases.map { Tile(label: $0.rawValue, look: $0) }
        }
        guard let state else { return [] }
        let calendar = Calendar.current
        let today = calendar.startOfDay(for: Date())
        let day = WidgetDay(calendar: calendar)
        return Self.times.map { h, m in
            let date = calendar.date(bySettingHour: h, minute: m, second: 0, of: today) ?? today
            let look = day.look(at: date, state)
            return Tile(label: String(format: "%02d:%02d · %@", h, m, look.rawValue), look: look)
        }
    }

    /// A home screen's wallpaper behind the widgets, like the design board's.
    private var wallpaper: LinearGradient {
        scheme == .dark
            ? LinearGradient(colors: [Color(red: 0.13, green: 0.17, blue: 0.12), Color(red: 0.05, green: 0.07, blue: 0.05)],
                             startPoint: .topLeading, endPoint: .bottomTrailing)
            : LinearGradient(colors: [Color(red: 0.86, green: 0.90, blue: 0.82), Color(red: 0.92, green: 0.85, blue: 0.74)],
                             startPoint: .topLeading, endPoint: .bottomTrailing)
    }
}
#endif
