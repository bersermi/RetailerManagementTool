#!/usr/bin/env bash
# 133-last-of-a-choice — two neighbours reserve the last mole at once: does only one keep it?
#
# WHY THIS EXISTS. `supabase/tests/0123_…` runs in one transaction and cannot hold two people at once.
# `reserve_plate_choosing` (`0123`) counts a choice under the lock `reserve_plate` takes on the kitchen;
# counted before it, both would read "one left" and both would keep it.
#
# WHAT IT ASSERTS, with two real connections. The first neighbour reserves the last mole and holds her
# transaction open; the second asks for the same one meanwhile:
#   1. the second WAITS (otherwise the two never met and nothing is proved);
#   2. she is refused with TD035 and keeps no reservation; the mole has one owner;
#   3. she then takes the other guisado, and the dish is left with what two plates leave.
# With --falsify: the same with the choice counted BEFORE the lock, which must sell it twice. The
# function is put back at the end.
#
# ⚠️ IT WRITES TO THE LOCAL DATABASE ONLY. Its logins are `…@example.invalid`.
#
# Run:  supabase start && supabase db reset && bash docs/checks/133-last-of-a-choice.sh [--falsify]
# Exit: 0 as asserted; 1 otherwise.

set -uo pipefail

MODE="${1:-}"
[[ -z "$MODE" || "$MODE" == "--falsify" ]] || { echo "usage: bash docs/checks/133-last-of-a-choice.sh [--falsify]"; exit 1; }
DB="$(supabase status -o env 2>/dev/null | sed -n 's/^DB_URL="\(.*\)"$/\1/p')"
[[ -n "$DB" ]] || { echo "FAIL: no local Supabase. Run \`supabase start\` (and \`supabase db reset\`)"; exit 1; }
q() { psql "$DB" -X -q -A -t -v ON_ERROR_STOP=1 "$@"; }
TMP="$(mktemp -d)"
uuid() { python3 -c 'import uuid; print(uuid.uuid4())'; }

WAS="$(q -c "select is_on from servicio.feature_switch where name = 'guisados'")"
[[ "$WAS" == t || "$WAS" == f ]] || { echo "FAIL: could not read Wera's switch: '$WAS'"; exit 1; }
q -c "select pg_get_functiondef('public.reserve_plate_choosing(uuid,uuid,integer,timestamptz,text,text,uuid)'::regprocedure)" > "$TMP/buena.sql" || exit 1
devolver() {
  q -f "$TMP/buena.sql" > /dev/null
  q -c "update servicio.feature_switch set is_on = '$WAS' where name = 'guisados'" > /dev/null
  rm -rf "$TMP"
}
trap devolver EXIT

mari="$(uuid)"; ana="$(uuid)"; beto="$(uuid)"; oferta="$(uuid)"; ra="$(uuid)"; rb="$(uuid)"; rc="$(uuid)"
como() { echo "select set_config('request.jwt.claims', json_build_object('sub', '$1', 'role', 'authenticated')::text, false); set role authenticated;"; }
Q0="date_bin('15 minutes', now(), timestamptz '2000-01-01 00:00:00+00')"

q > /dev/null <<SQL || { echo "FAIL: the offer could not be made"; exit 1; }
update servicio.feature_switch set is_on = true where name = 'guisados';
insert into auth.users (id, email, raw_user_meta_data) values
  ('$mari', 'mari-$mari@example.invalid', '{"full_name": "Mari Prueba"}'),
  ('$ana',  'ana-$ana@example.invalid',   '{"full_name": "Ana Prueba"}'),
  ('$beto', 'beto-$beto@example.invalid', '{"full_name": "Beto Prueba"}');
$(como "$mari")
select public.onboard_workspace(p_display_name => 'Fonda Ultimo Mole', p_kind => 'cocina');
select public.publish_listing_choosing('$oferta', (select id from public.location limit 1), $Q0, $Q0 + interval '4 hours',
  '[{"name": "Comida corrida", "unit_price": "85.00", "quantity": 5}]', null,
  '[{"line_no": 1, "asks": "Guisado", "options": [{"name": "Mole", "quantity": 1}, {"name": "Rajas"}]}]');
reset role;
$(como "$ana")
select public.give_my_yes();
reset role;
$(como "$beto")
select public.give_my_yes();
SQL
que() { q -c "select c.id from servicio.offer_choice c join public.listing_line ll on ll.id = c.listing_line_id where ll.listing_id = '$oferta' and c.name = '$1'"; }
mole="$(que Mole)"; rajas="$(que Rajas)"

if [[ "$MODE" == "--falsify" ]]; then
  # The count read first, as a session's variable the check then trusts.
  python3 - "$TMP/buena.sql" "$TMP/rota.sql" <<'PY' || exit 1
import sys
s = open(sys.argv[1]).read()
antes = "  v_again := exists"
tarde = "servicio.choice_taken(v_choice.id) > v_choice.quantity"
if s.count(antes) != 1 or s.count(tarde) != 1:
    sys.exit("FAIL: the function changed; the broken copy cannot be made")
s = s.replace(antes, "  perform set_config('prueba.tomados', servicio.choice_taken(p_choice_id)::text, true);\n" + antes)
s = s.replace(tarde, "current_setting('prueba.tomados')::integer + 1 > v_choice.quantity")
open(sys.argv[2], 'w').write(s)
PY
  q -f "$TMP/rota.sql" > /dev/null || { echo "FAIL: the broken copy did not apply"; exit 1; }
fi

aparta() { echo "select public.reserve_plate_choosing('$1', '$oferta', 1, $Q0, 'efectivo', null, '$2');"; }
q > "$TMP/ana" 2>&1 <<SQL &
$(como "$ana")
begin;
$(aparta "$ra" "$mole")
select pg_sleep(4);
commit;
SQL
primera=$!
# Not before the first one holds the lock.
for _ in $(seq 40); do
  [[ "$(q -c "select count(*) from pg_stat_activity where query like 'select pg_sleep(4)%' and state = 'active'")" == 1 ]] && break
  sleep 0.1
done
q > "$TMP/beto" 2>&1 <<SQL &
$(como "$beto")
\set VERBOSITY sqlstate
$(aparta "$rb" "$mole")
SQL
segunda=$!
espero=no
for _ in $(seq 25); do
  [[ "$(q -c "select count(*) from pg_stat_activity where wait_event_type = 'Lock' and query like '%$rb%' and pid <> pg_backend_pid()")" == 1 ]] && { espero=si; break; }
  sleep 0.1
done
wait "$primera"; a=$?
wait "$segunda"; b=$?
duenos="$(q -c "select count(*) from servicio.reservation_choice where choice_id = '$mole'")"

if [[ "$MODE" == "--falsify" ]]; then
  if [[ "$espero" == si && "$a" == 0 && "$b" == 0 && "$duenos" == 2 ]]; then
    echo "  ok    counted before the lock, the last mole is sold twice: this check would see it"; exit 0
  fi
  echo "FAIL: the broken copy did not sell it twice (waited: $espero, first: $a, second: $b, owners: $duenos)"; cat "$TMP/beto"; exit 1
fi

fails=0
ok() { echo "  ok    $1"; }
mal() { echo "FAIL: $1"; fails=$((fails+1)); }
[[ "$a" == 0 ]] && ok "the first neighbour keeps the last mole" || { mal "the first was refused"; cat "$TMP/ana"; }
[[ "$espero" == si ]] && ok "the second waits for her" || mal "the second never waited: the two did not meet"
[[ "$b" != 0 ]] && grep -q TD035 "$TMP/beto" && ok "and is told nothing is left of it (TD035)" || { mal "the second was not refused with TD035"; cat "$TMP/beto"; }
[[ "$duenos" == 1 && "$(q -c "select count(*) from public.reservation where id = '$rb'")" == 0 ]] && ok "one mole, one owner, and no reservation left behind" || mal "the mole has $duenos owners"
q > "$TMP/otra" 2>&1 <<SQL && ok "she takes the other guisado" || { mal "she could not take the other"; cat "$TMP/otra"; }
$(como "$beto")
$(aparta "$rc" "$rajas")
SQL
quedan="$(q -c "select servicio.choice_left('$rajas') || ' ' || servicio.choice_left('$mole')")"
[[ "$quedan" == "3 0" ]] && ok "three plates left of five, for the other guisado too, and no mole" || mal "left: $quedan"
(( fails == 0 )) || exit 1
echo; echo "every assertion held: the last of a choice goes to one neighbour."
