import SwiftUI
import PetCore

/// Dress up (PRD v0.5 §5.4; wardrobe design v1 of 2026-11-12, capsule machine design v6 of
/// 2026-11-27): the pet on its stage in what it wears now, five place tabs with how many of each
/// are collected, the wardrobe (None first, then the fixed order; items not collected yet are
/// grey silhouettes), and at the bottom the capsule machine's pill: three coin places, dark and
/// 「Ready to spin」 once there are three. A tap puts an item on (the one in the same place comes
/// off) and the pet shows it off (照一照); a second tap or None takes it off. The wardrobe is
/// shared, each pet keeps its own outfit.
///
/// Coins are never shown anywhere else: those that came in since the last visit fly from above
/// the pet into the pill, each with where it came from. A disciplined week's wish coin arrives
/// with Pick an item / Later, and a grey item then becomes the user's straight away (a wish
/// capsule to twist open on the stage). The first visit gives three coins and lights up the pill
/// for the party hat's turn; two more come after it. The machine itself is `MachineScreen`.
struct DressUpScreen: View {
    let petID: String
    @Environment(AppModel.self) private var model
    @Environment(HomeState.self) private var home
    @Environment(\.colorScheme) private var scheme
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    @State private var slot: DecorSlot = .head
    @State private var note: Note?
    /// Bumped to make a tile bounce (the item a wish coin just brought).
    @State private var bounce: [String: Int] = [:]
    /// Places on the page (the stage, the pill's coins, the wish pill, the tiles), in its space.
    @State private var spots: [String: CGRect] = [:]
    @State private var machineOpen = false
    /// The tab of the last thing the machine brought, to show on the way back.
    @State private var machineSlot: DecorSlot?
    /// While coins fly in, the pill counts them as they land (nil: the wardrobe's own count).
    @State private var pillCoins: Int?
    /// While a wish coin arrives, the header still shows the count before it.
    @State private var pillWish: Int?
    /// Bumps per coin place of the pill (0…2, 3 = the total).
    @State private var bumps: [Int: Int] = [:]
    @State private var readyPulse = 0
    @State private var flights: [CoinFlight] = []
    @State private var toast: String?
    @State private var toastRun = 0
    /// 「Use a wish coin?」 for this grey item.
    @State private var askWish: Decor?
    @State private var wishArrival: WishArrival?
    @State private var opening: WishOpening?
    @State private var twistDrag: TwistDrag?
    /// A wish coin's item, owned already but still grey until its capsule is open.
    @State private var revealing: String?
    /// The pet steps aside while a wish capsule is open on the stage.
    @State private var petShift: CGFloat = 0
    /// The first visit: the pill is lit, the rest of the page waits.
    @State private var tour = false
    /// Coins are flying or a capsule is open: the pill waits.
    @State private var busy = false
    @State private var lockedPulse = 0
    @State private var scrollTop = 0
    @State private var arrived = false

    private enum Note: Hashable { case dress, locked(String) }
    private static let space = "dress"

    private var wardrobe: DressUpStore { model.dressUp }
    /// Larger text (PRD v0.3 §8.2): three columns, a lower stage, the page scrolls.
    private var large: Bool { typeSize > .large }
    private var shownCoins: Int { pillCoins ?? wardrobe.coins }

    var body: some View {
        let pet = Pet3D.with(id: petID) ?? .toast
        ScrollViewReader { proxy in
            ScrollView {
                VStack(spacing: 12) {
                    header
                    stage(pet)
                        .background(mark("stage"))
                    tabs(pet)
                        .padding(.top, 2)
                    grid(pet)
                        .padding(.top, 2)
                }
                .padding(.horizontal, Metrics.gutter)
                .padding(.top, 8)
                .padding(.bottom, 10)
                // the very top, padding included (the header's own top is 8 pt lower)
                .id("top")
            }
            .scrollBounceBehavior(.basedOnSize)
            .scrollIndicators(.hidden)
            .scrollDisabled(opening != nil)
            .onChange(of: scrollTop) { withAnimation(.easeOut(duration: 0.25)) { proxy.scrollTo("top", anchor: .top) } }
        }
        .safeAreaInset(edge: .bottom, spacing: 0) {
            machinePill
                .padding(.horizontal, Metrics.gutter)
                .padding(.top, 8)
                .padding(.bottom, 6)
                .background(Jade.canvas)
        }
        .background(Jade.canvas.ignoresSafeArea())
        .toolbar(.hidden, for: .navigationBar)
        .overlay { flightLayer }
        .overlay { wishCapsuleLayer(pet) }
        .overlay { toastLayer }
        .overlay { tourLayer(pet) }
        .overlay { wishArrivalLayer(pet) }
        .overlay {
            if askWish != nil {
                Jade.scrim
                    .ignoresSafeArea()
                    .onTapGesture { withAnimation(.easeOut(duration: 0.2)) { askWish = nil } }
                    .transition(.opacity)
            }
        }
        .overlay(alignment: .bottom) { askWishSheet(pet) }
        .coordinateSpace(name: Self.space)
        .onPreferenceChange(DressSpot.self) { spots = $0 }
        .fullScreenCover(isPresented: $machineOpen, onDismiss: { backFromMachine(pet) }) {
            MachineScreen(petID: pet.id) { last in
                machineSlot = last
                machineOpen = false
            }
            .environment(model)
        }
        // the machine taps for its own changes
        .sensoryFeedback(.selection, trigger: wardrobe.outfit(for: pet.id)) { _, _ in FeelSettings.haptics && !machineOpen }
        .onAppear { arrive(pet) }
        // leaving: the new look's pictures for the Pets tile and share cards are taken now
        .onDisappear {
            let outfit = wardrobe.outfit(for: pet.id)
            guard !outfit.isEmpty else { return }
            Task {
                await PetSnapper.shared.prepare([.neutral, .happy, .proud].map {
                    PetSnapper.Key(pet: pet.id, decor: outfit, pose: $0)
                })
            }
        }
        #if DEBUG
        .task { await debugLaunch(pet) }
        #endif
    }

    // MARK: - Header

    private var header: some View {
        PageHeader(title: "") {
            HStack(spacing: 10) {
                wishPill
                Button { note = .dress } label: { RoundIcon(systemName: "info") }
                    .buttonStyle(.plain)
                    .accessibilityLabel("How Dress up works")
                    .infoNote(isPresented: shown(.dress)) { DressNote() }
            }
        }
    }

    /// The wish coins kept (a disciplined week brings one).
    private var wishPill: some View {
        let count = pillWish ?? wardrobe.wishCoins
        return Button {
            showToast(count > 0 ? "Tap any grey item to use your wish coin" : "A disciplined week brings a wish coin")
        } label: {
            HStack(spacing: 8) {
                WishCoin(size: 28)
                Text("\(count)")
                    .scaledFont(17, .heavy)
                    .foregroundStyle(Jade.ink)
                    .monospacedDigit()
                    .contentTransition(.numericText())
            }
            .padding(.leading, 6)
            .padding(.trailing, 14)
            .frame(height: 40)
            .background(Capsule().fill(Jade.card))
            .softShadow(0.6)
            .pulse(bumps[4] ?? 0, amount: 1.15)
        }
        .buttonStyle(.plain)
        .background(mark("wish"))
        .accessibilityLabel("\(count) wish coin\(count == 1 ? "" : "s")")
    }

    // MARK: - Stage

    private func stage(_ pet: Pet3D) -> some View {
        let isMain = model.mainPet3D.id == pet.id
        let dark = scheme == .dark
        return GeometryReader { geo in
            let w = geo.size.width, h = geo.size.height
            let side = min(w * 0.62, h * 0.74)
            if w > 1, h > 1 {
                // 10 pt lower than centred, so a hat has room
                LivePet(config: PetStageConfig(
                    pet: pet.id, rug: false, dark: dark, canvas: Jade.cardHex(dark: dark),
                    energy: isMain ? (home.energyOverride ?? model.energy).rawValue : "normal",
                    decor: wardrobe.outfit(for: pet.id),
                    box: .init(x: Double((w - side) / 2 / w), y: Double(((h - side) / 2 + 10) / h), size: Double(side / w))))
                .offset(x: petShift)
            }
        }
        .frame(height: large ? 200 : 256)
        .background(Jade.card)
        .clipShape(RoundedRectangle(cornerRadius: Metrics.card, style: .continuous))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(wardrobe.wearingLabel(pet))
        .accessibilityAddTraits(.isImage)
    }

    // MARK: - Place tabs

    private func tabs(_ pet: Pet3D) -> some View {
        HStack(spacing: 0) {
            ForEach(DecorSlot.allCases) { s in
                let on = s == slot
                let worn = wardrobe.worn(s, on: pet.id).flatMap(Decor.with(id:))
                let count = wardrobe.count(s)
                // a wished item counts once its capsule is open and it is on
                let have = count.have - (revealing.flatMap(Decor.with(id:))?.slot == s ? 1 : 0), all = count.all
                Button { slot = s; note = nil } label: {
                    VStack(spacing: 2) {
                        Group {
                            if let worn {
                                Image(worn.icon).resizable().interpolation(.high).scaledToFit()
                            } else {
                                Circle()
                                    .strokeBorder(Jade.ink3, style: StrokeStyle(lineWidth: 1.2, dash: [2.5, 2.5]))
                                    .padding(4)
                            }
                        }
                        .frame(width: 26, height: 26)
                        Text(s.title)
                            .scaledFont(12, .bold)
                            .foregroundStyle(on ? Jade.ink : Jade.ink2)
                            .lineLimit(1)
                            .minimumScaleFactor(0.7)
                        Text(have == all ? "✓ \(all)" : "\(have)/\(all)")
                            .scaledFont(11, .heavy)
                            .monospacedDigit()
                            .foregroundStyle(have == all ? Jade.accent : Jade.ink2)
                            .lineLimit(1)
                    }
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
                    .padding(.vertical, 4)
                    .background(
                        RoundedRectangle(cornerRadius: 18, style: .continuous)
                            .fill(Jade.card.opacity(on ? 1 : 0))
                            .shadow(color: .black.opacity(on ? 0.06 : 0), radius: 4, y: 1)
                    )
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel("\(s.title), \(have) of \(all)\(worn.map { ", wearing \($0.name)" } ?? "")")
                .accessibilityAddTraits(on ? .isSelected : [])
            }
        }
        .padding(4)
        .frame(minHeight: 70)
        .fixedSize(horizontal: false, vertical: true)
        .background(RoundedRectangle(cornerRadius: 22, style: .continuous).fill(Jade.fill))
        .animation(.easeOut(duration: 0.15), value: slot)
    }

    // MARK: - Wardrobe

    private func grid(_ pet: Pet3D) -> some View {
        let columns = Array(repeating: GridItem(.flexible(), spacing: 8), count: large ? 3 : 4)
        let worn = wardrobe.worn(slot, on: pet.id)
        return LazyVGrid(columns: columns, spacing: 8) {
            noneTile(pet, worn: worn.flatMap(Decor.with(id:)))
            ForEach(Decor.of(slot)) { decor in
                if wardrobe.owns(decor.id), revealing != decor.id {
                    ownedTile(decor, pet: pet, worn: worn == decor.id)
                } else {
                    lockedTile(decor, pet: pet)
                }
            }
        }
    }

    private func noneTile(_ pet: Pet3D, worn: Decor?) -> some View {
        Button {
            note = nil
            if worn != nil {
                model.dressUp.takeOff(slot, from: pet.id)
                Cues.wearOff.play()
            }
        } label: {
            tileFace(selected: worn == nil) {
                Image(systemName: "nosign")
                    .font(.system(size: 19, weight: .semibold))
                    .foregroundStyle(Jade.ink2)
                    .frame(width: 42, height: 42)
                    .background(Circle().strokeBorder(Jade.ink3, style: StrokeStyle(lineWidth: 1.5, dash: [3, 3])))
                    .frame(width: 46, height: 46)
            } name: {
                Text("None").foregroundStyle(Jade.ink)
            }
        }
        .buttonStyle(TilePress())
        .accessibilityLabel(worn.map { "Take off \($0.name)" } ?? "Nothing on \(slot.title.lowercased())")
        .accessibilityAddTraits(worn == nil ? .isSelected : [])
    }

    private func ownedTile(_ decor: Decor, pet: Pet3D, worn: Bool) -> some View {
        let new = wardrobe.isNew(decor.id) && !worn
        return Button {
            note = nil
            if worn {
                model.dressUp.takeOff(decor.slot, from: pet.id)
                Cues.wearOff.play()
            } else {
                model.dressUp.wear(decor.id, on: pet.id)
                Cues.wearOn(decor.slot.rawValue).play()
                PetStage.shared.react("mirror")
            }
        } label: {
            tileFace(selected: worn) {
                Image(decor.icon)
                    .resizable()
                    .interpolation(.high)
                    .scaledToFit()
                    .frame(width: 46, height: 46)
                    .background(Circle().fill(Wardrobe.well))
            } name: {
                Text(decor.name).foregroundStyle(Jade.ink)
            }
            .overlay(alignment: .topTrailing) {
                if worn { CheckBadge(size: 18).padding(5).accessibilityHidden(true) }
            }
            .overlay(alignment: .topLeading) {
                if new { Circle().fill(Jade.sleep).frame(width: 8, height: 8).padding(9) }
            }
        }
        .buttonStyle(TilePress())
        .pulse(bounce[decor.id] ?? 0, amount: 1.08)
        .accessibilityLabel(decor.name + (worn ? ", worn" : "") + (new ? ", new" : ""))
        .accessibilityAddTraits(worn ? .isSelected : [])
    }

    /// Not collected yet: its grey silhouette. With a wish coin kept, an outline says it can be
    /// picked, and a tap asks 「Use a wish coin?」.
    private func lockedTile(_ decor: Decor, pet: Pet3D) -> some View {
        let wishable = wardrobe.wishCoins > 0 && pillWish == nil && revealing == nil
        return Button {
            guard !busy, opening == nil else { return }
            if wishable {
                note = nil
                withAnimation(.spring(duration: 0.32, bounce: 0.1)) { askWish = decor }
            } else {
                note = .locked(decor.id)
            }
        } label: {
            tileFace(selected: false, dim: true) {
                Image(decor.icon)
                    .renderingMode(.template)
                    .resizable()
                    .interpolation(.high)
                    .scaledToFit()
                    .foregroundStyle(Wardrobe.silhouette)
                    .frame(width: 46, height: 46)
            } name: {
                Text(" ")
            }
            .overlay {
                if wishable {
                    RoundedRectangle(cornerRadius: 20, style: .continuous)
                        .strokeBorder(Jade.accent.opacity(0.45), lineWidth: 1.5)
                }
            }
        }
        .buttonStyle(TilePress())
        .pulse(wishable ? lockedPulse : 0, amount: 1.06)
        .background(mark("tile.\(decor.id)"))
        .infoNote(isPresented: shown(.locked(decor.id))) { LockedNote() }
        .accessibilityLabel(wishable ? "Not collected yet. Use a wish coin for it" : "Not collected yet")
    }

    /// A wardrobe tile: 86 pt tall (taller with larger text), 20 pt corners, the picture over its
    /// name; the one worn gets a 2.5 pt jade edge.
    private func tileFace<Picture: View, Name: View>(selected: Bool, dim: Bool = false,
                                                     @ViewBuilder picture: () -> Picture,
                                                     @ViewBuilder name: () -> Name) -> some View {
        VStack(spacing: 4) {
            picture()
            name()
                .scaledFont(11.5, .semibold)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
        }
        .padding(.horizontal, 4)
        .padding(.vertical, 8)
        .frame(maxWidth: .infinity, minHeight: 86)
        .background(RoundedRectangle(cornerRadius: 20, style: .continuous).fill(Jade.card.opacity(dim ? 0.5 : 1)))
        .overlay {
            if selected {
                RoundedRectangle(cornerRadius: 20, style: .continuous).strokeBorder(Jade.accent, lineWidth: 2.5)
            }
        }
        .contentShape(RoundedRectangle(cornerRadius: 20, style: .continuous))
    }

    // MARK: - The capsule machine's pill

    /// Light with three coin places (a coin in each that came); dark 「Ready to spin」 with a coin
    /// and the total from three on. With everything collected it stays light and only counts.
    private var machinePill: some View {
        let coins = shownCoins
        let left = wardrobe.itemsLeft
        let ready = left > 0 && (coins >= DressUp.spinCost || (pillCoins == nil && wardrobe.offer != nil))
        let label = !ready ? "Capsule machine" : "Ready to spin"
        return Button { openMachine() } label: {
            HStack(spacing: 14) {
                MachineIcon()
                    .pulse(readyPulse, amount: 1.12)
                Text(label)
                    .scaledFont(17, .heavy)
                    .foregroundStyle(ready ? Jade.onPrimary : Jade.ink)
                    .lineLimit(1)
                    .minimumScaleFactor(0.8)
                Spacer(minLength: 8)
                HStack(spacing: 6) {
                    if coins < DressUp.spinCost && left > 0 {
                        ForEach(0..<DressUp.spinCost, id: \.self) { i in
                            CoinDot(full: i < coins)
                                .pulse(bumps[i] ?? 0, amount: 1.35)
                                .background(mark("coin\(i)"))
                        }
                    } else {
                        CoinDot(full: true, onLime: ready && scheme == .dark)
                            .pulse(bumps[3] ?? 0, amount: 1.35)
                            .background(mark("coinT"))
                        Text("\(coins)")
                            .scaledFont(17, .black)
                            .monospacedDigit()
                            .foregroundStyle(ready ? Jade.onPrimary : Jade.ink)
                            .contentTransition(.numericText())
                            .pulse(bumps[3] ?? 0, amount: 1.2)
                    }
                }
            }
            .padding(.leading, 20)
            .padding(.trailing, 22)
            .frame(maxWidth: .infinity, minHeight: 64)
            .background(Capsule().fill(ready ? Jade.primary : Jade.card))
            .shadow(color: Jade.shadow.opacity(scheme == .dark ? 0.35 : 0.13), radius: 7, y: 4)
            .pulse(readyPulse, amount: 1.05)
            .contentShape(Capsule())
        }
        .buttonStyle(TilePress())
        .animation(.easeOut(duration: 0.2), value: ready)
        .background(mark("pill"))
        .accessibilityLabel(left == 0 ? "Capsule machine, everything collected, \(coins) coins"
                            : ready ? "Spin the capsule machine, \(coins) coins"
                            : "Capsule machine, \(min(coins, DressUp.spinCost)) of \(DressUp.spinCost) coins")
    }

    private func openMachine() {
        guard !busy, opening == nil, askWish == nil, wishArrival == nil else { return }
        note = nil
        tour = false
        Cues.pick.play()
        machineOpen = true
    }

    /// Back from the machine: on the tab of the last thing it brought, and anything that came in
    /// meanwhile (after the party hat's turn, two more coins) flies in.
    private func backFromMachine(_ pet: Pet3D) {
        if let machineSlot { slot = machineSlot }
        machineSlot = nil
        arrived = false
        arrive(pet)
    }

    // MARK: - Coins coming in

    /// Dress up opened (or the machine closed): what came in since the last visit flies in, then
    /// a waiting wish coin; on the first visit, three coins and the lit pill.
    private func arrive(_ pet: Pet3D) {
        guard !arrived else { return }
        arrived = true
        let first = wardrobe.welcomePending
        let came = model.dressUp.visit()
        guard first || !came.isEmpty else { return }
        // the pill and the header count from what was there before; the rest lands
        if !came.coins.isEmpty { pillCoins = max(0, wardrobe.coins - came.coins.count) }
        if came.wishCoins > 0 { pillWish = max(0, wardrobe.wishCoins - came.wishCoins) }
        busy = true
        Task { @MainActor in
            try? await Task.sleep(for: .seconds(0.4))
            if first {
                await coinsArrive(came.coins, quiet: true)
                busy = false
                pillWish = nil
                withAnimation(.easeOut(duration: 0.26)) { tour = true }
                return
            }
            if !came.coins.isEmpty {
                let gifts = came.coins.allSatisfy { $0.source == .gift }
                await coinsArrive(came.coins, quiet: gifts)
                if gifts {
                    PetStage.shared.react("hop")
                    showToast(came.coins.count == 2 ? "Two more coins to start you off" : "More coins to start you off", seconds: 2.6)
                }
            }
            busy = false
            if came.wishCoins > 0 {
                // the coins' toast is read first, then the wish coin takes the page
                if toast != nil { try? await Task.sleep(for: .seconds(1.3)) }
                await wishArrives(pet)
            } else {
                pillWish = nil
            }
        }
    }

    /// Each coin pops up over the pet with its source, then flies into the pill; more than three:
    /// the first three quicker, the rest as one stack, 「+11 more」.
    private func coinsArrive(_ list: [CoinArrival], quiet: Bool) async {
        guard !list.isEmpty else { pillCoins = nil; return }
        guard let stage = spots["stage"] else { pillCoins = nil; return }
        let head = CGPoint(x: stage.midX, y: stage.minY + 52)
        let many = list.count > 3
        let solo = Array(list.prefix(3))
        let rest = list.count - solo.count
        let (show, fly, gap) = many ? (0.22, 0.40, 0.06) : (0.38, 0.52, 0.16)
        let quick = reduceMotion
        for arrival in solo {
            let landed = pillCoins ?? 0
            let place = Self.source[arrival.source] ?? ("circle", arrival.source.label)
            await flyCoin(CoinFlight(tag: place.1, icon: place.0, from: head, to: coinTarget(landed)),
                          show: quick ? 0.2 : show, fly: quick ? 0 : fly)
            pillCoins = landed + 1
            bumps[min(landed, 3), default: 0] += 1
            if landed + 1 == DressUp.spinCost, wardrobe.itemsLeft > 0 {
                try? await Task.sleep(for: .seconds(0.12))
                Cues.bubbleUp.play()
                PetStage.shared.react("hello")
                readyPulse += 1
            }
            try? await Task.sleep(for: .seconds(quick ? 0.08 : gap))
        }
        if rest > 0 {
            let base = pillCoins ?? 0
            await flyCoin(CoinFlight(tag: "+\(rest) more", icon: nil, stack: true, from: head, to: coinTarget(base)),
                          show: quick ? 0.2 : 0.32, fly: quick ? 0 : 0.44)
            // the total counts up as the stack lands
            let steps = quick ? 1 : 12
            for step in 1...steps {
                withAnimation(.easeOut(duration: 0.04)) { pillCoins = base + rest * step / steps }
                if steps > 1 { try? await Task.sleep(for: .seconds(0.52 / Double(steps))) }
            }
            bumps[3, default: 0] += 1
            Cues.coinIn.play()
        }
        pillCoins = nil
        guard !quiet else { return }
        let n = list.count
        if many {
            showToast("\(n) new coins since your last visit")
        } else {
            var seen: [String] = []
            for arrival in list {
                let name = (Self.source[arrival.source]?.1 ?? arrival.source.label).lowercased()
                if !seen.contains(name) { seen.append(name) }
            }
            showToast("\(n) new coin\(n == 1 ? "" : "s") · " + seen.joined(separator: ", "))
        }
    }

    /// One coin (or the stack): pops up with its tag, waits `show`, flies `fly` into the pill.
    private func flyCoin(_ flight: CoinFlight, show: Double, fly: Double) async {
        flights.append(flight)
        Cues.coinIn.play()
        withAnimation(reduceMotion ? .easeOut(duration: 0.15) : .spring(duration: 0.28, bounce: 0.5)) {
            update(flight.id) { $0.shown = true }
        }
        try? await Task.sleep(for: .seconds(show))
        // the pill may have changed since (Ready to spin): aim again
        let target = coinTarget(pillCoins ?? 0)
        update(flight.id) { $0.to = target }
        withAnimation(.easeOut(duration: 0.26)) { update(flight.id) { $0.tagGone = true } }
        if fly > 0 {
            withAnimation(.timingCurve(0.65, 0, 0.35, 1, duration: fly)) { update(flight.id) { $0.t = 1 } }
            try? await Task.sleep(for: .seconds(fly))
        }
        flights.removeAll { $0.id == flight.id }
    }

    private func update(_ id: UUID, _ body: (inout CoinFlight) -> Void) {
        guard let i = flights.firstIndex(where: { $0.id == id }) else { return }
        body(&flights[i])
    }

    /// Where the next coin lands: its empty place, or the coin by the total.
    private func coinTarget(_ landed: Int) -> CGPoint {
        let spot = landed < DressUp.spinCost ? spots["coin\(landed)"] ?? spots["coinT"] : spots["coinT"] ?? spots["coin2"]
        guard let spot else { return spots["pill"].map { CGPoint(x: $0.maxX - 40, y: $0.midY) } ?? .zero }
        return CGPoint(x: spot.midX, y: spot.midY)
    }

    /// What a coin's tag says, with its symbol (the prototype's words for the welcome's).
    private static let source: [CoinSource: (String, String)] = [
        .opened: ("sun.max.fill", CoinSource.opened.label),
        .workout: ("figure.run", CoinSource.workout.label),
        .rest: ("leaf.fill", CoinSource.rest.label),
        .night: ("moon.fill", CoinSource.night.label),
        .gift: ("star.fill", "To start you off"),
    ]

    @ViewBuilder
    private var flightLayer: some View {
        ZStack {
            ForEach(flights) { flight in
                if let tag = flight.tag {
                    HStack(spacing: 6) {
                        if let icon = flight.icon {
                            Image(systemName: icon)
                                .font(.system(size: 13, weight: .bold))
                                .foregroundStyle(Jade.accent)
                        }
                        Text(tag)
                            .scaledFont(14, .heavy)
                            .foregroundStyle(Jade.ink)
                            .lineLimit(1)
                    }
                    .padding(.leading, flight.icon == nil ? 12 : 9)
                    .padding(.trailing, 12)
                    .frame(height: 30)
                    .background(Capsule().fill(Jade.card))
                    .shadow(color: Jade.popShadow, radius: 6, y: 4)
                    .fixedSize()
                    .scaleEffect(flight.shown ? 1 : 0.8)
                    .opacity(flight.tagGone ? 0 : flight.shown ? 1 : 0)
                    .position(x: flight.from.x, y: flight.from.y - 44 + (flight.shown ? 0 : 8))
                }
                Group {
                    if flight.stack {
                        ZStack {
                            CoinDot(size: 14).offset(x: -3, y: 3)
                            CoinDot(size: 14)
                            CoinDot(size: 14).offset(x: 3, y: -3)
                        }
                    } else {
                        CoinDot(size: 14)
                    }
                }
                .shadow(color: Jade.popShadow, radius: 3, y: 2)
                .scaleEffect(flight.shown ? 1 : 0.01)
                .modifier(ArcMove(from: flight.from, to: flight.to, lift: 50, t: flight.t))
            }
        }
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }

    // MARK: - A wish coin

    /// A disciplined week's wish coin: a big star coin over the pet (who hops), then the sheet.
    private func wishArrives(_ pet: Pet3D) async {
        busy = true
        toastRun += 1
        withAnimation(.easeOut(duration: 0.15)) { toast = nil }
        wishArrival = .start
        try? await Task.sleep(for: .milliseconds(40))
        withAnimation(reduceMotion ? .easeOut(duration: 0.2) : .spring(duration: 0.9, bounce: 0.3)) { wishArrival = .coin }
        PetStage.shared.celebrate("hop")
        Cues.wishArrives()
        try? await Task.sleep(for: .seconds(0.7))
        withAnimation(.spring(duration: 0.34, bounce: 0.12)) { wishArrival = .sheet }
    }

    private func closeWishArrival(pick: Bool) {
        Task { @MainActor in
            withAnimation(.easeInOut(duration: reduceMotion ? 0.15 : 0.42)) { wishArrival = .leaving }
            try? await Task.sleep(for: .seconds(reduceMotion ? 0.15 : 0.42))
            wishArrival = nil
            withAnimation { pillWish = nil }
            bumps[4, default: 0] += 1
            busy = false
            if pick {
                lockedPulse += 1
                showToast("Tap any grey item to use your wish coin")
            }
        }
    }

    @ViewBuilder
    private func wishArrivalLayer(_ pet: Pet3D) -> some View {
        if let phase = wishArrival, let stage = spots["stage"] {
            let rest = CGPoint(x: stage.midX, y: stage.minY + 34)
            let toPill = spots["wish"].map { CGPoint(x: $0.minX + 20, y: $0.midY) } ?? rest
            let start = phase == .start
            ZStack(alignment: .bottom) {
                Jade.scrim
                    .ignoresSafeArea()
                    .opacity(phase == .leaving || start ? 0 : 1)
                    .onTapGesture {}
                WishCoin(size: 84)
                    .shadow(color: Jade.popShadow, radius: 10, y: 8)
                    .scaleEffect(phase == .leaving || (start && !reduceMotion) ? 0.3 : 1)
                    .opacity(start ? 0 : phase == .leaving ? 0.4 : 1)
                    .position(phase == .leaving ? toPill : start && !reduceMotion ? CGPoint(x: rest.x, y: rest.y + 60) : rest)
                    .allowsHitTesting(false)
                if phase == .sheet {
                    DressSheet(dismiss: { closeWishArrival(pick: false) }) {
                        Text("Disciplined week")
                            .scaledFont(11.5, .black)
                            .foregroundStyle(Color(UIColor(hex: 0x2D392A)))
                            .padding(.horizontal, 9)
                            .padding(.vertical, 4)
                            .background(Capsule().fill(Wardrobe.lime))
                        Text("A wish coin for you")
                            .scaledFont(22, .heavy)
                            .foregroundStyle(Jade.ink)
                            .multilineTextAlignment(.center)
                        Text("\(pet.name) saved it for your disciplined week. Tap any grey item to make it yours.")
                            .scaledFont(14.5, .semibold)
                            .foregroundStyle(Jade.ink2)
                            .multilineTextAlignment(.center)
                            .fixedSize(horizontal: false, vertical: true)
                        VStack(spacing: 10) {
                            Button("Pick an item") { closeWishArrival(pick: true) }
                                .buttonStyle(PillButtonStyle(primary: true))
                            Button("Later") { closeWishArrival(pick: false) }
                                .buttonStyle(PillButtonStyle(primary: false))
                        }
                        .padding(.top, 4)
                    }
                    .transition(reduceMotion ? .opacity : .move(edge: .bottom))
                }
            }
        }
    }

    @ViewBuilder
    private func askWishSheet(_ pet: Pet3D) -> some View {
        if let decor = askWish {
            let left = wardrobe.wishCoins - 1
            DressSheet(dismiss: { withAnimation(.easeOut(duration: 0.2)) { askWish = nil } }) {
                Image(decor.icon)
                    .renderingMode(.template)
                    .resizable()
                    .interpolation(.high)
                    .scaledToFit()
                    .foregroundStyle(Jade.ink.opacity(0.2))
                    .frame(width: 84, height: 84)
                    .frame(width: 110, height: 110)
                    .background(Circle().fill(Jade.fill))
                    .overlay(alignment: .bottomTrailing) {
                        WishCoin(size: 38)
                            .overlay(Circle().strokeBorder(Jade.card, lineWidth: 4).padding(-4))
                            .offset(x: 4, y: -2)
                    }
                Text("Use a wish coin?")
                    .scaledFont(22, .heavy)
                    .foregroundStyle(Jade.ink)
                Text("This \(decor.slot.title.lowercased()) item becomes yours and \(pet.name) tries it on. "
                     + (left > 0 ? "You’ll have \(left) left." : "It’s your only one."))
                    .scaledFont(14.5, .semibold)
                    .foregroundStyle(Jade.ink2)
                    .multilineTextAlignment(.center)
                    .fixedSize(horizontal: false, vertical: true)
                VStack(spacing: 10) {
                    Button("Use wish coin") {
                        withAnimation(.easeOut(duration: 0.2)) { askWish = nil }
                        Task { @MainActor in await useWish(decor, pet: pet) }
                    }
                    .buttonStyle(PillButtonStyle(primary: true))
                    Button("Not now") { withAnimation(.easeOut(duration: 0.2)) { askWish = nil } }
                        .buttonStyle(PillButtonStyle(primary: false))
                }
                .padding(.top, 4)
            }
            .transition(reduceMotion ? .opacity : .move(edge: .bottom))
        }
    }

    /// The wish coin is spent: a capsule flies from the tile to the stage, the pet steps aside,
    /// 「Twist to open」; it pops open, the item shows itself, then goes on the pet.
    private func useWish(_ decor: Decor, pet: Pet3D) async {
        guard opening == nil, let tile = spots["tile.\(decor.id)"] else { return }
        guard let gain = model.dressUp.useWish(on: decor.id) else { return }
        busy = true
        revealing = decor.id
        // 「Twist to open」 takes the toast's place
        toastRun += 1
        withAnimation(.easeOut(duration: 0.15)) { toast = nil }
        let from = CGPoint(x: tile.midX, y: tile.midY)
        opening = WishOpening(item: decor.id, from: from)
        Cues.pick.play()
        // the stage must be on screen
        scrollTop += 1
        try? await Task.sleep(for: .seconds(0.05))
        let shift = -min(85, (spots["stage"]?.width ?? 370) * 0.23)
        withAnimation(reduceMotion ? nil : .timingCurve(0.65, 0, 0.35, 1, duration: 0.56)) { opening?.t = 1 }
        withAnimation(reduceMotion ? nil : .easeInOut(duration: 0.5)) { petShift = shift }
        try? await Task.sleep(for: .seconds(reduceMotion ? 0.05 : 0.56))
        Cues.dropTok.play()
        opening?.phase = .twist
        AccessibilityNotification.Announcement("Twist to open").post()
        while let o = opening, o.twist < Self.twistFull {
            try? await Task.sleep(for: .seconds(0.05))
        }
        guard opening != nil else { return }
        opening?.phase = .open
        Cues.giftOpen.play()
        withAnimation(reduceMotion ? .easeOut(duration: 0.16) : .easeOut(duration: 0.52)) { opening?.open = 1 }
        try? await Task.sleep(for: .seconds(0.09))
        withAnimation(reduceMotion ? .easeOut(duration: 0.2) : .spring(duration: 0.46, bounce: 0.35)) { opening?.revealed = true }
        try? await Task.sleep(for: .seconds(0.9))
        withAnimation(reduceMotion ? .easeOut(duration: 0.2) : .easeInOut(duration: 0.38)) {
            opening?.gone = true
            petShift = 0
        }
        try? await Task.sleep(for: .seconds(0.38))
        model.dressUp.wear(decor.id, on: pet.id)
        Cues.wearOn(decor.slot.rawValue).play()
        PetStage.shared.react("mirror")
        opening = nil
        revealing = nil
        busy = false
        bounce[decor.id, default: 0] += 1
        let count = wardrobe.count(decor.slot)
        let have = count.have, all = count.all
        showToast(have == all ? "\(decor.slot.title) complete · all \(all)" : "\(decor.name) · \(decor.slot.title) \(have)/\(all)")
        if gain.completedAll {
            try? await Task.sleep(for: .seconds(1.6))
            PetStage.shared.celebrate("bigcheer")
        }
    }

    private static let twistFull: Double = 150

    /// Turning the capsule's top: clockwise only, a tick every 30°; open at 150°.
    private func setTwist(_ angle: Double) {
        guard let o = opening, o.phase == .twist else { return }
        let new = min(max(angle, 0), Self.twistFull)
        let ticks = Int(new / 30) - Int(o.twist / 30)
        opening?.twist = new
        opening?.touched = true
        for _ in 0..<max(0, ticks) { Cues.twistTick.play() }
    }

    /// A tap (or VoiceOver's activate) turns it all the way by itself.
    private func autoTwist() {
        guard let o = opening, o.phase == .twist else { return }
        let start = o.twist
        Task { @MainActor in
            let steps = 24
            for i in 1...steps {
                let t = Double(i) / Double(steps)
                let e = t < 0.5 ? 4 * t * t * t : 1 - pow(-2 * t + 2, 3) / 2
                setTwist(start + (Self.twistFull - start) * e)
                try? await Task.sleep(for: .seconds(0.62 / Double(steps)))
            }
        }
    }

    @ViewBuilder
    private func wishCapsuleLayer(_ pet: Pet3D) -> some View {
        if let o = opening, let stage = spots["stage"] {
            let at = CGPoint(x: stage.minX + stage.width * 0.73, y: stage.minY + stage.height * 0.54)
            let size: CGFloat = 90
            let ring = size / 2 + 16
            ZStack {
                if o.phase == .twist {
                    Text("Twist to open")
                        .scaledFont(17, .heavy)
                        .foregroundStyle(Jade.ink)
                        .fixedSize()
                        .position(x: at.x, y: stage.minY + 30)
                        .transition(.opacity)
                    if !o.touched {
                        TwistArrows(radius: ring)
                            .position(at)
                            .transition(.opacity)
                    }
                }
                if o.phase == .open, !reduceMotion {
                    Circle()
                        .fill(RadialGradient(colors: [.white, .white.opacity(0.5), .white.opacity(0)], center: .center, startRadius: 0, endRadius: 90))
                        .frame(width: 180, height: 180)
                        .scaleEffect(o.open < 1 ? 0.25 : 1)
                        .opacity(o.revealed ? 0 : 0.9)
                        .position(at)
                        .allowsHitTesting(false)
                }
                WishCapsule(size: size, twist: o.twist, open: o.open)
                    .rotationEffect(.degrees(-120 * (1 - o.t)))
                    .scaleEffect(0.44 + 0.56 * o.t)
                    // a finger anywhere around it turns it
                    .frame(width: (ring + 30) * 2, height: (ring + 30) * 2)
                    .contentShape(Circle())
                    .gesture(twistGesture(at: at, reach: ring + 30))
                    .modifier(ArcMove(from: o.from, to: at, lift: reduceMotion ? 0 : 90, t: o.t))
                    .accessibilityElement()
                    .accessibilityLabel("Open the capsule")
                    .accessibilityAddTraits(.isButton)
                    .accessibilityAction { autoTwist() }
                if o.revealed, let decor = Decor.with(id: o.item) {
                    // to where the pet stands again
                    let toPet = CGPoint(x: stage.midX, y: at.y - 30)
                    ZStack {
                        if !reduceMotion { CapsuleConfetti(count: 14, spread: 110) }
                        Image(decor.icon)
                            .resizable()
                            .interpolation(.high)
                            .scaledToFit()
                            .frame(width: 89, height: 89)
                            .frame(width: 110, height: 110)
                            .background(Circle().fill(Wardrobe.well))
                            .shadow(color: Jade.popShadow, radius: 9, y: 6)
                            .scaleEffect(o.gone ? 0.25 : 1)
                            .opacity(o.gone ? 0 : 1)
                    }
                    .position(o.gone ? toPet : at)
                    .transition(reduceMotion ? .opacity : .scale(scale: 0.2))
                    .allowsHitTesting(false)
                    .accessibilityLabel("\(decor.name), new")
                }
            }
        }
    }

    private func twistGesture(at: CGPoint, reach: CGFloat) -> some Gesture {
        DragGesture(minimumDistance: 0, coordinateSpace: .named(Self.space))
            .onChanged { value in
                guard let o = opening, o.phase == .twist else { return }
                let p = value.location
                let angle = Double(atan2(p.y - at.y, p.x - at.x)) * 180 / .pi
                guard var drag = twistDrag else {
                    let s = value.startLocation
                    guard hypot(s.x - at.x, s.y - at.y) <= reach else { return }
                    twistDrag = TwistDrag(angle: angle, started: Date(), moved: 0, last: p)
                    return
                }
                var d = angle - drag.angle
                if d > 180 { d -= 360 }
                if d < -180 { d += 360 }
                drag.angle = angle
                drag.moved += hypot(p.x - drag.last.x, p.y - drag.last.y)
                drag.last = p
                twistDrag = drag
                if d > 0 { setTwist(o.twist + min(d, 30)) }
            }
            .onEnded { _ in
                guard let drag = twistDrag else { return }
                twistDrag = nil
                let quick = drag.moved < 8 && Date().timeIntervalSince(drag.started) < 0.45
                if quick, (opening?.twist ?? 0) < 10 { autoTwist() }
            }
    }

    // MARK: - The first visit

    /// The pill lit up, the rest dimmed, and the pet's words; tapping the pill opens the machine.
    @ViewBuilder
    private func tourLayer(_ pet: Pet3D) -> some View {
        if tour, let pill = spots["pill"] {
            GeometryReader { geo in
                let hole = pill.insetBy(dx: -4, dy: -4)
                let shape = Path { path in
                    path.addRect(CGRect(origin: .zero, size: geo.size).insetBy(dx: -60, dy: -120))
                    path.addRoundedRect(in: hole, cornerSize: CGSize(width: hole.height / 2, height: hole.height / 2), style: .continuous)
                }
                ZStack(alignment: .topLeading) {
                    shape
                        .fill(Jade.scrim, style: FillStyle(eoFill: true))
                        .accessibilityHidden(true)
                    WelcomeCaption(pet: pet,
                                   text: "Here’s your capsule machine, and \(Self.spelled(wardrobe.coins)) coins to start. Tap it for your first item.")
                        .frame(width: min(270, geo.size.width - 48))
                        .position(x: geo.size.width / 2, y: hole.minY - 14 - 70)
                }
            }
            .allowsHitTesting(false)
            .transition(.opacity)
        }
    }

    /// "three": the welcome's three coins, and today's own that came with them ("four").
    private static func spelled(_ n: Int) -> String {
        let words = NumberFormatter()
        words.numberStyle = .spellOut
        words.locale = Locale(identifier: "en")
        return words.string(from: NSNumber(value: n)) ?? "\(n)"
    }

    // MARK: - Toast

    @ViewBuilder
    private var toastLayer: some View {
        if let toast, let stage = spots["stage"] {
            DressToast(text: toast)
                .frame(maxWidth: stage.width - 32)
                .fixedSize(horizontal: false, vertical: true)
                // on the stage's bottom edge, under the pet's feet: at the top it hid the hat it
                // announced (the first build's screenshots)
                .position(x: stage.midX, y: stage.maxY - 7)
                .transition(.opacity.combined(with: .offset(y: 6)))
                .id(toastRun)
        }
    }

    private func showToast(_ text: String, seconds: Double = 2.2) {
        toastRun += 1
        let run = toastRun
        withAnimation(.easeOut(duration: 0.2)) { toast = text }
        AccessibilityNotification.Announcement(text).post()
        Task { @MainActor in
            try? await Task.sleep(for: .seconds(seconds))
            guard toastRun == run else { return }
            withAnimation(.easeOut(duration: 0.25)) { toast = nil }
        }
    }

    // MARK: - Helpers

    private func mark(_ name: String) -> some View {
        GeometryReader { geo in
            Color.clear.preference(key: DressSpot.self, value: [name: geo.frame(in: .named(Self.space))])
        }
    }

    private func shown(_ which: Note) -> Binding<Bool> {
        Binding(get: { note == which }, set: { if !$0, note == which { note = nil } })
    }

    #if DEBUG
    /// For screenshots on the simulator: -hp3dDressSlot eyes opens that tab; -hp3dDressNote
    /// dress|locked opens that note; -hp3dDressWish <item> uses a wish coin on it (and
    /// -hp3dDressTwist YES opens it by itself); -hp3dDressMachine YES opens the machine.
    private func debugLaunch(_ pet: Pet3D) async {
        let defaults = UserDefaults.standard
        if let raw = defaults.string(forKey: "hp3dDressSlot"), let s = DecorSlot(rawValue: raw) { slot = s }
        try? await Task.sleep(for: .seconds(1.5))
        switch defaults.string(forKey: "hp3dDressNote") {
        case "dress": note = .dress
        case "locked":
            if let first = Decor.of(slot).first(where: { !wardrobe.owns($0.id) }) { note = .locked(first.id) }
        default: break
        }
        if let id = defaults.string(forKey: "hp3dDressWish"), let decor = Decor.with(id: id), !wardrobe.owns(id) {
            while busy { try? await Task.sleep(for: .seconds(0.2)) }
            slot = decor.slot
            try? await Task.sleep(for: .seconds(0.4))
            if defaults.bool(forKey: "hp3dDressTwist") {
                Task { @MainActor in
                    while opening?.phase != .twist { try? await Task.sleep(for: .seconds(0.1)) }
                    try? await Task.sleep(for: .seconds(1.2))
                    autoTwist()
                }
            }
            await useWish(decor, pet: pet)
        }
        if defaults.bool(forKey: "hp3dDressMachine") {
            while busy { try? await Task.sleep(for: .seconds(0.2)) }
            openMachine()
        }
    }
    #endif
}

// MARK: - Pieces of the page

/// Places on the Dress up page, by name.
private struct DressSpot: PreferenceKey {
    static let defaultValue: [String: CGRect] = [:]
    static func reduce(value: inout [String: CGRect], nextValue: () -> [String: CGRect]) {
        value.merge(nextValue()) { $1 }
    }
}

/// One coin (or the stack of the rest) on its way from above the pet into the pill.
private struct CoinFlight: Identifiable, Equatable {
    let id = UUID()
    var tag: String?
    var icon: String?
    var stack = false
    var from: CGPoint
    var to: CGPoint
    var t: CGFloat = 0
    var shown = false
    var tagGone = false
}

private enum WishArrival: Equatable { case start, coin, sheet, leaving }

/// A wish capsule on the stage, from the tile it was picked on to the item going on the pet.
private struct WishOpening: Equatable {
    enum Phase { case flying, twist, open }
    let item: String
    let from: CGPoint
    var phase = Phase.flying
    /// 0 → 1: on its way from the tile.
    var t: CGFloat = 0
    /// Degrees turned, 0…150.
    var twist: Double = 0
    var touched = false
    /// 0 → 1: the halves spring apart.
    var open: Double = 0
    var revealed = false
    /// The item is on its way to the pet.
    var gone = false
}

private struct TwistDrag {
    var angle: Double
    var started: Date
    var moved: CGFloat
    var last: CGPoint
}

/// The pet's words on the first visit, as in home's tour (design v6, 「WELCOME」).
private struct WelcomeCaption: View {
    let pet: Pet3D
    let text: String

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(spacing: 7) {
                Image(pet.happyStill).resizable().interpolation(.high).scaledToFit().frame(width: 24, height: 24)
                Text(pet.name.uppercased())
                    .scaledFont(11, .heavy)
                    .tracking(0.8)
                    .foregroundStyle(Jade.ink2)
            }
            Text(text)
                .scaledFont(15, .bold)
                .foregroundStyle(Jade.ink)
                .lineSpacing(2)
                .fixedSize(horizontal: false, vertical: true)
            Text("WELCOME")
                .scaledFont(12, .heavy)
                .foregroundStyle(Jade.ink2)
        }
        .padding(.horizontal, 16)
        .padding(.top, 14)
        .padding(.bottom, 12)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            RoundedRectangle(cornerRadius: 22, style: .continuous).fill(Jade.card)
                .overlay(alignment: .bottom) {
                    Tail().fill(Jade.card).frame(width: 18, height: 9).rotationEffect(.degrees(180)).offset(y: 8)
                }
        )
        .shadow(color: Jade.popShadow, radius: 14, y: 6)
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isModal)
    }
}

/// 「Dress up」: the info button's three lines.
private struct DressNote: View {
    var body: some View {
        InfoNote(title: "Dress up") {
            VStack(alignment: .leading, spacing: 8) {
                line("1", Text("Tap an item to put it on.").bold().foregroundStyle(Jade.ink)
                     + Text(" Every pet shares one wardrobe and keeps its own look."))
                line("2", Text("Grey ones aren’t yours yet.").bold().foregroundStyle(Jade.ink)
                     + Text(" The capsule machine at the bottom brings a new one every spin. Coins come from opening Ovenpals, a workout and an on-time night, and show up here."))
                line("✦", Text("Wish coins").bold().foregroundStyle(Jade.ink)
                     + Text(" come with a disciplined week. Tap any grey one to pick it."))
            }
        }
    }

    private func line(_ mark: String, _ text: Text) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: 8) {
            Text(mark)
                .font(.rounded(10, .bold))
                .foregroundStyle(Jade.ink2)
                .frame(width: 18, height: 18)
                .background(Circle().fill(Jade.fill))
                .alignmentGuide(.firstTextBaseline) { $0[VerticalAlignment.center] + 4 }
                .accessibilityHidden(true)
            text
        }
    }
}

/// 「Not drawn yet」 on a silhouette, without a wish coin.
private struct LockedNote: View {
    var body: some View {
        InfoNote(title: "Not drawn yet") {
            Text("Spin the capsule machine at the bottom to find it. A disciplined week brings a wish coin that picks it straight away.")
        }
    }
}

/// A light press for the wardrobe's tiles and the machine's pill.
private struct TilePress: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .scaleEffect(configuration.isPressed ? 0.97 : 1)
            .opacity(configuration.isPressed ? 0.85 : 1)
            .animation(.easeOut(duration: 0.12), value: configuration.isPressed)
    }
}
