#!/usr/bin/env bash
# 203-supplies-contract — does Wera Cocina read, change, mark and count her supplies by the names the database answers?
#
# WHY THIS EXISTS. `cocina/src/api/insumos.ts` is the app's claim about `0131`: four functions, their arguments and some
# twenty keys. A misspelt argument is a 404 or a 22023, and a key read under another name is a list the app drops whole, or a
# supply that never says it needs counting. The typecheck and the suite pass over each one.
#
# WHAT IT ASSERTS, over HTTP against a real GoTrue and PostgREST. ⚠️ THE APP'S OWN FILE IS RUN, not its names retyped
# (`lib/203-supplies-contract.mjs`; it imports nothing, and Node 22 reads its types):
#   1. None yet: read, empty and offered.
#   2. Her list and its minimums, saved whole and read back; the same name twice is refused by the code the app knows.
#   3. Hay, poco, no hay; a count, what came in and what went out, each sent twice and written once.
#   4. ⚠️ What the phone draws while they wait (`cocina/src/lib/insumos.ts`' arithmetic) is not asked here; what the database answers is:
#      below nothing it reads 0, says what it came to, and asks for a count.
#   5. ⚠️ A phone two hours wrong still falls in its place: a count made before another and sent after it does not decide.
#   6. What was said of one, with what there should have been.
#   7. A supply that is not hers, a measure that is not its own, a neighbour and a signed-out caller are refused, the first two
#      by what the queue takes for the last word.
#
# ⚠️ WHAT IT DOES NOT ASSERT: helpers and posts, two places, quantity turned on and off (`supabase/tests/0131_…`).
# ⚠️ IT TURNS WERA'S SWITCH `insumos` ON, and back to what it was. ⚠️ TWO ACCOUNTS A RUN.
#
# Run:  supabase start && supabase db reset && bash docs/checks/203-supplies-contract.sh
# With: $1 another `insumos.ts` — how the falsifier points it at a broken copy.
# Exit: 0 every assertion holds; 1 otherwise.

set -uo pipefail

FILE="${1:-cocina/src/api/insumos.ts}"
BODY="docs/checks/lib/203-supplies-contract.mjs"
QUEUE="cocina/src/api/cola.ts"
for f in "$FILE" "$BODY" "$QUEUE"; do
  [[ -r "$f" ]] || { echo "FAIL: cannot read $f (run this from the repository root)"; exit 1; }
done
FINAL="$(sed -n 's|^export const NO_ES_SU_INSUMO = /\(.*\)/;$|\1|p' "$QUEUE")"
[[ -n "$FINAL" ]] || { echo "FAIL: no NO_ES_SU_INSUMO in $QUEUE"; exit 1; }

STATUS="$(supabase status -o env 2>/dev/null)"
API_URL="$(sed -n 's/^API_URL="\(.*\)"$/\1/p' <<< "$STATUS")"
KEY="$(sed -n 's/^PUBLISHABLE_KEY="\(.*\)"$/\1/p' <<< "$STATUS")"
[[ -n "$API_URL" && -n "$KEY" ]] || { echo "FAIL: no local Supabase. Run \`supabase start\` (and \`supabase db reset\`)"; exit 1; }
case "$KEY" in sb_secret_*|eyJ*) echo "FAIL: that is not a publishable key"; exit 1 ;; esac

sql() { supabase db query --local -o csv "$1" 2>/dev/null | tail -1 | tr -d '\r'; }
WAS="$(sql "select is_on from servicio.feature_switch where name = 'insumos'")"
back() { [[ "$WAS" == t || "$WAS" == true ]] || sql "update servicio.feature_switch set is_on = false where name = 'insumos' returning is_on" > /dev/null; }
trap back EXIT
[[ "$(sql "with t as (update servicio.feature_switch set is_on = true where name = 'insumos' returning is_on) select count(*) from t")" == 1 ]] || { echo "FAIL: could not turn Wera's switch on"; exit 1; }

if ! node --no-warnings --experimental-strip-types "$BODY" "$FILE" "$API_URL" "$KEY" "$FINAL" 2>&1; then
  echo; echo "FAIL: her supplies are not read, changed, marked and counted by the names the database answers."; exit 1
fi
echo
echo "PASS: her supplies are read, changed, marked and counted by the names the database answers."
