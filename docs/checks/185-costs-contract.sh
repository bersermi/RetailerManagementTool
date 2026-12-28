#!/usr/bin/env bash
# 185-costs-contract — does Wera Cocina read what a dish costs and leaves by the names the database answers?
#
# WHY THIS EXISTS. `cocina/src/api/costos.ts` is the app's claim about `0143`: two functions, their arguments and the keys of what they
# answer. A price read under another name looks as if she never bought it, and a cost under another name as if it were not known.
# The typecheck and the suite pass over each one.
#
# WHAT IT ASSERTS, over HTTP against a real GoTrue and PostgREST. ⚠️ THE APP'S OWN FILE IS RUN, not its names retyped
# (`lib/185-costs-contract.mjs`; it imports nothing but types, and Node 22 reads them):
#   1. Nothing bought nor sold: read, empty and offered.
#   2. What was last paid for a supply, as she wrote it.
#   3. ⚠️ What was sold, and beside it only what has its whole cost.
#   4. A dish of one size whole: how many, for how much, what it cost, and the supply its recipe only names.
#   5. ⚠️ With no recipe, or with no price of one supply, there is no cost, and it says which.
#   6. What was thrown away, at what it cost.
#   7. A neighbour is refused by the code the app hides it for, and a signed-out caller too.
#
# ⚠️ WHAT IT DOES NOT ASSERT: the day whose price counts, discounts, who of her team reads it (`supabase/tests/0143_…`), nor what the
# app works out by itself of today's cost (`cocina/test/costos.test.ts`).
# ⚠️ IT TURNS WERA'S SWITCHES `insumos`, `compras`, `platillos` AND `pedidos` ON, and back to what they were. ⚠️ TWO ACCOUNTS A RUN.
#
# Run:  supabase start && supabase db reset && bash docs/checks/185-costs-contract.sh
# With: $1 another `costos.ts` — how the falsifier points it at a broken copy.
# Exit: 0 every assertion holds; 1 otherwise.

set -uo pipefail

FILE="${1:-cocina/src/api/costos.ts}"
SUPPLIES="cocina/src/api/insumos.ts"
RECIPES="cocina/src/api/recetas.ts"
PURCHASES="cocina/src/api/compras.ts"
WASTE="cocina/src/api/merma.ts"
ORDERS="cocina/src/api/pedidos.ts"
BODY="docs/checks/lib/185-costs-contract.mjs"
for f in "$FILE" "$SUPPLIES" "$RECIPES" "$PURCHASES" "$WASTE" "$ORDERS" "$BODY"; do
  [[ -r "$f" ]] || { echo "FAIL: cannot read $f (run this from the repository root)"; exit 1; }
done

STATUS="$(supabase status -o env 2>/dev/null)"
API_URL="$(sed -n 's/^API_URL="\(.*\)"$/\1/p' <<< "$STATUS")"
KEY="$(sed -n 's/^PUBLISHABLE_KEY="\(.*\)"$/\1/p' <<< "$STATUS")"
[[ -n "$API_URL" && -n "$KEY" ]] || { echo "FAIL: no local Supabase. Run \`supabase start\` (and \`supabase db reset\`)"; exit 1; }
case "$KEY" in sb_secret_*|eyJ*) echo "FAIL: that is not a publishable key"; exit 1 ;; esac

sql() { supabase db query --local -o csv "$1" 2>/dev/null | tail -1 | tr -d '\r'; }
WERE="$(sql "select string_agg(name, ',') from servicio.feature_switch where name in ('insumos', 'compras', 'platillos', 'pedidos') and is_on")"
back() {
  local name
  for name in insumos compras platillos pedidos; do
    [[ ",$WERE," == *",$name,"* ]] || sql "update servicio.feature_switch set is_on = false where name = '$name' returning is_on" > /dev/null
  done
}
trap back EXIT
[[ "$(sql "with t as (update servicio.feature_switch set is_on = true where name in ('insumos', 'compras', 'platillos', 'pedidos') returning is_on) select count(*) from t")" == 4 ]] || { echo "FAIL: could not turn Wera's switches on"; exit 1; }

if ! node --no-warnings --experimental-strip-types "$BODY" "$FILE" "$SUPPLIES" "$RECIPES" "$PURCHASES" "$WASTE" "$ORDERS" "$API_URL" "$KEY" 2>&1; then
  echo; echo "FAIL: what a dish costs and leaves is not read by the names the database answers."; exit 1
fi
echo
echo "PASS: what a dish costs and leaves is read by the names the database answers."
