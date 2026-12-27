#!/usr/bin/env bash
# 226-places-contract-falsify — can `226-places-contract.sh` still fail, and for the reason it states?
#
# Each fixture breaks ONE claim in a copy of `sucursales.ts`, `platillos.ts` or `caja.ts`, points the check at it, and requires red WITH
# THE SENTENCE that names it. The control, unedited, must be green.
#
# Run:  supabase start && supabase db reset && bash docs/checks/226-places-contract-falsify.sh
# Exit: 0 every fixture behaved; 1 otherwise.

set -uo pipefail

CHECK="docs/checks/226-places-contract.sh"
PLACES="cocina/src/api/sucursales.ts"
DISHES="cocina/src/api/platillos.ts"
TILL="cocina/src/api/caja.ts"
for f in "$CHECK" "$PLACES" "$DISHES" "$TILL"; do
  [[ -r "$f" ]] || { echo "FAIL: run this from the repository root"; exit 1; }
done
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
pass=0
fail=0

run() { # name file want phrase sed-program
  local name="$1" FILE="$2" want="$3" phrase="$4" program="$5" copy="$TMP/$1.ts" out rc got=red
  sed "$program" "$FILE" > "$copy"
  if [[ -n "$program" ]] && cmp -s "$copy" "$FILE"; then
    echo "  ✗ $name — THE MUTATION CHANGED NOTHING"; fail=$((fail+1)); return
  fi
  case "$FILE" in
    "$PLACES") out="$(bash "$CHECK" "$copy" 2>&1)"; rc=$? ;;
    "$DISHES") out="$(bash "$CHECK" "$PLACES" "$copy" 2>&1)"; rc=$? ;;
    *) out="$(bash "$CHECK" "$PLACES" "$DISHES" "$copy" 2>&1)"; rc=$? ;;
  esac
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
run C0 "$PLACES" green "" ""
echo "C1  ⚠️ the places read under another key: a kitchen with one place"
run C1 "$PLACES" red "the app cannot read the answer" "s/e\.places/e.locations/g"
echo "C2  whether she may change them read under another key"
run C2 "$PLACES" red "one place read" "s/e\.changes === true/e.edits === true/"
echo "C3  the name sent under another key"
run C3 "$PLACES" red "save_place answered 400" "s/{ name: algo/{ title: algo/"
echo "C4  why it was not saved read under another key"
run C4 "$PLACES" red "the same name twice read" "s/p === e\.why/p === e.reason/"
echo "C5  that it is closed read under another key"
run C5 "$PLACES" red "closing it read" "s/s\.closed_at/s.closed/g"
echo "C6  ⚠️ what each place says never read: its price would be the menu's"
run C6 "$DISHES" red "its own prices read" "s/m\.places/m.locations/g"
echo "C7  a price sent as a number of centavos"
run C7 "$DISHES" red "save_place_prices answered 400" "s/price: p\.precio === null ? null : pesosTexto(p\.precio)/price: p.precio/"
echo "C8  ⚠️ the place of what ran out never sent: it would be out everywhere"
run C8 "$DISHES" red "out at one place read" "s/{ p_location_id: lugar }/null/"
echo "C9  what ran out there read under another key"
run C9 "$DISHES" red "the app cannot read the answer" "s/noHay: oNada(d\.out_on, dia)/noHay: oNada(d.out, dia)/"
echo "C10 ⚠️ the place never asked for: the sales of one would be everybody's"
run C10 "$TILL" red "the sales of one place read" "s/\.\.\.(lugar === null ? null : { p_location_id: lugar }),//"
echo "C11 what each place took read under another key"
run C11 "$TILL" red "what each place took read" "s/o\.places/o.locations/g"
echo
echo "$pass passed, $fail failed."
(( pass + fail == 12 )) || { echo "FAIL: only $((pass + fail)) fixtures ran, expected 12."; exit 1; }
(( fail == 0 )) || exit 1
echo "the places' contract check can still fail, and fails for the stated reason."
