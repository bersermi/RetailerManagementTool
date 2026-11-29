#!/usr/bin/env bash
# tablet-watch-falsify — can tablet-watch.sh still see the phone move? (plan Step 15)
#
# Each fixture builds a small repository of its own in a temporary folder — a
# screen with Expo Router's brackets and parentheses in its path, a shared part,
# a map — makes one thing happen in it, and asserts what the watch says and how
# it exits. It never reads this repository's history, so CI's shallow checkout
# and the other lanes' work cannot turn it red; only a change to the watch can.
#
#   F1  a map seen at HEAD, nothing changed           → ok, exit 0
#   F2  another lane edits a watched screen           → MOVED, its commit named, exit 1
#   F3  a new file inside a watched folder            → MOVED, exit 1
#   F4  a watched file renamed                        → GONE, exit 1
#   F4b a path the map names that never existed       → GONE alone still exits 1
#   F5  a new screen no surface names                 → UNWATCHED, exit 1
#   F6  --mark after looking                          → ok again, exit 0
#   F7  the lane's own branch, marked, merged          → ok on main (its own merge is not drift)
#   F8  another lane's change lands beside the lane's → MOVED after the merge
#   F9  `seen` is no commit                           → UNREAD, exit 2
#   F10 --mark with an uncommitted change             → refused, exit 2, map untouched
#   F11 `[id].tsx` is literal, not the glob "i or d"  → a change to `i.tsx` moves nothing
#   F12 another lane changes a screen and undoes it   → ok: content is compared, not history
#
# Run:  bash docs/checks/tablet-watch-falsify.sh
# Exit: 0 every fixture behaved; 1 otherwise, naming each.

set -uo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
WATCH="$HERE/tablet-watch.sh"
[ -r "$WATCH" ] || { echo "FAIL: cannot read $WATCH"; exit 1; }

BASE="$(mktemp -d)"
trap 'rm -rf "$BASE"' EXIT

fails=0; ran=0
pass() { ran=$((ran+1)); echo "  ok    $*"; }
flunk() { ran=$((ran+1)); fails=$((fails+1)); echo "FAIL: $*"; }

g() { git -c user.name=fixture -c user.email=fixture@example.invalid -c commit.gpgsign=false "$@"; }

# A fresh repository with two surfaces, each seen at its first commit.
fresh() {
  local d="$BASE/$1"
  mkdir -p "$d/docs/checks" "$d/app/src/app/(tabs)" "$d/app/src/app/producto" "$d/app/src/ui"
  cd "$d" || exit 1
  g init -q -b main 2>/dev/null || { g init -q && g checkout -q -b main; }
  cp "$WATCH" docs/checks/tablet-watch.sh
  echo 'vender v1' > 'app/src/app/(tabs)/vender.tsx'
  echo 'producto v1' > 'app/src/app/producto/[id].tsx'
  echo 'baldosa v1' > app/src/ui/Baldosa.tsx
  g add -A && g commit -q -m 'the phone as it is'
  local s; s="$(git rev-parse --short=12 HEAD)"
  {
    printf '# fixture map\n'
    printf '@universe\tapp/src/app app/src/ui\n'
    printf 'mostrador\t%s\tT1\tapp/src/app/(tabs)/vender.tsx app/src/ui\n' "$s"
    printf 'producto\t%s\tpage\tapp/src/app/producto/[id].tsx\n' "$s"
  } > docs/checks/tablet-watch.tsv
  g add -A && g commit -q -m 'the map'
}

run() { OUT="$(bash docs/checks/tablet-watch.sh "$@" 2>&1)"; RC=$?; }

# F1
fresh f1; run
if [ "$RC" -eq 0 ] && grep -q 'ok      mostrador' <<< "$OUT" && grep -q 'Nothing moved' <<< "$OUT"; then
  pass "F1 nothing changed: ok, exit 0"
else flunk "F1 expected exit 0 and 'ok', got $RC:"; echo "$OUT"; fi

# F2
fresh f2; echo 'vender v2' > 'app/src/app/(tabs)/vender.tsx'; g commit -qam '11.99: another lane redraws Vender'; run
if [ "$RC" -eq 1 ] && grep -q 'MOVED   mostrador' <<< "$OUT" && grep -q '11.99: another lane redraws Vender' <<< "$OUT" \
   && grep -q 'ok      producto' <<< "$OUT"; then
  pass "F2 a watched screen edited elsewhere: MOVED with its commit, the other surface ok, exit 1"
else flunk "F2 expected MOVED mostrador naming the commit, exit 1, got $RC:"; echo "$OUT"; fi

# F3
fresh f3; echo 'pad' > app/src/ui/Bascula.tsx; g add -A; g commit -qm 'a new part'; run
if [ "$RC" -eq 1 ] && grep -q 'MOVED   mostrador' <<< "$OUT"; then
  pass "F3 a new file in a watched folder: MOVED, exit 1"
else flunk "F3 expected MOVED mostrador, exit 1, got $RC:"; echo "$OUT"; fi

# F4
fresh f4; g mv 'app/src/app/(tabs)/vender.tsx' 'app/src/app/(tabs)/venta.tsx'; g commit -qm 'rename'; run
if [ "$RC" -eq 1 ] && grep -q 'GONE    mostrador .*vender.tsx matches no file' <<< "$OUT"; then
  pass "F4 a watched file renamed: GONE (the map went blind), exit 1"
else flunk "F4 expected GONE for vender.tsx, exit 1, got $RC:"; echo "$OUT"; fi

# F4b
fresh f4b; printf 'typo\t%s\tpage\tapp/src/app/nunca.tsx\n' "$(git rev-parse --short=12 HEAD)" >> docs/checks/tablet-watch.tsv
g commit -qam 'a path that never existed'; run
if [ "$RC" -eq 1 ] && grep -q 'GONE    typo' <<< "$OUT" && ! grep -q 'MOVED' <<< "$OUT"; then
  pass "F4b a path that never existed: GONE alone exits 1"
else flunk "F4b expected GONE typo with nothing MOVED, exit 1, got $RC:"; echo "$OUT"; fi

# F5
fresh f5; echo 'nueva' > app/src/app/nueva.tsx; g add -A; g commit -qm 'a new screen'; run
if [ "$RC" -eq 1 ] && grep -q 'UNWATCHED  app/src/app/nueva.tsx' <<< "$OUT" && grep -q 'ok      mostrador' <<< "$OUT"; then
  pass "F5 a screen in no surface: UNWATCHED, exit 1"
else flunk "F5 expected UNWATCHED nueva.tsx, exit 1, got $RC:"; echo "$OUT"; fi

# F6
fresh f6; echo 'vender v2' > 'app/src/app/(tabs)/vender.tsx'; g commit -qam 'another lane'
run --mark mostrador; mrc=$RC; g commit -qam 'looked: mark'; run
if [ "$mrc" -eq 0 ] && [ "$RC" -eq 0 ] && grep -q 'ok      mostrador' <<< "$OUT"; then
  pass "F6 --mark after looking: ok again, exit 0"
else flunk "F6 expected --mark 0 then exit 0, got $mrc then $RC:"; echo "$OUT"; fi

# F7
fresh f7; g checkout -qb 15.9-tablet
echo 'vender v1 + two panes' > 'app/src/app/(tabs)/vender.tsx'; g commit -qam '15.9: two panes'
run --mark mostrador; g commit -qam '15.9: mark'
g checkout -q main; g merge -q --no-ff -m 'Merge pull request #1 from 15.9-tablet' 15.9-tablet; run
if [ "$RC" -eq 0 ] && grep -q 'ok      mostrador' <<< "$OUT"; then
  pass "F7 the lane's own merge after its mark: ok on main, exit 0"
else flunk "F7 expected the lane's own merge to be ok, got $RC:"; echo "$OUT"; fi

# F8
fresh f8; g checkout -qb 15.9-tablet
echo 'vender v1 + two panes' > 'app/src/app/(tabs)/vender.tsx'; g commit -qam '15.9: two panes'
run --mark mostrador; g commit -qam '15.9: mark'
g checkout -q main; echo 'baldosa v2' > app/src/ui/Baldosa.tsx; g commit -qam '14.9: the tile changes'
g merge -q --no-ff -m 'Merge pull request #2 from 15.9-tablet' 15.9-tablet; run
if [ "$RC" -eq 1 ] && grep -q 'MOVED   mostrador' <<< "$OUT" && grep -q '14.9: the tile changes' <<< "$OUT" \
   && ! grep -q '15.9: two panes' <<< "$OUT" && ! grep -q 'Merge pull request' <<< "$OUT"; then
  pass "F8 another lane's change beside the lane's own: MOVED, only the other lane's commit named"
else flunk "F8 expected MOVED naming 14.9 and not 15.9, got $RC:"; echo "$OUT"; fi

# F9
fresh f9; sed 's/^\(producto\)\t[0-9a-f]*\t/\1\tdeadbeef0000\t/' docs/checks/tablet-watch.tsv > m && mv m docs/checks/tablet-watch.tsv
g commit -qam 'a bad seen'; run
if [ "$RC" -eq 2 ] && grep -q 'UNREAD  producto' <<< "$OUT"; then
  pass "F9 seen is no commit: UNREAD, exit 2"
else flunk "F9 expected UNREAD producto, exit 2, got $RC:"; echo "$OUT"; fi

# F10
fresh f10; before="$(cat docs/checks/tablet-watch.tsv)"; echo 'dirty' > app/src/ui/Baldosa.tsx; run --mark mostrador
if [ "$RC" -eq 2 ] && grep -q 'not committed' <<< "$OUT" && [ "$before" = "$(cat docs/checks/tablet-watch.tsv)" ]; then
  pass "F10 --mark with an uncommitted change: refused, map untouched, exit 2"
else flunk "F10 expected a refusal and an untouched map, got $RC:"; echo "$OUT"; fi

# F11
fresh f11; mkdir -p app/src/app/producto; echo 'i' > app/src/app/producto/i.tsx
printf 'otro\t%s\tpage\tapp/src/app/producto/i.tsx\n' "$(git rev-parse --short=12 HEAD)" >> docs/checks/tablet-watch.tsv
g add -A; g commit -qm 'i.tsx and its own surface'; run --mark-all; g commit -qam mark
echo 'i v2' > app/src/app/producto/i.tsx; g commit -qam 'only i.tsx changes'; run
if [ "$RC" -eq 1 ] && grep -q 'ok      producto' <<< "$OUT" && grep -q 'MOVED   otro' <<< "$OUT"; then
  pass "F11 [id].tsx read literally: i.tsx's change moves its own surface, not producto's"
else flunk "F11 expected producto ok and otro MOVED, got $RC:"; echo "$OUT"; fi

# F12
fresh f12; echo 'vender v2' > 'app/src/app/(tabs)/vender.tsx'; g commit -qam 'another lane tries something'
echo 'vender v1' > 'app/src/app/(tabs)/vender.tsx'; g commit -qam 'and undoes it'; run
if [ "$RC" -eq 0 ] && grep -q 'ok      mostrador' <<< "$OUT"; then
  pass "F12 a change made and undone elsewhere: ok, exit 0 (content, not history)"
else flunk "F12 expected ok after a change and its undoing, got $RC:"; echo "$OUT"; fi

echo
if [ "$fails" -eq 0 ]; then echo "all $ran fixtures behaved — tablet-watch.sh can still see the phone move."; exit 0; fi
echo "$fails of $ran fixtures misbehaved."; exit 1
