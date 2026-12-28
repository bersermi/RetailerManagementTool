#!/usr/bin/env bash
# 137-orders-contract-falsify — can `137-orders-contract.sh` still fail, and for the reason it states?
#
# Each fixture breaks ONE claim in a copy of `pedidos.ts`, points the check at it, and requires red WITH
# THE SENTENCE that names it. The control, unedited, must be green.
#
# Run:  supabase start && supabase db reset && bash docs/checks/137-orders-contract-falsify.sh
# Exit: 0 every fixture behaved; 1 otherwise.

set -uo pipefail

CHECK="docs/checks/137-orders-contract.sh"
FILE="cocina/src/api/pedidos.ts"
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
run C1 red "kitchen_order answered 404" "s/KITCHEN_ORDERS = 'kitchen_orders'/KITCHEN_ORDERS = 'kitchen_order'/"
echo "C2  the day under another name — PostgREST finds no function"
run C2 red "kitchen_orders answered 404" "s/, p_day: dia }/, p_date: dia }/"
echo "C3  a line's choices read under another key — the whole list unread"
run C3 red "the app cannot read the answer" "s/lista(l\\.choices)/lista(l.options)/"
echo "C4  the time it is wanted for read from another moment"
run C4 red "an order with every field was read" "s/oNada(o\\.due_at, momento)/oNada(o.ready_at, momento)/"
echo "C5  the state sent under another name"
run C5 red "set_order_state to preparando answered 404" "s/p_state: estado, p_at/p_to: estado, p_at/"
echo "C6  when she tapped, never sent — the last to arrive would win"
run C6 red "an earlier tap sent later moved it" "s/, p_at: cuando\\.toISOString() }/ }/"

echo "C7  the total owed read from the total asked for"
run C7 red "a payment was read" "s/saldo(o\\.due)/saldo(o.total)/"
echo "C8  the cash handed over never sent"
run C8 red "a payment was read" "/^ *tendered: p\\.recibido === null/d"
echo "C9  a phone's own number sent under another name"
run C9 red "take_order answered 400" "s/{ folio: n\\.folio }/{ number: n.folio }/"
echo "C10 the line in its place under another name"
run C10 red "change_order answered 400" "s/replaced_by: q\\.por/replacement: q.por/"
echo "C11 a discount taken back read as standing"
run C11 red "a discount taken back read" "s/quitado: typeof d\\.cancelled_at === 'string'/quitado: false/"
echo "C12 the payment a refund came from read from another key — the answer unread"
run C12 red "refund_payment: the app cannot read the answer" "s/texto(y\\.refund_of)/texto(y.refund_id)/"
echo "C13 ⚠️ what she had seen taken off never sent"
run C13 red "a discount given blind answered" "s/{ seen: pesos(d\\.visto) }/{}/"
echo "C14 ⚠️ what a payment covers sent under another name"
run C14 red "pay_order answered 400" "s/quantity: l\\.cantidad }/cantidad: l.cantidad }/"
echo "C15 what is covered read from another key"
run C15 red "what it covers was read" "s/cubiertos: l\\.covered }/cubiertos: 0 }/"
echo "C16 where it is delivered read from another key"
run C16 red "a delivery was read" "s/dicho(e\\.area)/dicho(e.zone)/"

echo
echo "$pass passed, $fail failed."
(( pass + fail == 17 )) || { echo "FAIL: only $((pass + fail)) fixtures ran, expected 17."; exit 1; }
(( fail == 0 )) || exit 1
echo "the orders' contract check can still fail, and fails for the stated reason."
