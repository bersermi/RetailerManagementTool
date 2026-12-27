#!/usr/bin/env bash
# 206-recipes-contract-falsify — can `206-recipes-contract.sh` still fail, and for the reason it states?
#
# Each fixture breaks ONE claim in a copy of `recetas.ts`, `insumos.ts` or `ofertaDelMenu.ts`, points the check at it, and requires red WITH
# THE SENTENCE that names it. The control, unedited, must be green.
#
# Run:  supabase start && supabase db reset && bash docs/checks/206-recipes-contract-falsify.sh
# Exit: 0 every fixture behaved; 1 otherwise.

set -uo pipefail

CHECK="docs/checks/206-recipes-contract.sh"
FILE="cocina/src/api/recetas.ts"
SUPPLIES="cocina/src/api/insumos.ts"
OFFER="cocina/src/api/ofertaDelMenu.ts"
for f in "$CHECK" "$FILE" "$SUPPLIES" "$OFFER"; do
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
  case "$from" in
    "$FILE") out="$(bash "$CHECK" "$copy" 2>&1)"; rc=$? ;;
    "$SUPPLIES") out="$(bash "$CHECK" "$FILE" "$copy" 2>&1)"; rc=$? ;;
    *) out="$(bash "$CHECK" "$FILE" "$SUPPLIES" "$copy" 2>&1)"; rc=$? ;;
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
run C0 green "" ""
echo "C1  the read of a misspelt function"
run C1 red "kitchen_recipe answered 404" "s/KITCHEN_RECIPES = 'kitchen_recipes'/KITCHEN_RECIPES = 'kitchen_recipe'/"
echo "C2  what it is of sent under another name"
run C2 red "save_recipes answered 400" "s/of: r\\.id,/target: r.id,/"
echo "C3  ⚠️ how much never sent: it would only be named"
run C3 red "what they take read" "s/l\\.cantidad === null/true/g"
echo "C4  ⚠️ that it is measured otherwise read under another key"
run C4 red "the app cannot read the answer" "s/siono(l\\.other_measure)/siono(l.stale)/"
echo "C5  ⚠️ that it is measured otherwise never said"
run C5 red "another measure read" "s/otraMedida: siono(l\\.other_measure)/otraMedida: false/"
echo "C6  how much read under another key"
run C6 red "the app cannot read the answer" "s/l\\.quantity/l.amount/g"
echo "C7  another code for what left her menu"
run C7 red "what is not in her menu answered" "s/YA_NO_ESTA_EN_EL_MENU = 'TD043'/YA_NO_ESTA_EN_EL_MENU = 'TD042'/"
echo "C8  ⚠️ what sales took read under another key: nothing would be said of it"
run C8 red "what sales took read" "s/siLoDice(p\\.sold/siLoDice(p.used/" "$SUPPLIES"
echo "C9  ⚠️ what is made with it read under another key"
run C9 red "what is made with it read" "s/i\\.used_in/i.uses/" "$SUPPLIES"
echo "C10 ⚠️ what sales had taken before a count"
run C10 red "the count after them read" "s/siLoDice(k\\.sold/siLoDice(k.used/" "$SUPPLIES"
echo "C11 ⚠️ which dish an offer is sent under another name: it would take nothing off"
run C11 red "which dish an offer is read" "s/dish_id: d\\.platillo/dish: d.platillo/" "$OFFER"
echo "C12 ⚠️ its size read under another key"
run C12 red "which dish an offer is read" "s/typeof o\\.size_id/typeof o.size/" "$OFFER"
echo "C13 its read of a misspelt function"
run C13 red "offer_dish answered 404" "s/OFFER_DISHES = 'offer_dishes'/OFFER_DISHES = 'offer_dish'/" "$OFFER"
echo
echo "$pass passed, $fail failed."
(( pass + fail == 14 )) || { echo "FAIL: only $((pass + fail)) fixtures ran, expected 14."; exit 1; }
(( fail == 0 )) || exit 1
echo "the recipes' contract check can still fail, and fails for the stated reason."
