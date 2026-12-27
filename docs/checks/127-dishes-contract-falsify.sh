#!/usr/bin/env bash
# 127-dishes-contract-falsify — can `127-dishes-contract.sh` still fail, and for the reason it states?
#
# Each fixture breaks ONE claim in a copy of `platillos.ts`, points the check at it, and requires red WITH
# THE SENTENCE that names it. The control, unedited, must be green.
#
# Run:  supabase start && supabase db reset && bash docs/checks/127-dishes-contract-falsify.sh
# Exit: 0 every fixture behaved; 1 otherwise.

set -uo pipefail

CHECK="docs/checks/127-dishes-contract.sh"
FILE="cocina/src/api/platillos.ts"
for f in "$CHECK" "$FILE"; do
  [[ -r "$f" ]] || { echo "FAIL: run this from the repository root"; exit 1; }
done
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
pass=0
fail=0

THEIRS="itacate/src/api/platillos.ts"
run() { # name want phrase sed-program [their] — a fifth word breaks the neighbours' app's file instead
  local name="$1" want="$2" phrase="$3" program="$4" copy="$TMP/$1.ts" out rc got=red of="$FILE"
  [[ -n "${5:-}" ]] && of="$THEIRS"
  sed "$program" "$of" > "$copy"
  if [[ -n "$program" ]] && cmp -s "$copy" "$of"; then
    echo "  ✗ $name — THE MUTATION CHANGED NOTHING"; fail=$((fail+1)); return
  fi
  if [[ -n "${5:-}" ]]; then out="$(bash "$CHECK" "$FILE" "$copy" 2>&1)"; rc=$?; else out="$(bash "$CHECK" "$copy" 2>&1)"; rc=$?; fi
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
run C1 red "kitchen_dish answered 404" "s/KITCHEN_DISHES = 'kitchen_dishes'/KITCHEN_DISHES = 'kitchen_dish'/"
echo "C2  the save's changes under another name — PostgREST finds no function"
run C2 red "save_dishes answered 404" "s/^    p_changes: {/    p_menu: {/"
echo "C3  a price sent under a name the database does not know"
run C3 red "a dish has no precio" "s/^        price: p\.precio/        precio: p.precio/"
echo "C4  the day it is out read under another key — the whole menu unread"
run C4 red "the app cannot read the answer" "s/oNada(p\.out_on, dia)/oNada(p.no_hay, dia)/"
echo "C5  a dish's hours not sent — saved, and lost in silence"
run C5 red "a dish with everything came back" "/^        from_minute: p\.desde,/d;/^        to_minute: p\.hasta,/d"
echo "C6  the version never named — every edit would be told off"
run C6 red "save_dishes answered 400" "s/{ seen: version }/{}/"
echo "C7  another code for a change on another phone"
run C7 red "the app reads TD033" "s/CAMBIO_EN_OTRO = 'TD034'/CAMBIO_EN_OTRO = 'TD033'/"
echo "C8  when she tapped, under another name"
run C8 red "set_dish_out of a platillo answered 404" "s/, p_at: cuando/, p_when: cuando/"

echo "C9  the neighbours' app asks by another name"
run C9 red "dishes_of answered 404" "s/p_workspace_id: kitchenId/p_kitchen: kitchenId/" theirs
echo "C10 it reads whether there is any under another key — the whole menu unread"
run C10 red "the neighbours' app cannot read the answer" "s/siNo(p\.out)/siNo(p.out_today)/" theirs

echo
echo "$pass passed, $fail failed."
(( pass + fail == 11 )) || { echo "FAIL: only $((pass + fail)) fixtures ran, expected 11."; exit 1; }
(( fail == 0 )) || exit 1
echo "the dishes' contract check can still fail, and fails for the stated reason."
