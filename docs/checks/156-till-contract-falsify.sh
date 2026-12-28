#!/usr/bin/env bash
# 156-till-contract-falsify — can `156-till-contract.sh` still fail, and for the reason it states?
#
# Each fixture breaks ONE claim in a copy of `caja.ts`, points the check at it, and requires red WITH
# THE SENTENCE that names it. The control, unedited, must be green.
#
# Run:  supabase start && supabase db reset && bash docs/checks/156-till-contract-falsify.sh
# Exit: 0 every fixture behaved; 1 otherwise.

set -uo pipefail

CHECK="docs/checks/156-till-contract.sh"
FILE="cocina/src/api/caja.ts"
for f in "$CHECK" "$FILE"; do
  [[ -r "$f" ]] || { echo "FAIL: run this from the repository root"; exit 1; }
done
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
pass=0
fail=0

run() { # name want phrase sed-program
  local name="$1" want="$2" phrase="$3" program="$4" copy="$TMP/$1.ts" out rc got=red
  sed "$program" "$FILE" > "$copy"
  if [[ -n "$program" ]] && cmp -s "$copy" "$FILE"; then
    echo "  ✗ $name — THE MUTATION CHANGED NOTHING"; fail=$((fail+1)); return
  fi
  out="$(bash "$CHECK" "$copy" 2>&1)"; rc=$?
  (( rc == 0 )) && got=green
  if [[ "$got" != "$want" ]] || { [[ "$want" == red ]] && ! grep -qF "$phrase" <<< "$out"; }; then
    echo "  ✗ $name — wanted $want${phrase:+ with: $phrase}; got $got"
    grep FAIL <<< "$out" | head -3 | sed 's/^/        /'
    fail=$((fail+1)); return
  fi
  echo "  ✓ $name — $got"
  pass=$((pass+1))
}

echo "C0  the control, unedited"
run C0 green "" ""
echo "C1  the read of a misspelt function"
run C1 red "my_till answered 404" "s/MY_TILLS = 'my_tills'/MY_TILLS = 'my_till'/"
echo "C2  the float under another name"
run C2 red "open_till answered 400" "s/, float: pesos(c\\.fondo)/, fund: pesos(c.fondo)/"
echo "C3  when she opened it, never sent: opened now, before what was sold"
run C3 red "a till opened read" "s/float: pesos(c\\.fondo), at: cuando\\.toISOString()/float: pesos(c.fondo)/"
echo "C4  a count that never says whether it closes"
run C4 red "count_till answered 400" "s/, closes: c\\.cierra//"
echo "C5  the difference read under another key: it would say it is not hers to see"
run C5 red "a count read" "s/siLoDice(c\\.difference)/siLoDice(c.diff)/"
echo "C6  ⚠️ what is not said read as nothing: a helper would be told that it squares"
run C6 red "a helper was told" "s/v === undefined || v === null ? null : dinero(v)/v === undefined || v === null ? 0 : dinero(v)/"
echo "C7  not written, read as written"
run C7 red "moved after closing read" "s/hecho: siono(o\\.opened ?? o\\.moved ?? o\\.counted)/hecho: true/"
echo "C8  the cash charged with no till read under another key"
run C8 red "none yet read" "s/siLoDice(o\\.outside)/siLoDice(o.without)/"
echo "C9  ⚠️ what was charged read under another key"
run C9 red "the app cannot read the answer" "s/cobrado: dinero(s\\.charged)/cobrado: dinero(s.sold)/"
echo "C10 ⚠️ a till whole read under another key"
run C10 red "till_sheet: the app cannot read" "s/lista(o\\.people)/lista(o.who)/"
echo "C11 ⚠️ what was sold read under another key"
run C11 red "kitchen_sales_detail: the app cannot read" "s/lista(o\\.dishes)/lista(o.sold)/"
echo "C12 ⚠️ asked only to see, and joined"
run C12 red "joined to see read" "s/, \.\.\.(soloVer ? { preview: true as const } : null)//"
echo "C13 what it is joined with read under another key: a kitchen would not know they are two"
run C13 red "joined read" "s/t\.joined === undefined ? \[\] : lista(t\.joined)/t.others === undefined ? [] : lista(t.others)/"
echo
echo "$pass passed, $fail failed."
(( pass + fail == 14 )) || { echo "FAIL: only $((pass + fail)) fixtures ran, expected 14."; exit 1; }
(( fail == 0 )) || exit 1
echo "the till's contract check can still fail, and fails for the stated reason."
