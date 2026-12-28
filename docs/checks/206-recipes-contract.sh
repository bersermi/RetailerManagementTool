#!/usr/bin/env bash
# 206-recipes-contract — does Wera Cocina write and read what each dish takes by the names the database answers?
#
# WHY THIS EXISTS. `cocina/src/api/recetas.ts` is the app's claim about `0137`: two functions, their arguments and the keys of a
# recipe. A misspelt argument is a 404 or a 22023, and a key read under another name is a dish that looks as if it took nothing.
# The typecheck and the suite pass over each one.
#
# WHAT IT ASSERTS, over HTTP against a real GoTrue and PostgREST. ⚠️ THE APP'S OWN FILE IS RUN, not its names retyped
# (`lib/206-recipes-contract.mjs`; it imports nothing but types, and Node 22 reads them):
#   1. None yet: read, empty and offered.
#   2. Of a dish, a size and an option, saved in one go and read back: how much, in what, and one only named.
#   3. ⚠️ One saved whole takes off what is left out of it, and the others stay as they were.
#   4. ⚠️ A supply measured otherwise since then says so.
#   5. ⚠️ Sold with it, `insumos.ts` (card 207) reads what sales took, apart from what was made and cancelled, what is made with a
#      supply, and, of a later count, what sales had taken before it.
#   6. ⚠️ An offer says which dish of her menu each line is (`ofertaDelMenu.ts`, card 208, `0148`), and what a neighbour sets aside takes it off.
#   7. What left her menu is refused by the code the app knows; a measure that is not the supply's, a neighbour and a signed-out
#      caller are refused.
#
# ⚠️ WHAT IT DOES NOT ASSERT: every case of what a sale takes off (`supabase/tests/0137_…`).
# ⚠️ IT TURNS WERA'S SWITCHES `insumos`, `platillos` AND `pedidos` ON, and back to what they were. ⚠️ TWO ACCOUNTS A RUN.
#
# Run:  supabase start && supabase db reset && bash docs/checks/206-recipes-contract.sh
# With: $1 another `recetas.ts` — how the falsifier points it at a broken copy; $2 another `insumos.ts`; $3 another
#       `ofertaDelMenu.ts`.
# Exit: 0 every assertion holds; 1 otherwise.

set -uo pipefail

FILE="${1:-cocina/src/api/recetas.ts}"
SUPPLIES="${2:-cocina/src/api/insumos.ts}"
OFFER="${3:-cocina/src/api/ofertaDelMenu.ts}"
BODY="docs/checks/lib/206-recipes-contract.mjs"
for f in "$FILE" "$SUPPLIES" "$OFFER" "$BODY"; do
  [[ -r "$f" ]] || { echo "FAIL: cannot read $f (run this from the repository root)"; exit 1; }
done

STATUS="$(supabase status -o env 2>/dev/null)"
API_URL="$(sed -n 's/^API_URL="\(.*\)"$/\1/p' <<< "$STATUS")"
KEY="$(sed -n 's/^PUBLISHABLE_KEY="\(.*\)"$/\1/p' <<< "$STATUS")"
[[ -n "$API_URL" && -n "$KEY" ]] || { echo "FAIL: no local Supabase. Run \`supabase start\` (and \`supabase db reset\`)"; exit 1; }
case "$KEY" in sb_secret_*|eyJ*) echo "FAIL: that is not a publishable key"; exit 1 ;; esac

sql() { supabase db query --local -o csv "$1" 2>/dev/null | tail -1 | tr -d '\r'; }
WERE="$(sql "select string_agg(name, ',') from servicio.feature_switch where name in ('insumos', 'platillos', 'pedidos') and is_on")"
back() {
  local name
  for name in insumos platillos pedidos; do
    [[ ",$WERE," == *",$name,"* ]] || sql "update servicio.feature_switch set is_on = false where name = '$name' returning is_on" > /dev/null
  done
}
trap back EXIT
[[ "$(sql "with t as (update servicio.feature_switch set is_on = true where name in ('insumos', 'platillos', 'pedidos') returning is_on) select count(*) from t")" == 3 ]] || { echo "FAIL: could not turn Wera's switches on"; exit 1; }

if ! node --no-warnings --experimental-strip-types "$BODY" "$FILE" "$SUPPLIES" "$OFFER" "$API_URL" "$KEY" 2>&1; then
  echo; echo "FAIL: what each dish takes is not written and read by the names the database answers."; exit 1
fi
echo
echo "PASS: what each dish takes is written and read by the names the database answers."
