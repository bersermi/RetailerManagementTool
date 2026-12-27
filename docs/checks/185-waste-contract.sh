#!/usr/bin/env bash
# 185-waste-contract — does Wera Cocina write and read what she throws away by the names the database answers?
#
# WHY THIS EXISTS. `cocina/src/api/merma.ts` is the app's claim about `0142`: three functions, their arguments and the keys of what
# was thrown away. A misspelt argument is a 404 or a 22023, and a quantity read under another name looks as if she had not said it.
# The typecheck and the suite pass over each one.
#
# WHAT IT ASSERTS, over HTTP against a real GoTrue and PostgREST. ⚠️ THE APP'S OWN FILE IS RUN, not its names retyped
# (`lib/185-waste-contract.mjs`; it imports nothing but types, and Node 22 reads them):
#   1. None yet: read, empty and offered.
#   2. A supply with its quantity, sent and read back; ⚠️ it is taken off what there is; sent twice, it is one.
#   3. ⚠️ A dish of one size takes off what it takes by its recipe.
#   4. ⚠️ With no quantity nothing is made up, and it says so.
#   5. Taken back, it stays, says so, and what it took is there again.
#   6. ⚠️ The page after thirty begins where the last one ended.
#   7. A neighbour and a signed-out caller are refused.
#
# ⚠️ WHAT IT DOES NOT ASSERT: who reads whose (`supabase/tests/0142_…`).
# ⚠️ IT TURNS WERA'S SWITCHES `insumos` AND `platillos` ON, and back to what they were. ⚠️ TWO ACCOUNTS A RUN.
#
# Run:  supabase start && supabase db reset && bash docs/checks/185-waste-contract.sh
# With: $1 another `merma.ts` — how the falsifier points it at a broken copy.
# Exit: 0 every assertion holds; 1 otherwise.

set -uo pipefail

FILE="${1:-cocina/src/api/merma.ts}"
SUPPLIES="cocina/src/api/insumos.ts"
RECIPES="cocina/src/api/recetas.ts"
BODY="docs/checks/lib/185-waste-contract.mjs"
for f in "$FILE" "$SUPPLIES" "$RECIPES" "$BODY"; do
  [[ -r "$f" ]] || { echo "FAIL: cannot read $f (run this from the repository root)"; exit 1; }
done

STATUS="$(supabase status -o env 2>/dev/null)"
API_URL="$(sed -n 's/^API_URL="\(.*\)"$/\1/p' <<< "$STATUS")"
KEY="$(sed -n 's/^PUBLISHABLE_KEY="\(.*\)"$/\1/p' <<< "$STATUS")"
[[ -n "$API_URL" && -n "$KEY" ]] || { echo "FAIL: no local Supabase. Run \`supabase start\` (and \`supabase db reset\`)"; exit 1; }
case "$KEY" in sb_secret_*|eyJ*) echo "FAIL: that is not a publishable key"; exit 1 ;; esac

sql() { supabase db query --local -o csv "$1" 2>/dev/null | tail -1 | tr -d '\r'; }
WERE="$(sql "select string_agg(name, ',') from servicio.feature_switch where name in ('insumos', 'platillos') and is_on")"
back() {
  local name
  for name in insumos platillos; do
    [[ ",$WERE," == *",$name,"* ]] || sql "update servicio.feature_switch set is_on = false where name = '$name' returning is_on" > /dev/null
  done
}
trap back EXIT
[[ "$(sql "with t as (update servicio.feature_switch set is_on = true where name in ('insumos', 'platillos') returning is_on) select count(*) from t")" == 2 ]] || { echo "FAIL: could not turn Wera's switches on"; exit 1; }

if ! node --no-warnings --experimental-strip-types "$BODY" "$FILE" "$SUPPLIES" "$RECIPES" "$API_URL" "$KEY" 2>&1; then
  echo; echo "FAIL: what she throws away is not written and read by the names the database answers."; exit 1
fi
echo
echo "PASS: what she throws away is written and read by the names the database answers."
