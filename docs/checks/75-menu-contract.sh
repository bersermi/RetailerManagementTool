#!/usr/bin/env bash
# 75-menu-contract — do Wera Cocina and Itacate write and read a kitchen's menu by the names the
# database answers?
#
# WHY THIS EXISTS. `cocina/src/api/menu.ts` and `itacate/src/api/menu.ts` are the apps' claims about
# `0109` (card 75 of the board): three functions, their arguments, and the two keys of the answer they
# share. PostgREST matches a function BY ITS ARGUMENTS' NAMES, so a misspelt `p_` name is a 404; a
# misspelt key is a 200 the app reads as an answer it does not know, and no menu is drawn. The
# typecheck, the suites and the bundler all pass over each one.
#
# WHAT IT ASSERTS, over HTTP against a real GoTrue and PostgREST:
#   1. Both claims are read OUT OF the apps' files: nothing retyped.
#   2. Her kitchen with no menu, by Wera Cocina's names: the app's keys and nothing else, both null.
#   3. Her menu saved by Wera Cocina's names comes back as she wrote it, with a day.
#   4. A neighbour reads the same menu by Itacate's names, its keys and nothing else — and may not
#      write it, nor read it by the kitchen's side.
#   5. Wera's switch off: the neighbour's answer is empty, and a save is refused with the code the app
#      reads (`TD024`).
#   6. Removed by an empty text, it is gone for both.
#   7. Signed out, nothing is answered.
#
# ⚠️ WHAT IT DOES NOT ASSERT: the limit, the day's zone and who may write (`supabase/tests/0109_…`),
# or what a line of the text is read as (`itacate/test/menu.test.ts`).
#
# ⚠️ IT TURNS WERA'S SWITCH `menu` ON AND OFF as the database's owner, and back to what it was at the
# end. ⚠️ NO `mapfile`, NO `declare -A`: macOS ships bash 3.2. ⚠️ TWO ACCOUNTS A RUN: GoTrue allows 30
# sign-ups in 5 minutes, and the falsifier runs this eight times.
#
# Run:  supabase start && supabase db reset && bash docs/checks/75-menu-contract.sh
# With: $1 Wera Cocina's menu.ts, $2 Itacate's menu.ts — how the falsifier points it at a broken copy.
# Exit: 0 every assertion holds; 1 otherwise.

set -uo pipefail

COCINA_TS="${1:-cocina/src/api/menu.ts}"
ITACATE_TS="${2:-itacate/src/api/menu.ts}"
KITCHEN_TS="cocina/src/api/kitchen.ts"
SERVICIOS_TS="cocina/src/api/servicios.ts"
CREDENTIALS_TS="cocina/src/auth/credentials.ts"
for f in "$COCINA_TS" "$ITACATE_TS" "$KITCHEN_TS" "$SERVICIOS_TS" "$CREDENTIALS_TS"; do
  [[ -r "$f" ]] || { echo "FAIL: cannot read $f (run this from the repository root)"; exit 1; }
done

fails=0
ok()   { echo "  ok    $*"; }
fail() { echo "FAIL: $*"; fails=$((fails+1)); }

SCRATCH="$(mktemp -d)"
SWITCH_WAS=""
switch() { # true | false -> what the switch then is
  supabase db query --local -o csv \
    "update servicio.feature_switch set is_on = $1, changed_at = now() where name = 'menu' returning is_on" 2>/dev/null | tail -1 | tr -d '\r'
}
restore() {
  [[ -n "$SWITCH_WAS" ]] && switch "$SWITCH_WAS" > /dev/null
  rm -rf "$SCRATCH"
}
trap restore EXIT

# --- 1. the apps' own claim, read out of their source ----------------------
const() { sed -n "s/^export const $1 = '\([^']*\)';.*/\1/p" "$2" | head -1; }
fields_of() { # file interface prefix-regex — a key may be optional (`?:`)
  awk -v want="export interface $2 {" '$0==want{f=1;next} f&&/^}/{exit} f' "$1" \
    | sed -n "s/^ *readonly \($3[a-z_]*\)?\{0,1\}:.*/\1/p" | paste -sd, -
}

READ="$(const KITCHEN_MENU "$COCINA_TS")"
READ_ARGS="$(fields_of "$COCINA_TS" MenuArgs 'p_')"
SET="$(const SET_KITCHEN_MENU "$COCINA_TS")"
SET_ARGS="$(fields_of "$COCINA_TS" SetMenuArgs 'p_')"
KEYS="$(fields_of "$COCINA_TS" MenuRow '')"
OF="$(const MENU_OF "$ITACATE_TS")"
OF_ARGS="$(fields_of "$ITACATE_TS" MenuOfArgs 'p_')"
OF_KEYS="$(fields_of "$ITACATE_TS" MenuRow '')"
NOT_OFFERED="$(const NO_SE_OFRECE "$SERVICIOS_TS")"
ONBOARD="$(const ONBOARD_WORKSPACE "$KITCHEN_TS")"
ONBOARD_ARGS="$(fields_of "$KITCHEN_TS" OnboardArgs 'p_')"
KIND="$(const COCINA_KIND "$KITCHEN_TS")"
NAME_KEY="$(const FULL_NAME_KEY "$CREDENTIALS_TS")"

for pair in "KITCHEN_MENU:$READ" "MenuArgs:$READ_ARGS" "SET_KITCHEN_MENU:$SET" "SetMenuArgs:$SET_ARGS" \
            "MenuRow:$KEYS" "MENU_OF:$OF" "MenuOfArgs:$OF_ARGS" "Itacate's MenuRow:$OF_KEYS" \
            "NO_SE_OFRECE:$NOT_OFFERED" "ONBOARD_WORKSPACE:$ONBOARD" "OnboardArgs:$ONBOARD_ARGS" \
            "COCINA_KIND:$KIND" "FULL_NAME_KEY:$NAME_KEY"; do
  if [[ -z "${pair#*:}" ]]; then
    echo "FAIL: could not read ${pair%%:*} out of the apps' source"
    echo "      This check asserts the apps' own claim. Without it there is nothing to"
    echo "      assert, and a green here would be the vacuous kind."
    exit 1
  fi
done
ok "read from Wera Cocina: $READ($READ_ARGS) and $SET($SET_ARGS) → {$KEYS}, $NOT_OFFERED"
ok "read from Itacate: $OF($OF_ARGS) → {$OF_KEYS}"

# --- the local stack -------------------------------------------------------
STATUS="$(supabase status -o env 2>/dev/null)"
API_URL="$(sed -n 's/^API_URL="\(.*\)"$/\1/p' <<< "$STATUS")"
KEY="$(sed -n 's/^PUBLISHABLE_KEY="\(.*\)"$/\1/p' <<< "$STATUS")"
if [[ -z "$API_URL" || -z "$KEY" ]]; then
  echo "FAIL: no local Supabase. Run \`supabase start\` (and \`supabase db reset\`)"
  echo "      from the repository root — \`supabase status\` needs the project directory."
  exit 1
fi
# ⚠️ THE PUBLISHABLE KEY AND NEVER THE SECRET ONE, which bypasses RLS and every grant.
case "$KEY" in sb_secret_*|eyJ*) echo "FAIL: that is not a publishable key"; exit 1 ;; esac

TOKEN=""
api() { # method path [body] -> body, with the HTTP status on the last line
  local method="$1" path="$2" body="${3:-}" auth="${TOKEN:-}"
  if [[ -n "$auth" ]]; then auth="Authorization: Bearer $auth"; else auth="X-Empty: 1"; fi
  if [[ -n "$body" ]]; then
    curl -s -w $'\n%{http_code}' -X "$method" "$API_URL$path" \
      -H "apikey: $KEY" -H "$auth" -H 'Content-Type: application/json' -d "$body"
  else
    curl -s -w $'\n%{http_code}' -X "$method" "$API_URL$path" -H "apikey: $KEY" -H "$auth"
  fi
}
by_names() { # names-csv json-value1 json-value2 ... -> a JSON object keyed by the APP's names
  python3 -c 'import json,sys; n=sys.argv[1].split(","); print(json.dumps(dict(zip(n,[json.loads(v) for v in sys.argv[2:]]))))' "$@"
}
body()   { sed '$d' <<< "$1"; }
status() { tail -1 <<< "$1"; }
pick()   { python3 -c "import sys,json;d=json.load(sys.stdin);print(d.get('$1','') if isinstance(d,dict) else '')" <<< "$2" 2>/dev/null; }
# ⚠️ GoTrue rate-limits sign-ups and answers a limited one with an EMPTY body — retried, long
# enough to outlast its 5-minute window when the falsifier has spent it.
signup() { # email display-name -> a session token, or nothing
  python3 -c 'import json,sys; print(json.dumps({"email": sys.argv[1], "password": "cocina-probe-123", "data": {sys.argv[2]: sys.argv[3]}}))' \
    "$1" "$NAME_KEY" "$2" > "$SCRATCH/signup.json"
  local out token="" try
  for try in 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24; do
    out="$(TOKEN="" api POST /auth/v1/signup "$(cat "$SCRATCH/signup.json")")"
    token="$(pick access_token "$(body "$out")")"
    [[ -n "$token" ]] && break
    sleep 15
  done
  echo "$token"
}

# Verdicts are one python file, a function per question.
cat > "$SCRATCH/v.py" <<'PY'
import json, re, sys

def load(path):
    try:
        return json.load(open(path))
    except Exception:
        return None

def exactly(a, keys):
    if not isinstance(a, dict):
        return 'the answer is %r, not an object' % (a,)
    want = keys.split(',')
    gone = [k for k in want if k not in a]
    extra = [k for k in a if k not in want]
    if gone:
        return 'the answer carried no %s' % ', '.join(repr(k) for k in gone)
    if extra:
        return 'the answer carried %s, which the app does not read' % ', '.join(repr(k) for k in extra)
    return None

def none(a, keys):
    """No menu: exactly the app's keys, every one null."""
    return exactly(a, keys) or (None if all(v is None for v in a.values()) else 'a menu where there is none: %r' % (a,))

def menu(a, keys, text):
    """Her menu: exactly the app's keys (the text, the day), the text as she wrote it."""
    bad = exactly(a, keys)
    if bad:
        return bad
    body, day = (a[k] for k in keys.split(','))
    if body != json.loads(text):
        return 'the text came back %r' % (body,)
    return None if isinstance(day, str) and re.fullmatch(r'\d{4}-\d{2}-\d{2}', day) else 'the day is %r' % (day,)

def code(a, want):
    got = a.get('code') if isinstance(a, dict) else None
    return None if got == want else 'refused with %r — the app reads %r' % (got, want)

if __name__ == '__main__':
    fn, path, *rest = sys.argv[1:]
    print(globals()[fn](load(path), *rest) or '')
PY
check() { # label verdict-function json-file args...
  local label="$1" fn="$2" file="$3"; shift 3
  local why; why="$(python3 "$SCRATCH/v.py" "$fn" "$file" "$@")"
  if [[ -z "$why" ]]; then ok "$label"; else fail "$label — $why"; fi
}
# A call whose answer is checked: a non-200 is a failure that names the function and its status.
call() { # file function body
  local out; out="$(api POST "/rest/v1/rpc/$2" "$3")"
  body "$out" > "$SCRATCH/$1.json"
  if [[ "$(status "$out")" != 200 ]]; then fail "$2 answered $(status "$out"): $(body "$out" | head -c 200)"; return 1; fi
}

refused() { # label file function body code
  local out; out="$(api POST "/rest/v1/rpc/$3" "$4")"
  body "$out" > "$SCRATCH/$2.json"
  if [[ "$(status "$out")" == 200 ]]; then fail "$1 — $3 answered 200"; return; fi
  check "$1" code "$SCRATCH/$2.json" "$5"
}

SWITCH_WAS="$(supabase db query --local -o csv "select is_on from servicio.feature_switch where name = 'menu'" 2>/dev/null | tail -1 | tr -d '\r')"
[[ "$SWITCH_WAS" == true || "$SWITCH_WAS" == false ]] || { echo "FAIL: could not read Wera's switch for menus: '$SWITCH_WAS'"; SWITCH_WAS=""; exit 1; }
[[ "$(switch true)" == true ]] || { echo "FAIL: could not turn Wera's switch for menus on"; exit 1; }

# --- the fonda, made through Wera Cocina's names; a neighbour ----------------
RUN="$(od -An -N3 -tx1 /dev/urandom | tr -d ' \n')"
FONDA="$(signup "fonda-$RUN@example.invalid" "Fonda $RUN")"
VECINA="$(signup "vecina-$RUN@example.invalid" "Vecina $RUN")"
[[ -n "$FONDA" && -n "$VECINA" ]] || { echo "FAIL: could not sign two accounts up"; exit 1; }
TOKEN="$FONDA"
out="$(api POST "/rest/v1/rpc/$ONBOARD" "$(by_names "$ONBOARD_ARGS" "\"Fonda Menú $RUN\"" "\"$KIND\"")")"
A="$(tr -d '"' <<< "$(body "$out")")"
[[ "$A" =~ ^[0-9a-f-]{36}$ ]] || { echo "FAIL: her kitchen could not be made: $(status "$out") $(body "$out" | head -c 200)"; exit 1; }
ok "a fonda and her kitchen made through Wera Cocina's names ($ONBOARD), a neighbour signed up"
TEXT='"# Desayunos\nChilaquiles - verdes o rojos, con huevo $75\n\n*Café* ☕ $20"'

# --- 2. no menu yet, 3. saved and read by her kitchen --------------------------------
if call n1 "$READ" "$(by_names "$READ_ARGS" "\"$A\"")"; then
  check "no menu yet, by Wera Cocina's names: the app's keys and nothing else, both null" none "$SCRATCH/n1.json" "$KEYS"
fi
if call m1 "$SET" "$(by_names "$SET_ARGS" "\"$A\"" "$TEXT")"; then
  check "her menu saved by Wera Cocina's names: back as she wrote it, with its day" menu "$SCRATCH/m1.json" "$KEYS" "$TEXT"
fi
if call m2 "$READ" "$(by_names "$READ_ARGS" "\"$A\"")"; then
  check "and read again the same" menu "$SCRATCH/m2.json" "$KEYS" "$TEXT"
fi

# --- 4. the neighbour ------------------------------------------------------------------
TOKEN="$VECINA"
if call v1 "$OF" "$(by_names "$OF_ARGS" "\"$A\"")"; then
  check "a neighbour reads it by Itacate's names: the app's keys and nothing else, her words" menu "$SCRATCH/v1.json" "$OF_KEYS" "$TEXT"
fi
refused "a neighbour may not write it" r1 "$SET" "$(by_names "$SET_ARGS" "\"$A\"" '"Molletes $1"')" 42501
refused "nor read it by the kitchen's side" r2 "$READ" "$(by_names "$READ_ARGS" "\"$A\"")" 42501

# --- 5. Wera's switch off ----------------------------------------------------------------
[[ "$(switch false)" == false ]] || fail "could not turn Wera's switch for menus off"
if call v2 "$OF" "$(by_names "$OF_ARGS" "\"$A\"")"; then
  check "Wera's switch off: the neighbour is shown no menu" none "$SCRATCH/v2.json" "$OF_KEYS"
fi
TOKEN="$FONDA"
refused "and a save is refused with the code the app reads" r3 "$SET" "$(by_names "$SET_ARGS" "\"$A\"" "$TEXT")" "$NOT_OFFERED"
[[ "$(switch true)" == true ]] || fail "could not turn Wera's switch for menus back on"

# --- 6. removed ----------------------------------------------------------------------------
if call d1 "$SET" "$(by_names "$SET_ARGS" "\"$A\"" '""')"; then
  check "an empty text removes it" none "$SCRATCH/d1.json" "$KEYS"
fi
TOKEN="$VECINA"
if call v3 "$OF" "$(by_names "$OF_ARGS" "\"$A\"")"; then
  check "and it is gone for the neighbour" none "$SCRATCH/v3.json" "$OF_KEYS"
fi

# --- 7. signed out ---------------------------------------------------------------------------
TOKEN=""
for fn in "$READ:$(by_names "$READ_ARGS" "\"$A\"")" "$SET:$(by_names "$SET_ARGS" "\"$A\"" "$TEXT")" "$OF:$(by_names "$OF_ARGS" "\"$A\"")"; do
  out="$(api POST "/rest/v1/rpc/${fn%%:*}" "${fn#*:}")"
  [[ "$(status "$out")" == 401 || "$(status "$out")" == 403 ]] && ok "signed out, ${fn%%:*} is refused ($(status "$out"))" || fail "signed out, ${fn%%:*} answered $(status "$out")"
done

echo
if (( fails > 0 )); then
  echo "$fails assertion(s) failed."
  exit 1
fi
echo "every assertion held: a kitchen's menu is written and read by the names the database answers."
