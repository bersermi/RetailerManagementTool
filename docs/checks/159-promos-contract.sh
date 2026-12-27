#!/usr/bin/env bash
# 159-promos-contract — does Wera Cocina make, charge and end what takes money off, by the names the database answers?
#
# WHY THIS EXISTS. `cocina/src/api/promos.ts` is the app's claim about `0127`: seven functions, their arguments and their
# keys; and `pedidos.ts` names what an order answers of its promotion. A misspelt argument is a 404 or a 22023, and a key
# read under another name is a discount the customer is not given. The typecheck and the suite pass over each one.
#
# WHAT IT ASSERTS, over HTTP against a real GoTrue and PostgREST. ⚠️ THE APP'S OWN FILES ARE RUN, not their names retyped
# (`lib/159-promos-contract.mjs`; they import nothing, and Node 22 reads their types):
#   1. Made by the app's own calls, each sent twice and written once, read back as she made them.
#   2. ⚠️ An order sold with one: the database takes off what the app draws, and says which. Taken off, it is whole again.
#   3. Ended, it goes last.
#   4. ⚠️ What a delivery's app keeps: said once, counted from the next order, corrected on one; not known, never nothing.
#   5. A neighbour and a signed-out caller read and change nothing.
#
# ⚠️ WHAT IT DOES NOT ASSERT: the sums, days and hours of each kind, posts and PINs (`supabase/tests/0127_…`).
# ⚠️ IT TURNS WERA'S SWITCHES `pedidos` AND `platillos` ON, and back to what they were. ⚠️ TWO ACCOUNTS A RUN.
#
# Run:  supabase start && supabase db reset && bash docs/checks/159-promos-contract.sh
# With: $1 another `promos.ts` — how the falsifier points it at a broken copy.
# Exit: 0 every assertion holds; 1 otherwise.

set -uo pipefail

FILE="${1:-cocina/src/api/promos.ts}"
ORDERS="cocina/src/api/pedidos.ts"
BODY="docs/checks/lib/159-promos-contract.mjs"
for f in "$FILE" "$ORDERS" "$BODY"; do
  [[ -r "$f" ]] || { echo "FAIL: cannot read $f (run this from the repository root)"; exit 1; }
done

STATUS="$(supabase status -o env 2>/dev/null)"
API_URL="$(sed -n 's/^API_URL="\(.*\)"$/\1/p' <<< "$STATUS")"
KEY="$(sed -n 's/^PUBLISHABLE_KEY="\(.*\)"$/\1/p' <<< "$STATUS")"
[[ -n "$API_URL" && -n "$KEY" ]] || { echo "FAIL: no local Supabase. Run \`supabase start\` (and \`supabase db reset\`)"; exit 1; }
case "$KEY" in sb_secret_*|eyJ*) echo "FAIL: that is not a publishable key"; exit 1 ;; esac

sql() { supabase db query --local -o csv "$1" 2>/dev/null | tail -1 | tr -d '\r'; }
WAS="$(sql "select string_agg(name, ' ') || ' .' from servicio.feature_switch where name in ('pedidos', 'platillos') and not is_on")"
back() { for s in $WAS; do sql "update servicio.feature_switch set is_on = false where name = '$s' and '$s' <> '.' returning is_on" > /dev/null; done; }
trap back EXIT
[[ "$(sql "with t as (update servicio.feature_switch set is_on = true where name in ('pedidos', 'platillos') returning is_on) select count(*) from t")" == 2 ]] || { echo "FAIL: could not turn Wera's two switches on"; exit 1; }

if ! node --no-warnings --experimental-strip-types "$BODY" "$FILE" "$ORDERS" "$API_URL" "$KEY" 2>&1; then
  echo; echo "FAIL: what takes money off is not made, charged or ended by the names the database answers."; exit 1
fi

echo
echo "PASS: what takes money off is made, charged and ended by the names the database answers."
