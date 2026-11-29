#!/usr/bin/env bash
# tablet-watch — has the phone moved under the tablet work? (plan Step 15)
#
# WHY THIS EXISTS. Step 15 builds the tablet and iPad version as a lane beside
# the main work — the owner, 2026-11-29: "un plan contenido en el cual podamos
# progresar de manera independiente". Every other lane keeps changing the
# phone's screens, and none of them is asked to think about tablets: that is
# what keeps the lane independent. So the lane has to notice by itself when a
# screen it has looked at, ruled on, or laid out for a tablet changed under it
# ("que detecte si algún elemento core cambió").
#
# HOW. `docs/checks/tablet-watch.tsv` names each SURFACE (a group of screens and
# the parts they draw with), the commit at which the tablet work last looked at
# it (`seen`), and what in the lane depends on it (`rests on`). A surface has
# MOVED when its files at the target differ from its files at `seen`. That is a
# comparison of CONTENT, not of history, so the lane's own merge never reports
# itself, and a change made and undone elsewhere reports nothing. It also says
# when a path matches no file (a rename made the map blind: GONE) and when a
# screen or a part is in no surface at all (a new screen: UNWATCHED).
#
# WHAT IT DOES NOT DO. It cannot say whether a change matters on a tablet — a
# session reads the diff and decides (the handbook's Tablet Prompt). ⚠️ It does
# not run in CI against the real map, on purpose: a red there would stop the
# other lanes over a tablet concern, which is the coupling the lane exists to
# avoid. CI runs its falsifier only (`tablet-watch-falsify.sh`), which builds a
# repository of its own and never reads this one's history.
#
# Run:   bash docs/checks/tablet-watch.sh                      # against HEAD
#        bash docs/checks/tablet-watch.sh --against origin/main
#        bash docs/checks/tablet-watch.sh --mark <surface> ...  # after looking
#        bash docs/checks/tablet-watch.sh --mark-all
#        bash docs/checks/tablet-watch.sh --map <file>        # another map
# Exit:  0 nothing moved, nothing blind, nothing unwatched
#        1 something moved, went blind or is unwatched — reconcile it
#        2 the map, a commit or the arguments cannot be read
#
# ⚠️ macOS ships bash 3.2: no associative arrays, no `mapfile`, and an empty
# array under `set -u` is an unbound variable — so MARKS is read only in
# --mark mode, where the argument loop has put one name in it at least.
# ⚠️ GIT_LITERAL_PATHSPECS: Expo Router's files are named `[id].tsx`, and as a
# glob `[id]` means "i or d". Every path in the map is literal.

set -uo pipefail
export GIT_LITERAL_PATHSPECS=1

ROOT="$(git rev-parse --show-toplevel 2>/dev/null)" || { echo "FAIL: not inside a git repository"; exit 2; }
cd "$ROOT" || exit 2

MAP="docs/checks/tablet-watch.tsv"
AGAINST="HEAD"
MODE="report"
MARKS=()

usage() { sed -n '28,35p' "$0"; }

while [ $# -gt 0 ]; do
  case "$1" in
    --map)      [ $# -ge 2 ] || { usage; exit 2; }; MAP="$2"; shift 2 ;;
    --against)  [ $# -ge 2 ] || { usage; exit 2; }; AGAINST="$2"; shift 2 ;;
    --mark-all) MODE="mark-all"; shift ;;
    --mark)     MODE="mark"; shift
                while [ $# -gt 0 ] && [ "${1#--}" = "$1" ]; do MARKS+=("$1"); shift; done
                [ ${#MARKS[@]} -gt 0 ] || { echo "FAIL: --mark needs at least one surface"; exit 2; } ;;
    -h|--help)  usage; exit 0 ;;
    *)          echo "FAIL: unknown argument '$1'"; usage; exit 2 ;;
  esac
done

[ -r "$MAP" ] || { echo "FAIL: cannot read the map $MAP"; exit 2; }

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

# The map's rows, without comments or blank lines: surface<TAB>seen<TAB>rests on<TAB>paths
grep -v '^#' "$MAP" | grep -v '^@' | grep -v '^[[:space:]]*$' > "$TMP/rows"
UNIVERSE="$(grep '^@universe' "$MAP" | head -1 | cut -f2-)"

bad_rows=0
while IFS= read -r line; do
  n="$(awk -F'\t' '{print NF}' <<< "$line")"
  if [ "$n" -ne 4 ]; then
    echo "FAIL: a map row has $n tab-separated fields, not 4: $line"
    bad_rows=$((bad_rows+1))
  fi
done < "$TMP/rows"
[ "$bad_rows" -eq 0 ] || exit 2
[ -s "$TMP/rows" ] || { echo "FAIL: the map $MAP names no surface"; exit 2; }

# ---------------------------------------------------------------- mark mode
if [ "$MODE" != "report" ]; then
  SHA="$(git rev-parse --short=12 HEAD)" || exit 2
  : > "$TMP/marked"
  while IFS=$'\t' read -r surface seen rests paths; do
    want=0
    if [ "$MODE" = "mark-all" ]; then want=1; else
      for m in "${MARKS[@]}"; do [ "$m" = "$surface" ] && want=1; done
    fi
    [ "$want" -eq 1 ] || continue
    read -r -a P <<< "$paths"
    # ⚠️ Marking records "the tablet work has looked at this surface AS IT IS AT
    # HEAD". A change not yet committed is not at HEAD, so it would be marked
    # as looked at without ever being committed with the look.
    if ! git diff --quiet HEAD -- "${P[@]}" || ! git diff --cached --quiet HEAD -- "${P[@]}" \
       || [ -n "$(git ls-files --others --exclude-standard -- "${P[@]}")" ]; then
      echo "FAIL: $surface has changes that are not committed — commit them, then mark"
      exit 2
    fi
    echo "$surface" >> "$TMP/marked"
  done < "$TMP/rows"
  if [ "$MODE" = "mark" ]; then
    for m in "${MARKS[@]}"; do
      grep -qxF "$m" "$TMP/marked" || { echo "FAIL: no surface called '$m' in $MAP"; exit 2; }
    done
  fi
  awk -F'\t' -v OFS='\t' -v sha="$SHA" -v list="$TMP/marked" '
    BEGIN { while ((getline s < list) > 0) want[s] = 1 }
    /^#/ || /^@/ || /^[[:space:]]*$/ { print; next }
    ($1 in want) { $2 = sha }
    { print }' "$MAP" > "$TMP/map" && cat "$TMP/map" > "$MAP"
  while IFS= read -r s; do echo "  marked  $s  at $SHA"; done < "$TMP/marked"
  echo "Commit $MAP with the change that reconciled them."
  exit 0
fi

# -------------------------------------------------------------- report mode
T="$(git rev-parse --verify -q "${AGAINST}^{commit}")" || { echo "FAIL: '$AGAINST' is not a commit here"; exit 2; }
TS="$(git rev-parse --short=12 "$T")"

echo "tablet-watch — has the phone moved under the tablet work? (against $AGAINST, $TS)"
echo

moved=0; gone=0; unread=0; total=0
: > "$TMP/covered"
while IFS=$'\t' read -r surface seen rests paths; do
  total=$((total+1))
  read -r -a P <<< "$paths"
  if ! S="$(git rev-parse --verify -q "${seen}^{commit}")"; then
    printf '  UNREAD  %-20s seen %s is not a commit in this clone (git fetch? a squashed branch? re-mark from main)\n' "$surface" "$seen"
    unread=$((unread+1)); continue
  fi
  git ls-tree -r --name-only "$T" -- "${P[@]}" >> "$TMP/covered"
  for p in "${P[@]}"; do
    if [ -z "$(git ls-tree -r --name-only "$T" -- "$p" | head -1)" ]; then
      printf '  GONE    %-20s %s matches no file at %s — renamed or deleted? fix its row in the map\n' "$surface" "$p" "$TS"
      gone=$((gone+1))
    fi
  done
  if git diff --quiet "$S" "$T" -- "${P[@]}"; then
    printf '  ok      %-20s unchanged since %s (rests on: %s)\n' "$surface" "$seen" "$rests"
    continue
  fi
  moved=$((moved+1))
  nf="$(git diff --name-only "$S" "$T" -- "${P[@]}" | wc -l | tr -d ' ')"
  printf '  MOVED   %-20s since %s — %s file(s) (rests on: %s)\n' "$surface" "$seen" "$nf" "$rests"
  if git merge-base --is-ancestor "$S" "$T"; then
    git log --no-merges --format='%h %ad %s' --date=short "$S..$T" -- "${P[@]}" \
      | head -6 | cut -c1-110 | sed 's/^/            /'
    nc="$(git log --no-merges --format=%h "$S..$T" -- "${P[@]}" | wc -l | tr -d ' ')"
    [ "$nc" -gt 6 ] && echo "            … and $((nc-6)) more commit(s)"
  else
    echo "            ($seen is not an ancestor of $TS: compared by content only)"
  fi
  git diff --name-only "$S" "$T" -- "${P[@]}" | head -4 | sed 's/^/            · /'
  [ "$nf" -gt 4 ] && echo "            · … and $((nf-4)) more file(s)"
  echo "            see: git diff $seen $TS -- $paths" | cut -c1-200
done < "$TMP/rows"

unwatched=0
if [ -n "$UNIVERSE" ]; then
  read -r -a U <<< "$UNIVERSE"
  git ls-tree -r --name-only "$T" -- "${U[@]}" | sort -u > "$TMP/universe"
  sort -u "$TMP/covered" > "$TMP/covered.sorted"
  comm -23 "$TMP/universe" "$TMP/covered.sorted" > "$TMP/unwatched"
  unwatched="$(wc -l < "$TMP/unwatched" | tr -d ' ')"
  if [ "$unwatched" -gt 0 ]; then
    echo
    head -10 "$TMP/unwatched" | sed 's/^/  UNWATCHED  /; s/$/ — in no surface: add it to one/'
    [ "$unwatched" -gt 10 ] && echo "  … and $((unwatched-10)) more"
  fi
fi

echo
echo "$moved of $total surface(s) moved; $gone path(s) gone; $unwatched file(s) unwatched; $unread unreadable."
if [ "$unread" -gt 0 ]; then exit 2; fi
if [ "$moved" -gt 0 ] || [ "$gone" -gt 0 ] || [ "$unwatched" -gt 0 ]; then
  echo "Reconcile each (the handbook's Tablet Prompt), then: bash docs/checks/tablet-watch.sh --mark <surface> ..."
  exit 1
fi
echo "Nothing moved under the tablet work."
exit 0
