#!/usr/bin/env bash
# 226-places-contract — does Wera Cocina open and close her places, and say what each charges and has, by the names the database answers?
#
# WHY THIS EXISTS. `cocina/src/api/sucursales.ts` is the app's claim about `0144`, and `platillos.ts` about `0145`. A place read under
# another name is a kitchen with one place, where every sale goes to the first; a price read under another name is a dish charged at
# the menu's. The typecheck and the suite pass over each one.
#
# WHAT IT ASSERTS, over HTTP against a real GoTrue and PostgREST. ⚠️ THE APP'S OWN FILES ARE RUN, not their names retyped
# (`lib/226-places-contract.mjs`; they import nothing, and Node 22 reads their types):
#   1. One place, open. Another, sent twice, is one. The same name is not saved, and says why.
#   2. ⚠️ A price of its own, of a dish and of a size; the menu's stays; and back to it.
#   3. ⚠️ Out at that place, and not on the menu.
#   4. ⚠️ An order is of the place it says. With one to deliver a place is not closed; delivered, it is; the last one never.
#   5. A neighbour and a signed-out caller are refused.
#
# ⚠️ WHAT IT DOES NOT ASSERT: who works at which, what arrives late, two places read by a helper (`supabase/tests/0144_…`, `0145_…`).
# ⚠️ IT TURNS WERA'S SWITCHES `sucursales`, `platillos` AND `pedidos` ON, and back to what they were. ⚠️ TWO ACCOUNTS A RUN.
#
# Run:  supabase start && supabase db reset && bash docs/checks/226-places-contract.sh
# With: $1 another `sucursales.ts`, $2 another `platillos.ts`, $3 another `caja.ts` — how the falsifier points it at a broken copy.
# Exit: 0 every assertion holds; 1 otherwise.

set -uo pipefail

FILE="${1:-cocina/src/api/sucursales.ts}"
DISHES="${2:-cocina/src/api/platillos.ts}"
ORDERS="cocina/src/api/pedidos.ts"
TILL="${3:-cocina/src/api/caja.ts}"
BODY="docs/checks/lib/226-places-contract.mjs"
for f in "$FILE" "$DISHES" "$ORDERS" "$TILL" "$BODY"; do
  [[ -r "$f" ]] || { echo "FAIL: cannot read $f (run this from the repository root)"; exit 1; }
done

STATUS="$(supabase status -o env 2>/dev/null)"
API_URL="$(sed -n 's/^API_URL="\(.*\)"$/\1/p' <<< "$STATUS")"
KEY="$(sed -n 's/^PUBLISHABLE_KEY="\(.*\)"$/\1/p' <<< "$STATUS")"
[[ -n "$API_URL" && -n "$KEY" ]] || { echo "FAIL: no local Supabase. Run \`supabase start\` (and \`supabase db reset\`)"; exit 1; }
case "$KEY" in sb_secret_*|eyJ*) echo "FAIL: that is not a publishable key"; exit 1 ;; esac

sql() { supabase db query --local -o csv "$1" 2>/dev/null | tail -1 | tr -d '\r'; }
OFF="$(sql "select coalesce(string_agg(quote_literal(name), ','), '') from servicio.feature_switch where name in ('sucursales','platillos','pedidos','caja','numeros','compras','promociones') and not is_on" | tr -d '"')"
back() { [[ -z "$OFF" ]] || sql "update servicio.feature_switch set is_on = false where name in ($OFF) returning is_on" > /dev/null; }
trap back EXIT
[[ "$(sql "with t as (update servicio.feature_switch set is_on = true where name in ('sucursales','platillos','pedidos','caja','numeros','compras','promociones') returning is_on) select count(*) from t")" == 7 ]] || { echo "FAIL: could not turn Wera's switches on"; exit 1; }

if ! node --no-warnings --experimental-strip-types "$BODY" "$FILE" "$DISHES" "$ORDERS" "$TILL" "$API_URL" "$KEY" 2>&1; then
  echo; echo "FAIL: her places are not read, saved, priced and sold at by the names the database answers."; exit 1
fi
echo
echo "PASS: her places are read, saved, priced and sold at by the names the database answers."
