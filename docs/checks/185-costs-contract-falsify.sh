#!/usr/bin/env bash
# 185-costs-contract-falsify — can `185-costs-contract.sh` still fail, and for the reason it states?
#
# Each fixture breaks ONE claim in a copy of `costos.ts`, points the check at it, and requires red WITH
# THE SENTENCE that names it. The control, unedited, must be green.
#
# Run:  supabase start && supabase db reset && bash docs/checks/185-costs-contract-falsify.sh
# Exit: 0 every fixture behaved; 1 otherwise.

set -uo pipefail

CHECK="docs/checks/185-costs-contract.sh"
FILE="cocina/src/api/costos.ts"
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
run C1 red "supply_price answered 404" "s/SUPPLY_PRICES = 'supply_prices'/SUPPLY_PRICES = 'supply_price'/"
echo "C2  a day asked for under another name"
run C2 red "kitchen_margin answered 404" "s/p_from: desde/p_since: desde/"
echo "C3  ⚠️ what was paid read as pesos"
run C3 red "what was paid read" "s/Number(partes\\[1\\]) \\* 100/Number(partes[1])/"
echo "C4  ⚠️ a cost read under another key: it would never be known"
run C4 red "the app cannot read the answer" "s/siLoDice(d\\.cost, dinero)/siLoDice(d.costs, dinero)/"
echo "C5  ⚠️ what is known swapped for all of it"
run C5 red "what was sold read" "s/vendido: dinero(o\\.sold)/vendido: dinero(conocido.sold)/"
echo "C6  what has no price read as what is only named"
run C6 red "without a cost read" "s/lista(d\\.lacks)/lista(d.apart)/"
echo "C7  what is not in the cost never said"
run C7 red "a dish read" "s/aparte: lista(d\\.apart)\\.map(texto)/aparte: []/"
echo "C8  what was thrown away read as what was cancelled"
run C8 red "what was lost read" "s/perdido(o\\.thrown)/perdido(o.cancelled)/"
echo "C9  the refusal it hides for, another"
run C9 red "a neighbour answered" "s/NO_VE_LOS_NUMEROS = '42501'/NO_VE_LOS_NUMEROS = '42502'/"
echo
echo "$pass passed, $fail failed."
(( pass + fail == 10 )) || { echo "FAIL: only $((pass + fail)) fixtures ran, expected 10."; exit 1; }
(( fail == 0 )) || exit 1
echo "the costs' contract check can still fail, and fails for the stated reason."
