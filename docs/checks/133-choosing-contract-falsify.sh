#!/usr/bin/env bash
# 133-choosing-contract-falsify — can `133-choosing-contract.sh` still fail, and for the reason it states?
#
# Each fixture breaks ONE claim in a copy of one app's `guisados.ts`, points the check at it, and requires red
# WITH THE SENTENCE that names it. The control, unedited, must be green.
#
# Run:  supabase start && supabase db reset && bash docs/checks/133-choosing-contract-falsify.sh
# Exit: 0 every fixture behaved; 1 otherwise.

set -uo pipefail

CHECK="docs/checks/133-choosing-contract.sh"
C="cocina/src/api/guisados.ts"
V="itacate/src/api/guisados.ts"
for f in "$CHECK" "$C" "$V"; do
  [[ -r "$f" ]] || { echo "FAIL: run this from the repository root"; exit 1; }
done
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
pass=0
fail=0

run() { # name want phrase cocina|vecinos sed-program
  local name="$1" want="$2" phrase="$3" cual="$4" program="$5" c="$C" v="$V" out rc got=red copy="$TMP/$1.ts"
  if [[ -n "$program" ]]; then
    local de="$C"; [[ "$cual" == vecinos ]] && de="$V"
    sed "$program" "$de" > "$copy"
    if cmp -s "$copy" "$de"; then echo "  ✗ $name — THE MUTATION CHANGED NOTHING"; fail=$((fail+1)); return; fi
    if [[ "$cual" == vecinos ]]; then v="$copy"; else c="$copy"; fi
  fi
  out="$(bash "$CHECK" "$c" "$v" 2>&1)"; rc=$?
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
run C0 green "" cocina ""
echo "C1  her side read by a misspelt function"
run C1 red "kitchen_choice answered 404" cocina "s/= 'kitchen_choices'/= 'kitchen_choice'/"
echo "C2  since when, under another name"
run C2 red "kitchen_choices answered 404" cocina "s/, p_since: desde/, p_from: desde/"
echo "C3  how many are left read under another key — the offer asks nothing"
run C3 red "FAIL: the kitchen reads what is left of each" cocina "s/whole(p\.left)/whole(p.remaining)/"
echo "C4  what was chosen read under another key"
run C4 red "FAIL: and which one to serve" cocina "s/text(c\.reservation_id)/text(c.reservation)/g"
echo "C5  the neighbour's question read under another key"
run C5 red "FAIL: a neighbour reads what is asked" vecinos "s/text(o\.asks)/text(o.question)/g"
echo "C6  her choice sent under another name"
run C6 red "reserve_plate_choosing answered 404" vecinos "s/  readonly p_choice_id: string;/  readonly p_choice: string;/"
echo "C7  another code for the last one gone"
run C7 red "FAIL: nobody else gets that mole" vecinos "s/YA_NO_ESE = 'TD035'/YA_NO_ESE = 'TD015'/"
echo "C8  her ticket's choice read under another key"
run C8 red "FAIL: and her ticket says so" vecinos "s/text(c\.name)/text(c.choice)/"

echo
echo "$pass passed, $fail failed."
(( pass + fail == 9 )) || { echo "FAIL: only $((pass + fail)) fixtures ran, expected 9."; exit 1; }
(( fail == 0 )) || exit 1
echo "the choosing contract check can still fail, and fails for the stated reason."
