import SwiftUI

/// HealthPet 3D: the app (3D方案: slice pets, v3 「干净版」 UI, Mountain Jade). The 2D HealthPet
/// app was retired on 2026-11-08 (tag 2d-final); its health data layer (AppModel, HealthKit /
/// Whoop / demo providers, PetStore) now lives here too, the rules in Packages/PetCore.
@main
struct HealthPet3DApp: App {
    @State private var model: AppModel
    @State private var home: HomeState
    @State private var router = Router()
    @Environment(\.scenePhase) private var scenePhase

    init() {
        let model = AppModel()
        let home = HomeState()
        _model = State(initialValue: model)
        _home = State(initialValue: home)
        // One living pet for the whole app, started now so it is ready when home asks (PRD §9 D1).
        PetStage.shared.warmUp(PetStageConfig(pet: model.mainPet3D.id, rug: true,
                                              energy: (home.energyOverride ?? model.energy).rawValue))
        // the sounds are read now, so the first tap on a bubble already has its pop (PRD v0.3 §8.4)
        Sounds.shared.prepare()
    }

    var body: some Scene {
        WindowGroup {
            RootView()
                .environment(model)
                .environment(home)
                .environment(router)
                .preferredColorScheme(home.appearance.colorScheme)
                .tint(Jade.accent)
                .task {
                    model.dressUp.collectOpenedCoin()
                    await model.refresh()
                    rescheduleNotifications()
                }
                .onChange(of: scenePhase) { _, phase in
                    // Opening the app is the "check on your pet" moment, so refresh every time;
                    // the first time on a day it is also the day's first coin for the capsule
                    // machine (PRD v0.5 §5.4).
                    if phase == .active {
                        model.dressUp.collectOpenedCoin()
                        Task { await model.refresh() }
                    }
                    // back after a few hours the same day: the pet says hello (PRD §5.3)
                    if phase == .background { home.markAway() }
                }
                // the home screen widget: the day's inputs and the main pet's pictures (PRD §10.3)
                .task(id: widgetOrder) { await WidgetFeed.shared.update(widgetOrder) }
                .onChange(of: model.sleepSchedule) { rescheduleNotifications() }
                .onChange(of: model.mainPetID) { rescheduleNotifications() }
                .onChange(of: home.notifyBedtime) { rescheduleNotifications() }
                .onChange(of: home.notifyMorning) { rescheduleNotifications() }
        }
    }

    private var widgetOrder: WidgetFeed.Order {
        model.widgetOrder(energy: home.energyOverride ?? model.energy)
    }

    private func rescheduleNotifications() {
        PetNotifications.reschedule(bedtime: home.notifyBedtime, morning: home.notifyMorning,
                                    schedule: model.sleepSchedule, pet: model.mainPet3D)
    }
}

enum Route: Hashable {
    case today, pets, lockedPets, pet(String), dressUp(String), share, memories, settings
    #if DEBUG
    /// The home screen widget as the app feeds it (screenshots only).
    case widget(everyLook: Bool)
    #endif
}

@MainActor
@Observable
final class Router {
    var path: [Route] = []
}

struct RootView: View {
    @Environment(Router.self) private var router
    @Environment(HomeState.self) private var home

    var body: some View {
        @Bindable var router = router
        NavigationStack(path: $router.path) {
            HomeScreen()
                .navigationDestination(for: Route.self) { route in
                    switch route {
                    case .today: TodayScreen()
                    case .pets: PetsScreen()
                    case .lockedPets: LockedPetsScreen()
                    case .pet(let id): PetDetailScreen(petID: id)
                    case .dressUp(let id): DressUpScreen(petID: id)
                    case .share: ShareScreen()
                    case .memories: MemoriesScreen()
                    case .settings: SettingsScreen()
                    #if DEBUG
                    case .widget(let everyLook): WidgetGalleryScreen(everyLook: everyLook)
                    #endif
                    }
                }
        }
        // The first open: the last 30 days as a highlight, then the bedtime (PRD v0.2).
        .fullScreenCover(isPresented: Binding(get: { !home.onboarded }, set: { home.onboarded = !$0 })) {
            FirstOpenScreen()
        }
        #if DEBUG
        .onAppear { router.path = Self.launchRoute() }
        #endif
    }

    #if DEBUG
    /// For screenshots on the simulator: `-hp3dRoute today|pets|pet:chili|dress:chili|share|memories|settings|widget|widget:looks`.
    private static func launchRoute() -> [Route] {
        guard let raw = UserDefaults.standard.string(forKey: "hp3dRoute") else { return [] }
        switch raw {
        case "today": return [.today]
        case "pets": return [.pets]
        case "locked": return [.pets, .lockedPets]
        case "share": return [.today, .share]
        case "memories": return [.memories]
        case "settings": return [.settings]
        case "widget": return [.widget(everyLook: false)]
        case "widget:looks": return [.widget(everyLook: true)]
        default:
            if raw.hasPrefix("pet:") { return [.pets, .pet(String(raw.dropFirst(4)))] }
            if raw.hasPrefix("dress:") {
                let id = String(raw.dropFirst(6))
                return [.pets, .pet(id), .dressUp(id)]
            }
            return []
        }
    }
    #endif
}
