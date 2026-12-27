#!/usr/bin/env bash
# 156-till-contract — does Wera Cocina open, move and count her till by the names the database answers?
#
# WHY THIS EXISTS. `cocina/src/api/caja.ts` is the app's claim about `0124`: four functions, their arguments and some
# thirty keys. A misspelt argument is a 404 or a 22023, and a key read under another name is a till the app drops whole, or
# a difference it says is not hers to see. The typecheck and the suite pass over each one.
#
# WHAT IT ASSERTS, over HTTP against a real GoTrue and PostgREST. ⚠️ THE APP'S OWN FILES ARE RUN, not their names retyped
# (`lib/156-till-contract.mjs`; they import nothing, and Node 22 reads their types):
#   1. None yet: read, empty and offered.
#   2. Opened, moved and counted by the app's own calls, each sent twice and written once, each at its own moment.
#   3. A sale in cash goes to the only one open; with two, to the one the phone says, and to none unsaid.
#   4. Closed, it squares; money moved after that is answered as not written.
#   5. A reason with a card's number, a till that is not hers, a neighbour and a signed-out caller are refused.
#   6. ⚠️ A helper counts blind: nothing she is answered says what should be there.
#
# ⚠️ WHAT IT DOES NOT ASSERT: posts and PINs, late charges, two phones at once (`supabase/tests/0124_…`).
# ⚠️ IT TURNS WERA'S SWITCHES `caja` AND `pedidos` ON, and back to what they were. ⚠️ TWO ACCOUNTS A RUN.
#
# Run:  supabase start && supabase db reset && bash docs/checks/156-till-contract.sh
# With: $1 another `caja.ts` — how the falsifier points it at a broken copy.
# Exit: 0 every assertion holds; 1 otherwise.

set -uo pipefail

FILE="${1:-cocina/src/api/caja.ts}"
ORDERS="cocina/src/api/pedidos.ts"
BODY="docs/checks/lib/156-till-contract.mjs"
QUEUE="cocina/src/api/cola.ts"
for f in "$FILE" "$ORDERS" "$BODY" "$QUEUE"; do
  [[ -r "$f" ]] || { echo "FAIL: cannot read $f (run this from the repository root)"; exit 1; }
done
FINAL="$(sed -n 's|^export const NO_ES_SU_CAJA = /\(.*\)/;$|\1|p' "$QUEUE")"
[[ -n "$FINAL" ]] || { echo "FAIL: no NO_ES_SU_CAJA in $QUEUE"; exit 1; }

STATUS="$(supabase status -o env 2>/dev/null)"
API_URL="$(sed -n 's/^API_URL="\(.*\)"$/\1/p' <<< "$STATUS")"
KEY="$(sed -n 's/^PUBLISHABLE_KEY="\(.*\)"$/\1/p' <<< "$STATUS")"
[[ -n "$API_URL" && -n "$KEY" ]] || { echo "FAIL: no local Supabase. Run \`supabase start\` (and \`supabase db reset\`)"; exit 1; }
case "$KEY" in sb_secret_*|eyJ*) echo "FAIL: that is not a publishable key"; exit 1 ;; esac

sql() { supabase db query --local -o csv "$1" 2>/dev/null | tail -1 | tr -d '\r'; }
WAS="$(sql "select string_agg(name, ' ') || ' .' from servicio.feature_switch where name in ('caja', 'pedidos') and not is_on")"
back() { for s in $WAS; do sql "update servicio.feature_switch set is_on = false where name = '$s' and '$s' <> '.' returning is_on" > /dev/null; done; }
trap back EXIT
[[ "$(sql "with t as (update servicio.feature_switch set is_on = true where name in ('caja', 'pedidos') returning is_on) select count(*) from t")" == 2 ]] || { echo "FAIL: could not turn Wera's two switches on"; exit 1; }

run() { node --no-warnings --experimental-strip-types "$BODY" "$FILE" "$ORDERS" "$API_URL" "$KEY" "$FINAL" "$@" 2>&1; }
OUT="$(run)"; rc=$?
STATE="$(sed -n 's/^STATE //p' <<< "$OUT")"
grep -v '^STATE ' <<< "$OUT"
if (( rc != 0 )) || [[ -z "$STATE" ]]; then echo; echo "FAIL: her till is not opened, moved and counted by the names the database answers."; exit 1; fi

ID="$(sed -n 's/.*"id":"\([0-9a-f-]*\)".*/\1/p' <<< "$STATE")"
KITCHEN="$(sed -n 's/.*"kitchen":"\([0-9a-f-]*\)".*/\1/p' <<< "$STATE")"
MADE="$(sql "with m as (insert into public.workspace_member (workspace_id, user_id, role, display_name) values ('$KITCHEN', '$ID', 'staff', 'Beto') returning id, workspace_id), p as (insert into public.member_location (member_id, location_id, workspace_id) select m.id, l.id, m.workspace_id from m join public.location l on l.workspace_id = m.workspace_id returning 1) select count(*) from p")"
[[ "$MADE" == 1 ]] || { echo "FAIL: could not make a helper: '$MADE'"; exit 1; }
run "$STATE" || { echo; echo "FAIL: a helper is told what should be in the till, or cannot count it."; exit 1; }

echo
echo "PASS: her till is opened, moved and counted by the names the database answers."
