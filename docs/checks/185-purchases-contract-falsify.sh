#!/usr/bin/env bash
# 185-purchases-contract-falsify — can `185-purchases-contract.sh` still fail, and for the reason it states?
#
# Each fixture breaks ONE claim in a copy of `compras.ts` or of `insumos.ts`, points the check at it, and requires red WITH
# THE SENTENCE that names it. The control, unedited, must be green.
#
# Run:  supabase start && supabase db reset && bash docs/checks/185-purchases-contract-falsify.sh
# Exit: 0 every fixture behaved; 1 otherwise.

set -uo pipefail

CHECK="docs/checks/185-purchases-contract.sh"
FILE="cocina/src/api/compras.ts"
SUPPLIES="cocina/src/api/insumos.ts"
for f in "$CHECK" "$FILE" "$SUPPLIES"; do
  [[ -r "$f" ]] || { echo "FAIL: run this from the repository root"; exit 1; }
done
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
pass=0
fail=0

run() { # name want phrase sed-program [file]
  local name="$1" want="$2" phrase="$3" program="$4" copy="$TMP/$1.ts" from="${5:-$FILE}" out rc got=red
  sed "$program" "$from" > "$copy"
  if [[ -n "$program" ]] && cmp -s "$copy" "$from"; then
    echo "  ✗ $name — THE MUTATION CHANGED NOTHING"; fail=$((fail+1)); return
  fi
  if [[ "$from" == "$FILE" ]]; then out="$(bash "$CHECK" "$copy" 2>&1)"; rc=$?; else out="$(bash "$CHECK" "$FILE" "$copy" 2>&1)"; rc=$?; fi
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
run C1 red "kitchen_purchase answered 404" "s/KITCHEN_PURCHASES = 'kitchen_purchases'/KITCHEN_PURCHASES = 'kitchen_purchase'/"
echo "C2  the supplier sent under another name"
run C2 red "save_purchase answered 400" "s/{ supplier: c\\.proveedor }/{ from: c.proveedor }/"
echo "C3  ⚠️ what was paid for each never sent"
run C3 red "one with all of it read" "s/\\.\\.\\.(r\\.pagado === null ? null : { paid: enPesos(r\\.pagado) })/...null/"
echo "C4  ⚠️ the total read under another key: nobody would have said it"
run C4 red "one with all of it read" "s/siLoDice(c\\.total, pesos)/siLoDice(c.amount, pesos)/"
echo "C5  ⚠️ that the amounts are told to her read under another key"
run C5 red "one with all of it read" "s/'total' in c/'amount' in c/"
echo "C6  how many packs read under another key"
run C6 red "one with all of it read" "s/siLoDice(l\\.packs/siLoDice(l.boxes/"
echo "C7  what was taken back never said"
run C7 red "taken back read" "s/siLoDice(c\\.cancelled_at, momento)/siLoDice(c.undone_at, momento)/"
echo "C8  another code for a name another has"
run C8 red "a name another has answered" "s/YA_HAY_PROVEEDOR = 'TD042'/YA_HAY_PROVEEDOR = 'TD043'/"
echo "C9  ⚠️ the page after never asked for from where the last one ended"
run C9 red "the pages read" "s/p_before: antesDe/p_before: null/"
echo "C10 ⚠️ that they are offered read under another key: the screen would have no door"
run C10 red "that purchases are offered read false" "s/o\\.buys === true/o.purchases === true/" "$SUPPLIES"
echo
echo "$pass passed, $fail failed."
(( pass + fail == 11 )) || { echo "FAIL: only $((pass + fail)) fixtures ran, expected 11."; exit 1; }
(( fail == 0 )) || exit 1
echo "the purchases' contract check can still fail, and fails for the stated reason."
