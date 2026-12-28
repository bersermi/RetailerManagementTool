#!/usr/bin/env bash
# 137-orders-contract — does Wera Cocina read her orders, and move them, by the names the database answers?
#
# WHY THIS EXISTS. `cocina/src/api/pedidos.ts` is the app's claim about `0114`: its functions, their
# arguments and some forty keys at three levels. A misspelt argument is a 404 from PostgREST, and a key read
# under another name is a list the app drops whole. The typecheck and the suite pass over each one.
#
# WHAT IT ASSERTS, over HTTP against a real GoTrue and PostgREST. ⚠️ THE APP'S OWN FILE IS RUN, not its
# names retyped (`lib/137-orders-contract.mjs`; it imports nothing, and Node 22 reads its types):
#   1. No order yet: read, empty and offered.
#   2. One with every field, and one with a dish alone, come back as they were taken.
#   3. Each step is answered as the app reads it; a tap made earlier and sent later moves nothing.
#   4. The day before, asked by its own argument, holds neither.
#   5. An order that is not hers is refused with the words the queue takes as final; a neighbour and a
#      signed-out caller read nothing.
#   6. Cards 140 to 143: a sale, a payment and a cancel by the app's own calls, each sent twice counted once; what is still
#      to charge, read before and after the cancel.
#   7. What delivering costs: taken with the order, then said again, each sent twice counted once.
#   8. Wera's switch off: she still reads hers, told they are not offered, and still hands one over.
#
# ⚠️ WHAT IT DOES NOT ASSERT: who may do what, midnight, refunds and discounts (`supabase/tests/0114_…` to `0118_…`).
# ⚠️ IT TURNS WERA'S SWITCH `pedidos` ON AND OFF, and back to what it was. ⚠️ TWO ACCOUNTS A RUN.
#
# Run:  supabase start && supabase db reset && bash docs/checks/137-orders-contract.sh
# With: $1 another `pedidos.ts` — how the falsifier points it at a broken copy.
# Exit: 0 every assertion holds; 1 otherwise.

set -uo pipefail

FILE="${1:-cocina/src/api/pedidos.ts}"
BODY="docs/checks/lib/137-orders-contract.mjs"
QUEUE="cocina/src/api/cola.ts"
for f in "$FILE" "$BODY" "$QUEUE"; do
  [[ -r "$f" ]] || { echo "FAIL: cannot read $f (run this from the repository root)"; exit 1; }
done
FINAL="$(sed -n 's|^export const NO_ES_SU_PEDIDO = /\(.*\)/;$|\1|p' "$QUEUE")"
[[ -n "$FINAL" ]] || { echo "FAIL: no NO_ES_SU_PEDIDO in $QUEUE"; exit 1; }

STATUS="$(supabase status -o env 2>/dev/null)"
API_URL="$(sed -n 's/^API_URL="\(.*\)"$/\1/p' <<< "$STATUS")"
KEY="$(sed -n 's/^PUBLISHABLE_KEY="\(.*\)"$/\1/p' <<< "$STATUS")"
[[ -n "$API_URL" && -n "$KEY" ]] || { echo "FAIL: no local Supabase. Run \`supabase start\` (and \`supabase db reset\`)"; exit 1; }
case "$KEY" in sb_secret_*|eyJ*) echo "FAIL: that is not a publishable key"; exit 1 ;; esac

switch() { # true | false -> what the switch then is
  supabase db query --local -o csv \
    "update servicio.feature_switch set is_on = $1, changed_at = now() where name = 'pedidos' returning is_on" 2>/dev/null | tail -1 | tr -d '\r'
}
WAS="$(supabase db query --local -o csv "select is_on from servicio.feature_switch where name = 'pedidos'" 2>/dev/null | tail -1 | tr -d '\r')"
[[ "$WAS" == true || "$WAS" == false ]] || { echo "FAIL: could not read Wera's switch for orders: '$WAS'"; exit 1; }
trap 'switch "$WAS" > /dev/null' EXIT

[[ "$(switch true)" == true ]] || { echo "FAIL: could not turn Wera's switch for orders on"; exit 1; }
OUT="$(node --no-warnings --experimental-strip-types "$BODY" "$FILE" "$API_URL" "$KEY" "$FINAL" on 2>&1)"; rc=$?
STATE="$(sed -n 's/^STATE //p' <<< "$OUT")"
grep -v '^STATE ' <<< "$OUT"
if (( rc != 0 )) || [[ -z "$STATE" ]]; then echo; echo "FAIL: her orders are not read and moved by the names the database answers."; exit 1; fi

[[ "$(switch false)" == false ]] || { echo "FAIL: could not turn Wera's switch for orders off"; exit 1; }
node --no-warnings --experimental-strip-types "$BODY" "$FILE" "$API_URL" "$KEY" "$FINAL" off "$STATE" || exit 1

echo
echo "every assertion held: her orders are read and moved by the names the database answers."
