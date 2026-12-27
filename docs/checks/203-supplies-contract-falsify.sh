#!/usr/bin/env bash
# 203-supplies-contract-falsify — can `203-supplies-contract.sh` still fail, and for the reason it states?
#
# Each fixture breaks ONE claim in a copy of `insumos.ts`, points the check at it, and requires red WITH
# THE SENTENCE that names it. The control, unedited, must be green.
#
# Run:  supabase start && supabase db reset && bash docs/checks/203-supplies-contract-falsify.sh
# Exit: 0 every fixture behaved; 1 otherwise.

set -uo pipefail

CHECK="docs/checks/203-supplies-contract.sh"
FILE="cocina/src/api/insumos.ts"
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
echo "C1  the read of a misspelt function"
run C1 red "kitchen_supply answered 404" "s/KITCHEN_SUPPLIES = 'kitchen_supplies'/KITCHEN_SUPPLIES = 'kitchen_supply'/"
echo "C2  whether it is counted under another name"
run C2 red "save_supplies answered 400" "s/, by_quantity: i\\.porCantidad/, counted: i.porCantidad/"
echo "C3  the minimum never sent"
run C3 red "her list read" "s/minimum: m\\.minimo === null ? null : enTexto(m\\.minimo)/minimum: null/"
echo "C4  ⚠️ when it is sent said as when it was tapped: a phone with the wrong clock would decide"
run C4 red "a wrong clock read" "s/sent: ahora\\.toISOString()/sent: cuando.toISOString()/"
echo "C5  what it really came to read under another key"
run C5 red "below nothing read" "s/siLoDice(p\\.real, cantidad)/siLoDice(p.total, cantidad)/"
echo "C6  ⚠️ that it needs counting read under another key"
run C6 red "the app cannot read the answer" "s/siono(p\\.needs_count)/siono(p.uncounted)/"
echo "C7  how it stands read under another key"
run C7 red "poco read" "s/siLoDice(p\\.state, /siLoDice(p.status, /"
echo "C8  what there should have been read under another key"
run C8 red "what was said read" "s/siLoDice(k\\.expected, cantidad)/siLoDice(k.should, cantidad)/"
echo "C9  another code for a name already there"
run C9 red "the same name twice answered" "s/YA_HAY_UNO = 'TD042'/YA_HAY_UNO = 'TD041'/"
echo
echo "$pass passed, $fail failed."
(( pass + fail == 10 )) || { echo "FAIL: only $((pass + fail)) fixtures ran, expected 10."; exit 1; }
(( fail == 0 )) || exit 1
echo "the supplies' contract check can still fail, and fails for the stated reason."
