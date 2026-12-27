#!/usr/bin/env bash
# 185-waste-contract-falsify — can `185-waste-contract.sh` still fail, and for the reason it states?
#
# Each fixture breaks ONE claim in a copy of `merma.ts`, points the check at it, and requires red WITH
# THE SENTENCE that names it. The control, unedited, must be green.
#
# Run:  supabase start && supabase db reset && bash docs/checks/185-waste-contract-falsify.sh
# Exit: 0 every fixture behaved; 1 otherwise.

set -uo pipefail

CHECK="docs/checks/185-waste-contract.sh"
FILE="cocina/src/api/merma.ts"
for f in "$CHECK" "$FILE"; do
  [[ -r "$f" ]] || { echo "FAIL: run this from the repository root"; exit 1; }
done
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
pass=0
fail=0

run() { # name want phrase sed-program
  local name="$1" want="$2" phrase="$3" program="$4" copy="$TMP/$1.ts" from="$FILE" out rc got=red
  sed "$program" "$from" > "$copy"
  if [[ -n "$program" ]] && cmp -s "$copy" "$from"; then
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
echo "C1  the read of a misspelt function"
run C1 red "kitchen_wastes answered 404" "s/KITCHEN_WASTE = 'kitchen_waste'/KITCHEN_WASTE = 'kitchen_wastes'/"
echo "C2  the size sent under another name"
run C2 red "save_waste answered 400" "s/{ size_id: m\\.tamano }/{ size: m.tamano }/"
echo "C3  ⚠️ how much never sent"
run C3 red "a supply with its quantity read" "s/\\.\\.\\.(m\\.cantidad === null.*/...null,/;s/\\.\\.\\.(m\\.unidad === null.*/...null,/"
echo "C4  ⚠️ how much read under another key: she would not have said it"
run C4 red "a supply with its quantity read" "s/siLoDice(m\\.quantity,/siLoDice(m.amount,/"
echo "C5  that it took something off read under another key"
run C5 red "the app cannot read the answer" "s/siono(m\\.took)/siono(m.taken)/"
echo "C6  what was taken back never said"
run C6 red "taken back read" "s/siLoDice(m\\.cancelled_at, momento)/siLoDice(m.undone_at, momento)/"
echo "C7  ⚠️ the page after never asked for from where the last one ended"
run C7 red "the pages read" "s/p_before: antesDe/p_before: null/"
echo "C8  that it is offered read under another key"
run C8 red "the app cannot read the answer" "s/siono(o\\.offered)/siono(o.on)/"
echo
echo "$pass passed, $fail failed."
(( pass + fail == 9 )) || { echo "FAIL: only $((pass + fail)) fixtures ran, expected 9."; exit 1; }
(( fail == 0 )) || exit 1
echo "the waste's contract check can still fail, and fails for the stated reason."
