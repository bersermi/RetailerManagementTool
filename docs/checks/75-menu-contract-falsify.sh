#!/usr/bin/env bash
# 75-menu-contract-falsify — can `75-menu-contract.sh` still fail, and does it fail for the reason it states?
#
# Each fixture below copies one app's `menu.ts`, breaks ONE claim in the copy (a function's name, an
# argument's, a key of the answer), points the check at it, and requires red WITH THE SENTENCE that names
# that claim: red for the wrong reason is a failure here too. The control, unedited, must be green.
#
# Run:  supabase start && supabase db reset && bash docs/checks/75-menu-contract-falsify.sh
# Exit: 0 every fixture behaved; 1 otherwise.

set -uo pipefail

CHECK="docs/checks/75-menu-contract.sh"
COCINA="cocina/src/api/menu.ts"
ITACATE="itacate/src/api/menu.ts"
for f in "$CHECK" "$COCINA" "$ITACATE"; do
  [[ -r "$f" ]] || { echo "FAIL: run this from the repository root"; exit 1; }
done

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
pass=0
fail=0

run() { # name want phrase sed-program which (cocina | itacate)
  local name="$1" want="$2" phrase="$3" program="$4" which="${5:-cocina}"
  local i="$COCINA" c="$ITACATE" original
  case "$which" in
    cocina) original="$COCINA" ;;
    itacate) original="$ITACATE" ;;
  esac
  local copy="$TMP/$name.ts"
  sed "$program" "$original" > "$copy"
  if [[ "$program" != "" ]] && cmp -s "$copy" "$original"; then
    echo "  ✗ $name — THE MUTATION CHANGED NOTHING: a fixture that edits nothing tests the control twice."
    fail=$((fail+1)); return
  fi
  case "$which" in
    cocina) i="$copy" ;;
    itacate) c="$copy" ;;
  esac
  local out rc
  out="$(bash "$CHECK" "$i" "$c" 2>&1)"; rc=$?
  local got=red; (( rc == 0 )) && got=green
  if [[ "$got" != "$want" ]]; then
    echo "  ✗ $name — expected $want, got $got"
    sed 's/^/        /' <<< "$out" | tail -6
    fail=$((fail+1)); return
  fi
  if [[ "$want" == red ]] && ! grep -qF "$phrase" <<< "$out"; then
    echo "  ✗ $name — red, but for the wrong reason. Wanted: $phrase"
    sed 's/^/        /' <<< "$out" | grep FAIL | head -3
    fail=$((fail+1)); return
  fi
  echo "  ✓ $name — $got"
  pass=$((pass+1))
}

echo "C0  the control, unedited"
run C0 green "" ""

echo "C1  her menu read of a misspelt function — Tu menú never opens"
run C1 red "kitchen_menus answered 404" "s/^export const KITCHEN_MENU = 'kitchen_menu';/export const KITCHEN_MENU = 'kitchen_menus';/"

echo "C2  the save's text under another name — PostgREST finds no function"
run C2 red "set_kitchen_menu answered 404" '/^export interface SetMenuArgs {/,/^}/s/^  readonly p_body: string;/  readonly p_text: string;/'

echo "C3  the text read under another key — her box would open empty over a menu she has"
run C3 red "the answer carried no 'text'" '/^export interface MenuRow {/,/^}/s/^  readonly body: /  readonly text: /'

echo "C4  a key the app stopped reading — the check says so"
run C4 red "the answer carried 'updated_on', which the app does not read" '/^export interface MenuRow {/,/^}/{/readonly updated_on/d;}'

echo "C5  a neighbour's read of a misspelt function — no page ever shows a menu"
run C5 red "menu_for answered 404" "s/^export const MENU_OF = 'menu_of';/export const MENU_OF = 'menu_for';/" itacate

echo "C6  its argument misspelt — PostgREST finds no function"
run C6 red "menu_of answered 404" '/^export interface MenuOfArgs {/,/^}/s/^  readonly p_workspace_id: string;/  readonly p_kitchen_id: string;/' itacate

echo "C7  the day under another key in Itacate — every menu dropped as unreadable"
run C7 red "the answer carried no 'saved_on'" '/^export interface MenuRow {/,/^}/s/^  readonly updated_on: /  readonly saved_on: /' itacate

echo
echo "$pass passed, $fail failed."
if (( pass + fail < 8 )); then
  echo "FAIL: only $((pass + fail)) fixtures ran, expected 8."
  exit 1
fi
(( fail == 0 )) || exit 1
echo "the menu contract check can still fail, and fails for the stated reason."
