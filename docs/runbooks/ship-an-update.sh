#!/usr/bin/env bash
# ============================================================================
# SHIP A JAVASCRIPT FIX TO THE PHONES, OVER THE AIR. Plan task `5R-b`.
#
# ADR-035 §2.11: a JS-only fix reaches a phone in under an hour, without App
# Store review and without a reinstall. This is the one command that does it.
#
#   bash docs/runbooks/ship-an-update.sh preview "Arregla el total del carrito"
#   bash docs/runbooks/ship-an-update.sh preview "…" --check    # refuses or says what it would do
#   bash docs/runbooks/ship-an-update.sh production "…" --only android   # one platform's phones only
#   bash docs/runbooks/ship-an-update.sh preview "…" --app cocina        # Wera Cocina's phones, not Wera's
#   bash docs/runbooks/ship-an-update.sh preview "…" --app itacate       # Itacate's test builds
#
# ⚠️ `--app cocina` (plan `10.4b-iii-a`, the first row that shipped Wera Cocina an
# update — `cocina/CLAUDE.md` asked that row to write this). The same steps in
# `cocina/`, against Wera Cocina's own EAS project, channels and builds: its
# runtime is its own fingerprint (`cocina/fingerprint.config.js`), computed here
# exactly as there. It needs the same three values in EAS's environment as Wera:
# the database's two and, since `10.4b-iv-b`, the support number its
# *¿Olvidaste tu contraseña?* opens — and, since `10.4g-i`, Google's two map keys,
# which the config hands its search through `extra` (the organization's
# variables, so they show in this project's listing too). `cocina/test/support.test.ts`
# holds this list to every `EXPO_PUBLIC_` value Wera Cocina's source reads and every
# variable its config hands to `extra`. Without the flag it is Wera, as it always was.
# Its rollback is the command below, run from `cocina/` instead of `app/`.
#
# ⚠️ `--app itacate` (plan `10.5-iii-a`, Itacate's first update — its sign-in): the
# same steps in `itacate/`, against Itacate's own EAS project, with Wera's three
# values — and, since `10.5-iv-a-i`, Google's two keys, which its config hands to
# her phone's questions to Google through `extra`, as Wera Cocina's does
# (`itacate/test/support.test.ts` holds the list to its source and its config).
# Until plan `10.5-iii-b` it refused `production`:
# Itacate's store version in Play's closed test shares its test build's runtime,
# and a store update would have handed his testers a sign-in with no *Eliminar mi
# cuenta* (Apple's 5.1.1(v), Play's deletion rule). Its way out is in the code
# since then, so `production` is refused only as any channel is — while EAS's
# `production` lacks one of the three values, which `set-itacate-sign-in.sh`
# copies there. ⚠️ Before the first one reaches his testers, Play Console holds
# Itacate's answers for an app with accounts (`store/cocina-itacate.md`, *Data
# safety — Itacate* and *App access*): an update passes no Google review.
#
# ⚠️ `--only ios|android` (2026-10-22, his ask: *"Can I rollout the version with
# your fixes for the Android testers?"* — while the iOS build sat in Apple's
# review). Without it an update goes to every platform that has a build on the
# channel, and a reviewer who opens the app twice would meet a different app
# from the one submitted. The other platform is left out and named, the way a
# platform with no matching build already is.
#
# ⚠️ `--ipa <file>` (2026-11-28, the day Apple approved Wera Tienda 1.2.0 (6)).
# That iPhone build was made ON THIS MAC (`eas build --local`, 2026-11-23: the free
# plan's iOS builds had run out), and a local build is not on EAS's `build:list` —
# so step 3 found no iPhone with this runtime and refused the update the plan had
# waited four days to send. With `--ipa`, an iPhone build missing from the list is
# read from the file instead: its `Expo.plist` (the channel it asks for updates on)
# and its `EXUpdates.bundle/fingerprint` (its runtime). It ships only when both
# match, as a build on the list would. Name the file that went to Apple — the plan
# records its SHA-256, and this prints the first eight characters of the one read:
#
#   bash docs/runbooks/ship-an-update.sh production "…" --only ios \
#     --ipa ~/RetailerToolDev/wera-builds/wera-tienda-1.2.0-ios.ipa
#
# Run it on `main`, after the fix has merged green. The phone downloads the
# update the next time Wera opens and RUNS it the time after that: close Wera
# completely (swipe it away) and open it again, twice.
#
# Measured 2026-10-10 (`5R-b-ii`), on a pilot Android: merge → seen on the phone
# in 4 min 43 s.
#
# ⚠️ IF AN UPDATE IS BAD, UNDO IT FIRST AND FIX IT AFTER. This sends every phone
# on the channel back to the version its install carried, with no CI and no
# build; seen on the same phone 1 min 55 s after it was sent. `<runtime>` is the
# one this script printed when it published:
#
#   (cd app && npx eas-cli update:roll-back-to-embedded --channel preview \
#     --platform android --runtime-version <runtime> --message "…" --non-interactive)
#
# Then revert the bad commit on `main`. The next update shipped from `main`
# replaces the rollback.
#
# ⚠️ IT REFUSES, AND PUBLISHES NOTHING, WHEN:
#   - the tree has uncommitted changes, or HEAD is not on origin/main. What
#     reaches a shop has passed CI, and an update names the commit it came from;
#   - EAS does not hold the three `EXPO_PUBLIC_` values for that environment.
#     `eas update --environment` sets `EXPO_NO_DOTENV=1`, so `app/.env.local` is
#     NOT read, and a bundle without the Supabase URL throws on the first launch;
#   - the channel is `production` and its environment holds `EXPO_PUBLIC_PILOT`
#     (plan `5P-d`). That value is what makes a bundle take the pilot's readings
#     (`app/src/lib/pilotFlag.ts`), and ADR-035 §5 keeps them out of the store
#     builds. It lives in EAS's `preview` environment only;
#   - no finished build on that channel has this tree's runtime, on either
#     platform. ⚠️ `eas update` publishes to a runtime no phone has and reports
#     success: measured in eas-cli 24.12.1's source, it prints the runtime and
#     never compares it with a build. The usual cause is a native dependency
#     added since the last build (build again first), or a hand edit inside
#     `node_modules` (run `npm ci` at the root) — see `app/fingerprint.config.js`.
# A platform with no matching build is left out and named; the others ship.
#
# ⚠️ IT CLEARS THE BUNDLER'S CACHE EVERY TIME (`--clear-cache`), AND THAT IS NOT
# OPTIONAL. Metro caches each file as it was transformed, with the `EXPO_PUBLIC_`
# values already written into it, and does not notice when a value changes.
# Measured 2026-10-13 (`5P-d`), three exports of one commit: with the cache kept,
# a bundle made with a new label and a new Supabase address carried the address
# of the export before it and no label. So without this a `production` update
# shipped after a `preview` one would carry preview's values, readings included,
# while EAS's `production` environment looked clean.
# ============================================================================
set -euo pipefail

channel="${1:-}"
message="${2:-}"
mode=""
only=""
app="app"
ipa=""

usage() {
  echo "usage: bash docs/runbooks/ship-an-update.sh <preview|production> \"<message>\" [--check] [--only ios|android] [--app cocina|itacate] [--ipa <file>]" >&2
  exit 2
}
[[ "$channel" == "preview" || "$channel" == "production" ]] || usage
[[ -n "$message" && "$message" != -* ]] || usage
shift 2
while [[ $# -gt 0 ]]; do
  case "$1" in
    --check) mode="--check" ;;
    --only) only="${2:-}"; shift ;;
    --app) app="${2:-}"; shift ;;
    --ipa) ipa="${2:-}"; [[ -n "$ipa" ]] || usage; shift ;;
    *) usage ;;
  esac
  shift
done
[[ -z "$only" || "$only" == "ios" || "$only" == "android" ]] || usage
# The file is named from where the command is typed; the script moves into the app's folder below.
if [[ -n "$ipa" ]]; then
  if [[ ! -f "$ipa" ]]; then
    echo "REFUSED: no build file at $ipa" >&2
    exit 1
  fi
  ipa="$(cd "$(dirname "$ipa")" && pwd)/$(basename "$ipa")"
fi

# What an iPhone build file carries: its runtime and the channel it asks for updates on,
# and the first eight characters of its SHA-256. Python's plistlib reads Apple's binary plist.
ipa_reads() {
  python3 -I - "$1" <<'PY'
import hashlib, plistlib, re, sys, zipfile
path = sys.argv[1]
try:
    z = zipfile.ZipFile(path)
except zipfile.BadZipFile:
    sys.exit("it is not a zip file, as an .ipa is")
def only(pattern):
    hits = [n for n in z.namelist() if re.fullmatch(pattern, n)]
    if len(hits) != 1:
        sys.exit("%d files match %s" % (len(hits), pattern))
    return hits[0]
expo = plistlib.loads(z.read(only(r"Payload/[^/]+\.app/Expo\.plist")))
runtime = expo.get("EXUpdatesRuntimeVersion", "")
if runtime == "file:fingerprint":
    runtime = z.read(only(r"Payload/[^/]+\.app/EXUpdates\.bundle/fingerprint")).decode().strip()
channel = (expo.get("EXUpdatesRequestHeaders") or {}).get("expo-channel-name", "")
with open(path, "rb") as f:
    sha = hashlib.sha256(f.read()).hexdigest()
print(runtime or "-", channel or "-", sha[:8])
PY
}

# Which app, the values its bundle cannot start without, and its name on a phone.
case "$app" in
  app)     label="Wera";        needed="EXPO_PUBLIC_SUPABASE_URL EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY EXPO_PUBLIC_SUPPORT_WHATSAPP" ;;
  cocina)  label="Wera Cocina"; needed="EXPO_PUBLIC_SUPABASE_URL EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY EXPO_PUBLIC_SUPPORT_WHATSAPP GOOGLE_MAPS_ANDROID_API_KEY GOOGLE_MAPS_IOS_API_KEY" ;;
  itacate) label="Itacate";     needed="EXPO_PUBLIC_SUPABASE_URL EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY EXPO_PUBLIC_SUPPORT_WHATSAPP GOOGLE_MAPS_ANDROID_API_KEY GOOGLE_MAPS_IOS_API_KEY" ;;
  *) usage ;;
esac

root="$(git rev-parse --show-toplevel)"
cd "$root/$app"
eas() { npx --yes eas-cli@24 "$@"; }

# --- 1. what is being shipped has passed CI --------------------------------
if [[ -n "$(git status --porcelain)" ]]; then
  echo "REFUSED: the tree has uncommitted changes. Commit, merge, and run this on main." >&2
  exit 1
fi
git fetch --quiet origin main
if ! git merge-base --is-ancestor HEAD origin/main; then
  echo "REFUSED: $(git rev-parse --short HEAD) is not on origin/main. Merge it green first." >&2
  exit 1
fi

# --- 2. the values the bundle is built from are on EAS ---------------------
# Every `eas` call is checked by hand: under `set -e` a failure inside `$( )`
# would end the script with no message.
if ! eas whoami >/dev/null 2>&1; then
  echo "REFUSED: this Mac is not logged in to Expo. Run: npx eas-cli login" >&2
  exit 1
fi
# ⚠️ `env:list` takes no `--non-interactive` (eas-cli 24.12.1): passing one fails
# every run, which is how the first version of this script refused everything.
if ! env_out="$(eas env:list --environment "$channel" --format short 2>&1)"; then
  echo "REFUSED: could not read EAS's '$channel' environment:" >&2
  echo "$env_out" >&2
  exit 1
fi
env_names="$(sed -E 's/\x1b\[[0-9;]*m//g' <<<"$env_out" | cut -d= -f1)"
for name in $needed; do
  if ! grep -qx "$name" <<<"$env_names"; then
    echo "REFUSED: EAS's '$channel' environment has no $name." >&2
    if [[ "$name" == GOOGLE_* ]]; then
      echo "  (cd $app && npx eas-cli env:set --scope account --environment $channel --name $name --value <value> --visibility sensitive)" >&2
    else
      echo "  (cd $app && npx eas-cli env:set --environment $channel --name $name --value <value> --visibility plaintext)" >&2
    fi
    exit 1
  fi
done

# --- 2b. the pilot's readings ride `preview`, and never a store build -------
pilot="$(sed -E 's/\x1b\[[0-9;]*m//g' <<<"$env_out" | sed -n 's/^EXPO_PUBLIC_PILOT=//p')"
if grep -qx "EXPO_PUBLIC_PILOT" <<<"$env_names"; then
  if [[ "$channel" == "production" ]]; then
    echo "REFUSED: EAS's 'production' environment holds EXPO_PUBLIC_PILOT, so this update would take the pilot's readings in a store build." >&2
    echo "  (cd $app && npx eas-cli env:delete production --variable-name EXPO_PUBLIC_PILOT --non-interactive)" >&2
    exit 1
  fi
  echo "  readings: ON — this update files the pilot's readings under \"$pilot\""
else
  echo "  readings: off — EAS's '$channel' environment has no EXPO_PUBLIC_PILOT"
fi

# --- 3. a phone on this channel can run it ---------------------------------
platforms=()
for platform in ios android; do
  if [[ -n "$only" && "$platform" != "$only" ]]; then
    echo "  $platform: left out — --only $only"
    continue
  fi
  if ! runtime="$(npx expo-updates fingerprint:generate --platform "$platform" 2>/dev/null \
      | node -e 'let s="";process.stdin.on("data",c=>s+=c).on("end",()=>console.log(JSON.parse(s).hash))')"; then
    echo "REFUSED: could not compute the $platform runtime (npx expo-updates fingerprint:generate)." >&2
    exit 1
  fi
  query=(build:list --channel "$channel" --platform "$platform" --status finished
         --runtime-version "$runtime" --limit 1 --json --non-interactive)
  if ! builds="$(eas "${query[@]}" 2>/dev/null)" \
     || ! count="$(node -e 'const a=JSON.parse(process.argv[1]);console.log(Array.isArray(a)?a.length:0)' "$builds" 2>/dev/null)"; then
    echo "REFUSED: could not list EAS builds. To see why: (cd $app && npx eas-cli ${query[*]})" >&2
    exit 1
  fi
  if [[ "$count" -gt 0 ]]; then
    echo "  $platform: runtime $runtime — a finished $channel build has it"
    platforms+=("$platform")
  elif [[ "$platform" == "ios" && -n "$ipa" ]]; then
    if ! read_out="$(ipa_reads "$ipa" 2>&1)"; then
      echo "REFUSED: could not read $ipa as an iPhone build: $read_out" >&2
      exit 1
    fi
    read -r ipa_runtime ipa_channel ipa_sha <<<"$read_out"
    if [[ "$ipa_runtime" == "$runtime" && "$ipa_channel" == "$channel" ]]; then
      echo "  ios: runtime $runtime — on no EAS build, but the build file $(basename "$ipa") (sha256 $ipa_sha) carries it on '$channel'"
      platforms+=("ios")
    else
      echo "  ios: runtime $runtime — NO finished $channel build has it, and $(basename "$ipa") (sha256 $ipa_sha) carries $ipa_runtime on '$ipa_channel'; left out"
    fi
  else
    echo "  $platform: runtime $runtime — NO finished $channel build has it; left out"
  fi
done
if [[ ${#platforms[@]} -eq 0 ]]; then
  echo "REFUSED: this update would reach no phone. See the header of this script for the two usual causes." >&2
  exit 1
fi
target="all"
[[ ${#platforms[@]} -eq 1 ]] && target="${platforms[0]}"

commit="$(git rev-parse --short HEAD)"
if [[ "$mode" == "--check" ]]; then
  echo "CHECK ONLY: would publish $commit to $label's '$channel' for $target — \"$message\""
  exit 0
fi

eas update --channel "$channel" --environment "$channel" --platform "$target" \
  --message "$message" --clear-cache --non-interactive
echo
echo "Published $commit to $label's '$channel' for $target. On the phone: open $label, close it completely, open it again."
