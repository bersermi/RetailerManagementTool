#!/usr/bin/env bash
# 159-promos-contract-falsify — can `159-promos-contract.sh` still fail, and for the reason it states?
#
# Each fixture breaks ONE claim in a copy of `promos.ts`, points the check at it, and requires red WITH
# THE SENTENCE that names it. The control, unedited, must be green.
#
# Run:  supabase start && supabase db reset && bash docs/checks/159-promos-contract-falsify.sh
# Exit: 0 every fixture behaved; 1 otherwise.

set -uo pipefail

CHECK="docs/checks/159-promos-contract.sh"
FILE="cocina/src/api/promos.ts"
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
run C1 red "kitchen_promo answered 404" "s/KITCHEN_PROMOS = 'kitchen_promos'/KITCHEN_PROMOS = 'kitchen_promo'/"
echo "C2  what it takes off, sent under another name"
run C2 red "save_promo answered 400" "s/value: p\\.valor === null/amount: p.valor === null/"
echo "C3  ⚠️ pesos sent as centavos"
run C3 red "those made read" "s/p\\.tipo === 'pesos' ? pesos(p\\.valor) : String(p\\.valor)/String(p.valor)/"
echo "C4  its days read under another key: it would count every day"
run C4 red "those made read" "s/oNada(p\\.days,/oNada(p.weekdays,/"
echo "C5  one ended read as running: it would go on being taken off"
run C5 red "ended read" "s/p\\.ended === true/p.over === true/"
echo "C6  ⚠️ what an app keeps, not known, read as nothing"
run C6 red "what an app keeps read" "s/comision: oNada(p\\.fee, dinero)/comision: oNada(p.fee, dinero) ?? 0/"
echo "C7  a correction under another name"
run C7 red "correct_app_fee answered 404" "s/^  p_fee: centavos/  p_amount: centavos/"
echo
echo "$pass passed, $fail failed."
(( pass + fail == 8 )) || { echo "FAIL: only $((pass + fail)) fixtures ran, expected 8."; exit 1; }
(( fail == 0 )) || exit 1
echo "the promotions' contract check can still fail, and fails for the stated reason."
