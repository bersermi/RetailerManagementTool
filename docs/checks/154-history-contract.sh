#!/usr/bin/env bash
# 154-history-contract — does Wera Cocina read who did what with the money by the names the database answers?
#
# WHY THIS EXISTS. `cocina/src/api/historial.ts` is the app's claim about `0125`: one function, its arguments and some twenty
# keys. A key read under another name is a line with nobody in it, or the whole list the app cannot read. The typecheck and
# the suite pass over each one.
#
# WHAT IT ASSERTS, over HTTP against a real GoTrue and PostgREST. ⚠️ THE APP'S OWN FILES ARE RUN, not their names retyped
# (`lib/154-history-contract.mjs`; they import nothing, and Node 22 reads their types):
#   1. Nothing done yet: read, and empty.
#   2. An order cancelled, a dish taken off, money given back, a discount, money out of a till and a count that is short, each
#      done by the app's own calls: six lines, the latest first, each with who, when, why, how much and its order.
#   3. It goes on from a line as the database wrote it; by person; and another day has none of it.
#   4. ⚠️ A helper, a neighbour and a signed-out caller read none of it.
#
# ⚠️ WHAT IT DOES NOT ASSERT: posts, PINs and permissions, and that nothing can be erased (`supabase/tests/0125_…`).
# ⚠️ IT TURNS WERA'S SWITCHES `caja` AND `pedidos` ON, and back to what they were. ⚠️ TWO ACCOUNTS A RUN.
#
# Run:  supabase start && supabase db reset && bash docs/checks/154-history-contract.sh
# With: $1 another `historial.ts` — how the falsifier points it at a broken copy.
# Exit: 0 every assertion holds; 1 otherwise.

set -uo pipefail

FILE="${1:-cocina/src/api/historial.ts}"
ORDERS="cocina/src/api/pedidos.ts"
TILL="cocina/src/api/caja.ts"
BODY="docs/checks/lib/154-history-contract.mjs"
for f in "$FILE" "$ORDERS" "$TILL" "$BODY"; do
  [[ -r "$f" ]] || { echo "FAIL: cannot read $f (run this from the repository root)"; exit 1; }
done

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

run() { node --no-warnings --experimental-strip-types "$BODY" "$FILE" "$ORDERS" "$TILL" "$API_URL" "$KEY" "$@" 2>&1; }
OUT="$(run)"; rc=$?
STATE="$(sed -n 's/^STATE //p' <<< "$OUT")"
grep -v '^STATE ' <<< "$OUT"
if (( rc != 0 )) || [[ -z "$STATE" ]]; then echo; echo "FAIL: who did what is not read by the names the database answers."; exit 1; fi

ID="$(sed -n 's/.*"id":"\([0-9a-f-]*\)".*/\1/p' <<< "$STATE")"
KITCHEN="$(sed -n 's/.*"kitchen":"\([0-9a-f-]*\)".*/\1/p' <<< "$STATE")"
MADE="$(sql "with m as (insert into public.workspace_member (workspace_id, user_id, role, display_name) values ('$KITCHEN', '$ID', 'staff', 'Beto') returning id, workspace_id), p as (insert into public.member_location (member_id, location_id, workspace_id) select m.id, l.id, m.workspace_id from m join public.location l on l.workspace_id = m.workspace_id returning 1) select count(*) from p")"
[[ "$MADE" == 1 ]] || { echo "FAIL: could not make a helper: '$MADE'"; exit 1; }
run "$STATE" || { echo; echo "FAIL: a helper reads who did what."; exit 1; }

echo
echo "PASS: who did what with the money is read by the names the database answers, by whoever runs the kitchen alone."
