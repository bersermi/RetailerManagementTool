#!/usr/bin/env bash
# 133-choosing-contract — do both apps choose a guisado by the names the database answers?
#
# WHY THIS EXISTS. `cocina/src/api/guisados.ts` and `itacate/src/api/guisados.ts` are the apps' claims about
# `0123`: five functions, their arguments and the keys of their answers. PostgREST matches a function BY ITS
# ARGUMENTS' NAMES (a misspelt one is a 404), and a key read under another name is a dish that asks nothing.
# The typecheck and the suites pass over each one.
#
# WHAT IT ASSERTS, over HTTP against a real GoTrue and PostgREST. ⚠️ THE APPS' OWN FILES ARE RUN, not their
# names retyped (`lib/133-choosing-contract.mjs`; they import nothing, and Node 22 reads their types):
#   1. An offer that asks is published, and a neighbour reads what is asked and how many are left.
#   2. She reserves the last of one; her ticket and the kitchen's order both say which.
#   3. The next one is refused by the code the app reads.
#   4. Signed out nothing answers, and a neighbour never reads the kitchen's side.
#   5. Wera's switch off: publishing with choices is `TD024`, and nobody is asked.
#
# ⚠️ WHAT IT DOES NOT ASSERT: every rule (`supabase/tests/0123_…`), nor two at once (`133-last-of-a-choice.sh`).
# ⚠️ IT TURNS WERA'S SWITCH `guisados` ON AND OFF, and back to what it was. ⚠️ THREE ACCOUNTS A RUN.
#
# Run:  supabase start && supabase db reset && bash docs/checks/133-choosing-contract.sh
# With: $1 and $2 another copy of each file — how the falsifier points it at a broken one.
# Exit: 0 every assertion holds; 1 otherwise.

set -uo pipefail

COCINA="${1:-cocina/src/api/guisados.ts}"
VECINOS="${2:-itacate/src/api/guisados.ts}"
BODY="docs/checks/lib/133-choosing-contract.mjs"
for f in "$COCINA" "$VECINOS" "$BODY"; do
  [[ -r "$f" ]] || { echo "FAIL: cannot read $f (run this from the repository root)"; exit 1; }
done
# A type leaves nothing to run, so the choice's argument is read from the text.
ELECCION="$(sed -n '/^export interface ChoiceArgs {/,/^}/s/^  readonly \([a-z_]*\): string;$/\1/p' "$VECINOS")"
[[ -n "$ELECCION" ]] || { echo "FAIL: ChoiceArgs names no argument in $VECINOS"; exit 1; }

STATUS="$(supabase status -o env 2>/dev/null)"
API_URL="$(sed -n 's/^API_URL="\(.*\)"$/\1/p' <<< "$STATUS")"
KEY="$(sed -n 's/^PUBLISHABLE_KEY="\(.*\)"$/\1/p' <<< "$STATUS")"
[[ -n "$API_URL" && -n "$KEY" ]] || { echo "FAIL: no local Supabase. Run \`supabase start\` (and \`supabase db reset\`)"; exit 1; }
case "$KEY" in sb_secret_*|eyJ*) echo "FAIL: that is not a publishable key"; exit 1 ;; esac

switch() { # true | false -> what the switch then is
  supabase db query --local -o csv \
    "update servicio.feature_switch set is_on = $1, changed_at = now() where name = 'guisados' returning is_on" 2>/dev/null | tail -1 | tr -d '\r'
}
WAS="$(supabase db query --local -o csv "select is_on from servicio.feature_switch where name = 'guisados'" 2>/dev/null | tail -1 | tr -d '\r')"
[[ "$WAS" == true || "$WAS" == false ]] || { echo "FAIL: could not read Wera's switch for choosing: '$WAS'"; exit 1; }
trap 'switch "$WAS" > /dev/null' EXIT

corre() { node --no-warnings --experimental-strip-types "$BODY" "$COCINA" "$VECINOS" "$API_URL" "$KEY" "$@"; }
[[ "$(switch true)" == true ]] || { echo "FAIL: could not turn Wera's switch for choosing on"; exit 1; }
OUT="$(corre on "$ELECCION" 2>&1)"; rc=$?
STATE="$(sed -n 's/^STATE //p' <<< "$OUT")"
grep -v '^STATE ' <<< "$OUT"
if (( rc != 0 )) || [[ -z "$STATE" ]]; then echo; echo "FAIL: a guisado is not chosen by the names the database answers."; exit 1; fi

[[ "$(switch false)" == false ]] || { echo "FAIL: could not turn Wera's switch for choosing off"; exit 1; }
corre off "$STATE" || exit 1

echo
echo "every assertion held: both apps choose a guisado by the names the database answers."
