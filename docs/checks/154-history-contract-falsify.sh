#!/usr/bin/env bash
# 154-history-contract-falsify — can `154-history-contract.sh` still fail, and for the reason it states?
#
# Each fixture breaks ONE claim in a copy of `historial.ts`, points the check at it, and requires red WITH
# THE SENTENCE that names it. The control, unedited, must be green.
#
# Run:  supabase start && supabase db reset && bash docs/checks/154-history-contract-falsify.sh
# Exit: 0 every fixture behaved; 1 otherwise.

set -uo pipefail

CHECK="docs/checks/154-history-contract.sh"
FILE="cocina/src/api/historial.ts"
for f in "$CHECK" "$FILE"; do
  [[ -r "$f" ]] || { echo "FAIL: run this from the repository root"; exit 1; }
done
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
pass=0
fail=0

run() { # name want phrase sed-program
  local name="$1" want="$2" phrase="$3" program="$4" copy="$TMP/$1.ts" out rc got=red
  sed "$program" "$FILE" > "$copy"
  if [[ -n "$program" ]] && cmp -s "$copy" "$FILE"; then
    echo "  ✗ $name — THE MUTATION CHANGED NOTHING"; fail=$((fail+1)); return
  fi
  out="$(bash "$CHECK" "$copy" 2>&1)"; rc=$?
  (( rc == 0 )) && got=green
  if [[ "$got" != "$want" ]] || { [[ "$want" == red ]] && ! grep -qF "$phrase" <<< "$out"; }; then
    echo "  ✗ $name — wanted $want${phrase:+ with: $phrase}; got $got"
    grep FAIL <<< "$out" | head -3 | sed 's/^/        /'
    fail=$((fail+1)); return
  fi
  echo "  ✓ $name — $got"
  pass=$((pass+1))
}

echo "C0  the control, unedited"
run C0 green "" ""
echo "C1  a misspelt function"
run C1 red "kitchen_historia answered 404" "s/KITCHEN_HISTORY = 'kitchen_history'/KITCHEN_HISTORY = 'kitchen_historia'/"
echo "C2  the days under another name"
run C2 red "kitchen_history answered 404" "s/p_from: desde/p_since: desde/"
echo "C3  who did it read under another key: a line with nobody in it"
run C3 red "what was done read" "s/quien: dicho(h\\.by)/quien: dicho(h.who)/"
echo "C4  ⚠️ a count that is short, read as if it were over"
run C4 red "what was done read" "s/return partes\\[1\\] === '-' \&\& monto !== 0 ? -monto : monto/return monto/"
echo "C5  going on without saying from where: the same page for ever"
run C5 red "the page after read" "s/, \.\.\.(sigue === null ? null : { p_after: sigue })//"
echo "C6  the person asked for, never sent"
run C6 red "by person it read" "s/ \.\.\.(persona === null ? null : { p_person: persona }),//"
echo "C7  the order it belongs to read under another key"
run C7 red "the app cannot read the answer" "s/folio: texto(h\\.folio)/folio: texto(h.number)/"
echo
echo "$pass passed, $fail failed."
(( pass + fail == 8 )) || { echo "FAIL: only $((pass + fail)) fixtures ran, expected 8."; exit 1; }
(( fail == 0 )) || exit 1
echo "the history's contract check can still fail, and fails for the stated reason."
