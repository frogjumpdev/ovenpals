#!/bin/bash
# Screenshots of Ovenpals (the HealthPet3D target) on the iPhone 18 Pro simulator, without opening Simulator.app.
# Usage: HealthPet3D/tools/sim-shots.sh <simulator udid> <output folder> [all|extra|bubble|diary|sky|drift] [watch|whoop]
#   whoop = every launch shows a Whoop wearer's demo data (-hp3dDemo whoop: the recovery bar, the strain
#           bubble, the three Whoop pets, Whoop linked in Settings), plus part 9 (a red day taken easy and
#           the Whoop pets' pages). watch (the default) = the Apple Watch demo data, as before.
#   extra = only parts 4 to 8 (first-open steps, share cards, page ends, Toast's page, the tour,
#           the tap-to-explain notes, PRD v0.3, Dress up, the bubble and Settings redesign)
#   bubble = only part 8 (the pet's bubble, the pop-up cards, Settings, the time wheels, sheets)
#   diary = only the Diary with the wardrobe collected (also taken in part 4)
#   sky = only home's background through the day (07:30, 13:00, 17:30, 22:15, 23:30 for a 07:00 / 23:00
#         day), light and dark, plus 13:00 on a red day and with no recovery (an Apple Watch)
#   drift = 12-second clips of home at 13:00, dark and light (home-drift-*.mp4): the food bubbles drift
#           and the light behind the pet breathes, which stills can't show
# Needs a Debug build in build/dd (see HealthPet3D/README.md). Shuts the simulator down at the end.
# Each launch writes its own console-<name>.log; lines starting with [pet] say how long the
# living pet took to load (ready / drawn) and show any page error.
set -u
UDID="$1"
OUT="$2"
ONLY="${3:-all}"
WEARER="${4:-watch}"
DEMO=()
[[ "$WEARER" == whoop ]] && DEMO=(-hp3dDemo whoop)
APP_PATH="build/dd/Build/Products/Debug-iphonesimulator/HealthPet3D.app"
BUNDLE="com.ovenpals.app"
mkdir -p "$OUT"

shot() { xcrun simctl io "$UDID" screenshot --type=png "$OUT/$1.png" >/dev/null 2>&1 && echo "shot $1"; }

# A simulator that has just booted keeps the Mac busy for minutes (load average above 100 on a
# MacBook Air), and launches then take far longer than the sleeps below. Wait it out, 4 minutes at most.
settle() {
  local tries
  for tries in {1..24}; do
    (( $(sysctl -n vm.loadavg | awk '{print int($2)}') < 12 )) && return
    sleep 10
  done
  echo "still busy after 4 minutes, going on"
}

# A Debug launch spends 2-3 seconds loading frameworks before its first frame. The launch screen is
# one flat colour, so its PNG stays far under any real page's size. The launch transition can look
# like a page for its first second, so only look after that. Fails when no page came at all.
first_frame() {
  local tries drawn=1
  sleep 1.5
  for tries in {1..60}; do
    xcrun simctl io "$UDID" screenshot --type=png "$OUT/.probe.png" >/dev/null 2>&1
    (( $(stat -f%z "$OUT/.probe.png" 2>/dev/null || echo 0) > 100000 )) && { drawn=0; break; }
    sleep 0.5
  done
  rm -f "$OUT/.probe.png"
  return $drawn
}

# pet_ready <log name>: wait for the living pet, up to 2 minutes (the first WebKit start after an
# install is the slowest: 76 s on a MacBook Air)
pet_ready() {
  local tries
  for tries in {1..240}; do
    grep -q "\[pet\] ready" "$OUT/console-$1.log" 2>/dev/null && return
    sleep 0.5
  done
  echo "pet not ready after 2 minutes: $1"
}

# The clock, to the hundredth of a second (bash 3 has no EPOCHREALTIME).
now() { perl -MTime::HiRes=time -e 'printf "%.2f", time'; }

# launch <log name> [app arguments...]   (the first open and the home tour are skipped unless
# -3d.onboarded NO / -3d.tourDone NO is passed: a later argument wins over an earlier one)
# Every launch starts from the same wardrobe (-hp3dDressUp ready: 23 items, the Dress up design's
# outfits, 5 coins of which today's 3 fly in, a wish coin), written to iCloud too: the simulator
# keeps its iCloud values across installs. Part 7 passes others.
# Returns once the first frame is on screen, so the sleeps below count from there.
launch() {
  local name="$1"; shift
  xcrun simctl terminate "$UDID" "$BUNDLE" >/dev/null 2>&1
  # --console-pty in the background, not --stdout/--stderr: those leave the log empty (pet_ready then
  # waits out its minute on every launch and the timed shots miss) and fail outright under ~/Desktop.
  # It ends by itself when the app does.
  xcrun simctl launch --console-pty --terminate-running-process "$UDID" "$BUNDLE" \
    -3d.onboarded YES -3d.tourDone YES -hp3dDressUp ready ${DEMO[@]+"${DEMO[@]}"} "$@" </dev/null >"$OUT/console-$name.log" 2>&1 &
  first_frame
}

xcrun simctl boot "$UDID" 2>/dev/null
xcrun simctl bootstatus "$UDID" -b >/dev/null
settle
xcrun simctl status_bar "$UDID" override --time 9:41 --batteryState charged --batteryLevel 100 --cellularBars 4 --wifiBars 3
xcrun simctl uninstall "$UDID" "$BUNDLE" >/dev/null 2>&1   # fresh install: the pet wakes up, today is celebrated
xcrun simctl install "$UDID" "$APP_PATH"

# The Diary with every place of the wardrobe collected and then all of it (-hp3dDressUp all:
# a few days apart), light and dark
diary_shots() {
  local mode
  for mode in light dark; do
    xcrun simctl ui "$UDID" appearance "$mode"
    launch "memories-collected-$mode" -hp3dRoute memories -hp3dDressUp all -3d.appearance "$mode"
    sleep 1.5; shot "page-$mode-memories-collected"
  done
}
# Home's background through the day (-hp3dSkyHour: only the sky takes that time; the pet keeps the
# real one, so 22:15 asks for 看月亮 itself), light and dark; then the light behind the pet on a red
# day (warmer, slower) and with no recovery (an Apple Watch: warm white), at 13:00
sky_shots() {
  local mode at hour
  for mode in light dark; do
    xcrun simctl ui "$UDID" appearance "$mode"
    for at in 0730:7.5 1300:13 1730:17.5 2215:22.25 2330:23.5; do
      hour="${at#*:}"
      if [[ "$hour" == 22.25 ]]; then
        launch "sky-$mode-${at%%:*}" -hp3dSkyHour "$hour" -hp3dMood bedtime -3d.appearance "$mode"
      else
        launch "sky-$mode-${at%%:*}" -hp3dSkyHour "$hour" -3d.appearance "$mode"
      fi
      pet_ready "sky-$mode-${at%%:*}"
      sleep 7;   shot "home-sky-$mode-${at%%:*}"
    done
    launch "sky-$mode-red" -hp3dDemo whoop-red -hp3dSkyHour 13 -3d.appearance "$mode"
    pet_ready "sky-$mode-red"
    sleep 7;   shot "home-sky-$mode-1300-red"
    launch "sky-$mode-watch" -hp3dDemo appleWatch -hp3dSkyHour 13 -3d.appearance "$mode"
    pet_ready "sky-$mode-watch"
    sleep 7;   shot "home-sky-$mode-1300-watch"
  done
}
# Home moving: 12 s of video once the pet has settled, dark then light. A fresh install's first
# open celebrates for about 15 s (the pet talks and the bubbles near it step back), so that one is
# let play out first.
drift_clips() {
  local mode rec
  launch "drift-first-open" -hp3dSkyHour 13
  pet_ready "drift-first-open"
  sleep 20
  for mode in dark light; do
    xcrun simctl ui "$UDID" appearance "$mode"
    launch "drift-$mode" -hp3dSkyHour 13 -3d.appearance "$mode"
    pet_ready "drift-$mode"
    sleep 5
    xcrun simctl io "$UDID" recordVideo --codec=h264 --force "$OUT/home-drift-$mode.mp4" >/dev/null 2>&1 &
    rec=$!
    sleep 12
    kill -INT "$rec"; wait "$rec" 2>/dev/null
    echo "clip home-drift-$mode"
  done
}
if [[ "$ONLY" == diary ]]; then
diary_shots
elif [[ "$ONLY" == sky ]]; then
sky_shots
elif [[ "$ONLY" == drift ]]; then
drift_clips
else

if [[ "$ONLY" == all ]]; then
# 0. The first open (fresh install): hello (its other steps are in part 4)
xcrun simctl ui "$UDID" appearance light
# the first launch after an install sometimes never starts (11-12: blank after 30 s, the next one
# drew in 4 s): launch it again then
launch first-open -3d.onboarded NO || { echo "first launch stuck, launching again"; launch first-open -3d.onboarded NO; }
sleep 1;   shot 00-first-open

# 1. Home, light: wake-up, the morning reveal, then every food bubble eaten (-hp3dFeed starts
# 9 seconds after the pet is ready, one bubble every 2.2 s). A screenshot takes 2-3 s with the living
# pet on screen and the harvest is over in 2.7 s, so home is recorded (harvest.mp4) and the food just
# before the first bite and that harvest come from the video (crumbs bursting, crumbs on their way to
# the mouth, the tag + the dot, the cell filled). The video runs about 0.4 s behind the clock.
launch home -hp3dFeed all
shot 01-home-start
pet_ready home
xcrun simctl io "$UDID" recordVideo --codec=h264 --force "$OUT/harvest.mp4" >"$OUT/.recording.log" 2>&1 &
recording=$!
for tries in {1..50}; do
  grep -q "Recording started" "$OUT/.recording.log" && break
  sleep 0.1
done
recording_at=$(now)
sleep 1;   shot 02-home-waking
sleep 17   # past the last bubble's harvest
kill -INT "$recording"
wait "$recording"
rm -f "$OUT/.recording.log"
feed_at=$(awk -v after="$recording_at" '/\[feed\]/ { sub(/\r$/, ""); if ($NF + 0 > after + 0) { print $NF; exit } }' "$OUT/console-home.log")
if [[ -n "$feed_at" ]]; then
  frame() { perl -e "printf '%s=%.2f', '$1', $feed_at - $recording_at + 0.4 + $2"; }
  xcrun swift "$(dirname "$0")/video-frames.swift" "$OUT/harvest.mp4" "$OUT" 2>/dev/null \
    "$(frame 03-home-food -0.6)" "$(frame 04a-feed-burst 0.3)" "$(frame 04b-feed-crumbs 0.55)" \
    "$(frame 04c-feed-tag 1.45)" "$(frame 04d-feed-landed 1.9)"
else
  echo "no harvest in the recording"
fi
shot 05-home-all-eaten
sleep 4;   shot 06-home-week-card   # the eaten food finished the week: cheer, then its card

# 2. Home, dark, food grown back: right away (the still stands in) and once the pet is live
xcrun simctl ui "$UDID" appearance dark
launch home-dark -hp3dRegrow YES -3d.appearance dark
shot 07-home-dark-early
pet_ready home-dark
sleep 2;   shot 08-home-dark

# 2b. Home with a low week (没电: paler floor, sleepy idle) and the 自律周 share card sliding up,
# in light, where the floor's tint shows best
xcrun simctl ui "$UDID" appearance light
launch home-low -3d.energyOverride low -3d.appearance light
pet_ready home-low
sleep 5;   shot 09-home-low
launch home-weekcard -hp3dWeekCard YES -3d.appearance light
sleep 3;   shot 10-home-week-card

# 3. Every page, light and dark (pet pages twice: early and settled)
for mode in light dark; do
  xcrun simctl ui "$UDID" appearance "$mode"
  for route in today pets locked pet:toast pet:chili share memories settings; do
    name="page-$mode-${route/:/-}"
    launch "$name" -hp3dRoute "$route" -3d.appearance "$mode"
    if [[ "$route" == pet:* ]]; then
      shot "$name-early"
      sleep 4
    else
      sleep 1.5
    fi
    shot "$name"
  done
done
fi

if [[ "$ONLY" != bubble ]]; then
# 4. Screens the parts above don't reach: the first open's other steps, the today and pets
# share cards, the ends of the long pages (Settings, Memories), and Toast's page again
xcrun simctl ui "$UDID" appearance light
for step in health reading pets bedtime; do
  launch "first-open-$step" -3d.onboarded NO -hp3dFirstOpenStep "$step"
  sleep 2; shot "11-first-open-$step"
done
for mode in light dark; do
  xcrun simctl ui "$UDID" appearance "$mode"
  for card in today pets; do
    launch "share-$card-$mode" -hp3dRoute share -hp3dShareCard "$card" -3d.appearance "$mode"
    sleep 2; shot "page-$mode-share-$card"
  done
  for route in settings memories; do
    launch "$route-end-$mode" -hp3dRoute "$route" -hp3dScrollEnd YES -3d.appearance "$mode"
    sleep 1.5; shot "page-$mode-$route-end"
  done
  launch "toast-$mode" -hp3dRoute pet:toast -3d.appearance "$mode"
  sleep 4; shot "page-$mode-pet-toast"
  launch "today-booked-$mode" -hp3dRoute today -hp3dBookAll YES -3d.appearance "$mode"
  sleep 4; shot "page-$mode-today-booked"
done
diary_shots

# 5. Home v3.4 guidance, light: the tour as it starts by itself after the first open, each of its
# steps, and the notes a tap opens (Asleep, Rest, This week, one day of the calendar row)
xcrun simctl ui "$UDID" appearance light
launch tour-auto -3d.tourDone NO -3d.appearance light
pet_ready tour-auto
sleep 8;   shot 12-tour-auto
for step in 1 2 3 tryit; do
  launch "tour-$step" -hp3dTour "$step" -3d.appearance light
  pet_ready "tour-$step"
  sleep 7; shot "13-tour-$step"
done
for which in asleep rest week day; do
  launch "note-$which" -hp3dNote "$which" -3d.appearance light
  pet_ready "note-$which"
  sleep 7; shot "14-note-$which"
done
xcrun simctl ui "$UDID" appearance dark
launch tour-dark -hp3dTour 1 -3d.appearance dark
pet_ready tour-dark
sleep 7;   shot 15-tour-1-dark

# 6. PRD v0.3, light: the 12-hour clock (home and Today), the pet's bedtime question, 「Watch got it
# wrong?」, the 9:16 story on the Share page, and Settings → Look with the time format
xcrun simctl ui "$UDID" appearance light
launch clock12-home -3d.timeFormat 12 -3d.appearance light
pet_ready clock12-home
sleep 4;   shot 16-home-12h
launch clock12-today -hp3dRoute today -3d.timeFormat 12 -3d.appearance light
sleep 1.5; shot 17-today-12h
launch ask-bedtime -hp3dAskBedtime YES -3d.appearance light
pet_ready ask-bedtime
sleep 6;   shot 18-home-bedtime-question
launch fix-sheet -hp3dRoute today -hp3dFixSheet YES -3d.appearance light
sleep 3;   shot 19-today-fix-sheet
launch story -hp3dRoute share -3d.share.story YES -3d.appearance light
sleep 2;   shot 20-share-story

# 7. Dress up (PRD v0.5 §5.4) and the capsule machine (design v6): coins flying in, the wish coin, a wish capsule, the
# machine, the first visit; then Pets, Toast's page and the share cards with the dressed pictures.
# Pets tiles and share cards take their dressed pictures from a hidden second web view the first
# time: the sleeps there are longer.
xcrun simctl ui "$UDID" appearance light
launch dress-coins -hp3dRoute dress:toast -3d.appearance light
pet_ready dress-coins
sleep 1.6; shot 21-dressup-coins-flying
sleep 3;   shot 22-dressup-ready
launch dress-locked -hp3dRoute dress:toast -hp3dDressUp short -hp3dDressSlot eyes -hp3dDressNote locked -3d.appearance light
pet_ready dress-locked
sleep 4;   shot 23-dressup-eyes-locked
launch dress-many -hp3dRoute dress:toast -hp3dDressUp many -3d.appearance light
pet_ready dress-many
sleep 2.6; shot 24-dressup-coin-stack
launch dress-wish -hp3dRoute dress:toast -hp3dDressUp wish -3d.appearance light
pet_ready dress-wish
sleep 3;   shot 25-dressup-wish-coin
launch dress-twist -hp3dRoute dress:toast -hp3dDressWish santa -3d.appearance light
pet_ready dress-twist
sleep 7;   shot 26-dressup-twist-to-open
launch dress-wished -hp3dRoute dress:toast -hp3dDressWish santa -hp3dDressTwist YES -3d.appearance light
pet_ready dress-wished
sleep 9.6; shot 27-dressup-wish-open
launch machine -hp3dRoute dress:toast -hp3dDressMachine YES -3d.appearance light
pet_ready machine
sleep 9;   shot 28-machine-ready
launch machine-auto -hp3dRoute dress:toast -hp3dDressMachine YES -hp3dMachineAuto YES -3d.appearance light
pet_ready machine-auto
sleep 16;  shot 29-machine-result
launch dress-first -hp3dRoute dress:toast -hp3dDressUp gift -3d.appearance light
pet_ready dress-first
sleep 5;   shot 30-dressup-first-visit
launch dress-last -hp3dRoute dress:toast -hp3dDressUp last -hp3dDressMachine YES -hp3dMachineAuto YES -3d.appearance light
pet_ready dress-last
sleep 16;  shot 31-machine-last-item
launch dress-all -hp3dRoute dress:toast -hp3dDressUp all -hp3dDressSlot back -3d.appearance light
pet_ready dress-all
sleep 3;   shot 32-dressup-all
launch dressed-pets -hp3dRoute pets -3d.appearance light
sleep 12;  shot 33-pets-dressed
launch dressed-toast -hp3dRoute pet:toast -3d.appearance light
pet_ready dressed-toast
sleep 4;   shot 34-pet-toast-dressed
for card in week pets; do
  launch "dressed-share-$card" -hp3dRoute share -hp3dShareCard "$card" -3d.appearance light
  sleep 12; shot "35-share-$card-dressed"
done
xcrun simctl ui "$UDID" appearance dark
launch dress-dark -hp3dRoute dress:toast -3d.appearance dark
pet_ready dress-dark
sleep 5;   shot 36-dressup-dark
launch machine-dark -hp3dRoute dress:toast -hp3dDressMachine YES -3d.appearance dark
pet_ready machine-dark
sleep 9;   shot 37-machine-dark
fi

# 8. The bubble and Settings redesign (bubble-settings-v1, decided 2026-11-16), light and dark: the
# pet's line (B 轻泡串) plain and with a data icon, the 「…」 card, Settings B from
# top to end, Share's options card, 「Watch got it wrong?」 on the new wheel, the first open's
# bedtime wheel and the week card's sheet
for mode in light dark; do
  xcrun simctl ui "$UDID" appearance "$mode"
  launch "say-$mode" -hp3dSay "Good to see you!" -3d.appearance "$mode"
  pet_ready "say-$mode"
  sleep 5;   shot "40-$mode-bubble"
  launch "say-icon-$mode" -hp3dSay "Running logged. Proud of you!" -3d.appearance "$mode"
  pet_ready "say-icon-$mode"
  sleep 5;   shot "41-$mode-bubble-workout"
  launch "pop-more-$mode" -hp3dPop more -3d.appearance "$mode"
  pet_ready "pop-more-$mode"
  sleep 4;   shot "43-$mode-more"
  launch "settings-$mode" -hp3dRoute settings -3d.appearance "$mode"
  sleep 2;   shot "44-$mode-settings"
  launch "settings-end-$mode" -hp3dRoute settings -hp3dScrollEnd YES -3d.appearance "$mode"
  sleep 2;   shot "45-$mode-settings-end"
  launch "share-options-$mode" -hp3dRoute share -hp3dShareOptions YES -3d.appearance "$mode"
  sleep 3;   shot "46-$mode-share-options"
  launch "fix-$mode" -hp3dRoute today -hp3dFixSheet YES -3d.appearance "$mode"
  sleep 3;   shot "47-$mode-fix-sheet"
done
xcrun simctl ui "$UDID" appearance light
launch settings-12h -hp3dRoute settings -3d.timeFormat 12 -3d.appearance light
sleep 2;   shot 48-light-settings-12h
launch first-open-bedtime-new -3d.onboarded NO -hp3dFirstOpenStep bedtime -3d.appearance light
sleep 2;   shot 49-light-first-open-bedtime
launch weekcard-new -hp3dWeekCard YES -3d.appearance light
sleep 4;   shot 50-light-week-card
launch asleep-say -hp3dSay "Mm… so sleepy." -hp3dMood bedtime -3d.appearance light
pet_ready asleep-say
sleep 5;   shot 51-light-bubble-other

# 9. Only for a Whoop wearer: today is a red day taken easy (recovery 27%, strain 6.2: the pet takes the
# day off, 放假), on home and Today, light and dark; the Whoop pets' pages and Pets with the supply squad
if [[ "$WEARER" == whoop ]]; then
  for mode in light dark; do
    xcrun simctl ui "$UDID" appearance "$mode"
    launch "red-home-$mode" -hp3dDemo whoop-red -3d.appearance "$mode"
    pet_ready "red-home-$mode"
    sleep 5;   shot "60-$mode-red-day-home"
    launch "red-today-$mode" -hp3dDemo whoop-red -hp3dRoute today -3d.appearance "$mode"
    sleep 2;   shot "61-$mode-red-day-today"
  done
  xcrun simctl ui "$UDID" appearance light
  launch red-note -hp3dDemo whoop-red -hp3dNote rest -3d.appearance light
  pet_ready red-note
  sleep 7;   shot 62-light-red-day-rest-note
  launch strain-feed -hp3dFeed load -3d.appearance light
  pet_ready strain-feed
  sleep 8;   shot 63-light-strain-bubble
  for pet in honey warmmilk proteinbar; do
    launch "whoop-pet-$pet" -hp3dRoute "pet:$pet" -3d.appearance light
    sleep 5;   shot "64-light-pet-$pet"
  done
  launch whoop-pets-end -hp3dRoute pets -hp3dScrollEnd YES -3d.appearance light
  sleep 3;   shot 65-light-pets-end
fi
fi   # not only the Diary

xcrun simctl terminate "$UDID" "$BUNDLE" >/dev/null 2>&1
wait   # the last launch's console
xcrun simctl status_bar "$UDID" clear
xcrun simctl shutdown "$UDID"
for f in "$OUT"/console-*.log; do echo "== $(basename "$f")"; grep "\[pet\]" "$f"; done
echo "done; simulator shut down"
