#!/usr/bin/env bash
# 127-dishes-contract — do Wera Cocina and the neighbours' app save and read her dishes by the names the database answers?
#
# WHY THIS EXISTS. `cocina/src/api/platillos.ts` is the app's claim about `0113`: three functions, their
# arguments, some thirty keys each way. PostgREST matches a function BY ITS ARGUMENTS' NAMES (a misspelt
# one is a 404), `save_dishes` refuses a key it does not know, and a key read under another name is an
# answer the app drops whole. The typecheck and the suite pass over each one.
#
# WHAT IT ASSERTS, over HTTP against a real GoTrue and PostgREST. ⚠️ THE APP'S OWN FILE IS RUN, not its
# names retyped (`lib/127-dishes-contract.mjs`; it imports nothing, and Node 22 reads its types):
#   1. An empty menu is read.
#   2. A category, a group, a dish with every field and one with a name and a price come back as sent.
#   3. The same save again moves nothing; an edit is kept; an older version is refused with `TD034`.
#   4. *Hoy ya no hay* of a dish, a size and an option.
#   5. A neighbour is sent only what is on sale, read by HER app's own file (card 132: `itacate/src/api/platillos.ts`),
#      every field of it, with no person, cost or version; she may neither read the kitchen's side nor save.
#   6. Signed out, nothing answers.
#   7. Wera's switch off: a save is `TD024`, she still reads hers, a neighbour is shown none.
#
# ⚠️ WHAT IT DOES NOT ASSERT: who may do what, midnight, two hundred dishes (`supabase/tests/0113_…`).
# ⚠️ IT TURNS WERA'S SWITCH `platillos` ON AND OFF, and back to what it was. ⚠️ TWO ACCOUNTS A RUN.
#
# Run:  supabase start && supabase db reset && bash docs/checks/127-dishes-contract.sh
# With: $1 another of Wera Cocina's `platillos.ts`, $2 another of the neighbours' app's — how the falsifier points it at
#       a broken copy.
# Exit: 0 every assertion holds; 1 otherwise.

set -uo pipefail

FILE="${1:-cocina/src/api/platillos.ts}"
THEIRS="${2:-itacate/src/api/platillos.ts}"
BODY="docs/checks/lib/127-dishes-contract.mjs"
for f in "$FILE" "$THEIRS" "$BODY"; do
  [[ -r "$f" ]] || { echo "FAIL: cannot read $f (run this from the repository root)"; exit 1; }
done

STATUS="$(supabase status -o env 2>/dev/null)"
API_URL="$(sed -n 's/^API_URL="\(.*\)"$/\1/p' <<< "$STATUS")"
KEY="$(sed -n 's/^PUBLISHABLE_KEY="\(.*\)"$/\1/p' <<< "$STATUS")"
[[ -n "$API_URL" && -n "$KEY" ]] || { echo "FAIL: no local Supabase. Run \`supabase start\` (and \`supabase db reset\`)"; exit 1; }
case "$KEY" in sb_secret_*|eyJ*) echo "FAIL: that is not a publishable key"; exit 1 ;; esac

switch() { # true | false -> what the switch then is
  supabase db query --local -o csv \
    "update servicio.feature_switch set is_on = $1, changed_at = now() where name = 'platillos' returning is_on" 2>/dev/null | tail -1 | tr -d '\r'
}
WAS="$(supabase db query --local -o csv "select is_on from servicio.feature_switch where name = 'platillos'" 2>/dev/null | tail -1 | tr -d '\r')"
[[ "$WAS" == true || "$WAS" == false ]] || { echo "FAIL: could not read Wera's switch for dishes: '$WAS'"; exit 1; }
trap 'switch "$WAS" > /dev/null' EXIT

[[ "$(switch true)" == true ]] || { echo "FAIL: could not turn Wera's switch for dishes on"; exit 1; }
OUT="$(node --no-warnings --experimental-strip-types "$BODY" "$FILE" "$THEIRS" "$API_URL" "$KEY" on 2>&1)"; rc=$?
STATE="$(sed -n 's/^STATE //p' <<< "$OUT")"
grep -v '^STATE ' <<< "$OUT"
if (( rc != 0 )) || [[ -z "$STATE" ]]; then echo; echo "FAIL: her dishes are not written and read by the names the database answers."; exit 1; fi

[[ "$(switch false)" == false ]] || { echo "FAIL: could not turn Wera's switch for dishes off"; exit 1; }
node --no-warnings --experimental-strip-types "$BODY" "$FILE" "$THEIRS" "$API_URL" "$KEY" off "$STATE" || exit 1

echo
echo "every assertion held: her dishes are written and read by the names the database answers."
