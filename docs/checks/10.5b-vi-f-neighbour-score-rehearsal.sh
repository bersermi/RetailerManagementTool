#!/usr/bin/env bash
# ============================================================================
# DO THE STEPS FOR A NEIGHBOUR'S SCORE STILL CORRECT WHAT THEY SAY, AND REFUSE
# WHAT THEY MUST? Plan task `10.5b-vi-f` (wera-mx/pendientes#6).
#
#   bash docs/checks/10.5b-vi-f-neighbour-score-rehearsal.sh            # every case (it prints the count)
#   bash docs/checks/10.5b-vi-f-neighbour-score-rehearsal.sh --falsify  # broken copies, each red for its reason
#
# Against a local `supabase start` with the migrations applied: it runs
# `docs/runbooks/neighbour-score.sh --local` and `docs/runbooks/weekly-counts.sh
# --local` as the owner runs them on the hosted project, about one neighbour with
# seven orders at one kitchen — a thumb up, a wrong thumb down, a *No se presentó* on
# a plate she swiped, three plates nobody recorded (two the clock's 👎, one a kitchen's *No se presentó*) and one still to
# collect — and reads every answer back from the database's own functions, never from
# what the runbook printed. A second neighbour's order must never move.
#
# WHY IT EXISTS. The aviso promises a person corrects a score, and these scripts are
# the only way it is done: by hand, rarely, on the live database. What they repeat of
# `neighbour_score`'s rule (the marks beside each order) can go stale with a
# migration, and the read says so itself (`DO NOT ADD UP`); a case here looks for it.
#
# ⚠️ IT WRITES TO THE LOCAL DATABASE ONLY, and every fixture login is
# `…@example.invalid`, tagged per run and deleted at the end through
# `delete_my_account`. The broken copies run side by side, each with a tag of its own.
# ============================================================================
set -uo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
root="$(cd "$here/../.." && pwd)"
mode="${1:-}"
[[ -z "$mode" || "$mode" == "--falsify" ]] || { echo "usage: bash docs/checks/10.5b-vi-f-neighbour-score-rehearsal.sh [--falsify]" >&2; exit 2; }
command -v supabase >/dev/null || { echo "the Supabase CLI is not on PATH" >&2; exit 2; }
cd "$root" || exit 2
scratch="$(mktemp -d)"
trap 'rm -rf "$scratch"' EXIT

sql() { # statement column
  local out
  out="$(supabase db query --local -o csv "$1" 2>"$scratch/$tag.err")" || { cat "$scratch/$tag.err" >&2; return 1; }
  printf '%s\n' "$out" | python3 -c '
import csv, sys
for r in csv.DictReader(sys.stdin):
    print(r[sys.argv[1]])
' "$2"
}
mail() { echo "$1-$tag@example.invalid"; }

cleanup() { # her account first: her open order would hold the kitchen's (TD014)
  local id
  for id in $(sql "select id::text as id from auth.users where email like '%-$tag@example.invalid' order by email desc;" id 2>/dev/null); do
    sql "with as_them as (select set_config('request.jwt.claims', json_build_object('sub', '$id', 'role', 'authenticated')::text, true) as c),
         mine as (select coalesce(array_agg(w.display_name), '{}') as names from public.workspace w
                    join public.workspace_member wm on wm.workspace_id = w.id
                   where wm.user_id = '$id' and wm.is_active and wm.role = 'owner')
         select public.delete_my_account(p_business_names => mine.names)::text as r from as_them, mine;" r >/dev/null 2>&1 || true
  done
}

uuid() { python3 -c 'import uuid; print(uuid.uuid4())'; }

fixtures() {
  local ids
  ids="$(sql "insert into auth.users (id, email, raw_user_meta_data)
       select gen_random_uuid(), who || '-$tag@example.invalid', jsonb_build_object('full_name', 'Ensayo ' || who)
         from unnest(array['duena', 'vecina', 'otra']) who returning email || ' ' || id::text as id;" id)" || return 1
  u_d="$(awk '/^duena/ { print $2 }' <<<"$ids")"; u_v="$(awk '/^vecina/ { print $2 }' <<<"$ids")"; u_o="$(awk '/^otra/ { print $2 }' <<<"$ids")"
  k="$(sql "with as_them as (select set_config('request.jwt.claims', json_build_object('sub', '$u_d', 'role', 'authenticated')::text, true) as c)
       select public.onboard_workspace(p_display_name => 'Fonda Ensayo $tag', p_kind => 'cocina')::text as id from as_them;" id | grep -oE '[0-9a-f-]{36}' | head -1)" || return 1
  local v
  for v in o_up o_wrong o_swiped o_clock o_shut o_late o_open o_other listing; do printf -v "$v" '%s' "$(uuid)"; done
  [[ "$(sql "with l as (insert into public.listing (id, workspace_id, location_id, pickup_start, pickup_end, created_by)
                select '$listing', '$k', loc.id, now() - interval '20 days', now() + interval '3 hours', '$u_d'
                  from public.location loc where loc.workspace_id = '$k' limit 1 returning id, location_id),
              r as (insert into public.reservation (id, workspace_id, location_id, listing_id, buyer_id, code, pickup_at, pickup_day,
                                                    held_until, payment, eat, created_at, handed_over_at, handed_over_by, picked_up_at)
                select x.id, '$k', l.location_id, l.id, x.buyer, x.code, now() - x.ago, (now() - x.ago)::date,
                       now() - x.ago + interval '1 hour', 'efectivo', 'llevar', now() - x.ago - interval '2 hours',
                       case when x.how = 'handed' then now() - x.ago end, case when x.how = 'handed' then '$u_d'::uuid end,
                       case when x.how = 'swiped' then now() - x.ago end
                  from l, (values ('$o_up'::uuid,     '$u_v'::uuid, 101, interval '10 days', 'handed'),
                                  ('$o_wrong'::uuid,  '$u_v'::uuid, 102, interval '9 days',  'handed'),
                                  ('$o_swiped'::uuid, '$u_v'::uuid, 103, interval '8 days',  'swiped'),
                                  ('$o_clock'::uuid,  '$u_v'::uuid, 104, interval '6 days',  'none'),
                                  ('$o_shut'::uuid,   '$u_v'::uuid, 105, interval '5 days',  'none'),
                                  ('$o_late'::uuid,   '$u_v'::uuid, 106, interval '4 days',  'none'),
                                  ('$o_open'::uuid,   '$u_v'::uuid, 107, interval '-1 hour', 'none'),
                                  ('$o_other'::uuid,  '$u_o'::uuid, 108, interval '4 days',  'none')) x(id, buyer, code, ago, how)
                returning 1)
              select count(*)::text as n from r;" n)" == 8 ]] || return 1
  [[ "$(sql "with t as (insert into servicio.reservation_thumb (reservation_id, up, labels, given_by, given_at)
                values ('$o_up', true, '{amable}', '$u_d', now() - interval '10 days'),
                       ('$o_wrong', false, '{tarde}', '$u_d', now() - interval '9 days'),
                       ('$o_swiped', false, '{no_se_presento}', '$u_d', now() - interval '7 days'),
                       ('$o_late', false, '{no_se_presento}', '$u_d', now() - interval '3 days 12 hours') returning 1),
              y as (insert into servicio.neighbour_yes (user_id) values ('$u_v') returning 1)
              select ((select count(*) from t) + (select count(*) from y))::text as n;" n)" == 5 ]]
}

# What the database itself says: up/total, her limit, her yes, the orders that are hers, and
# the other neighbour's misses (always 1).
state() {
  sql "select concat_ws(' ', (public.neighbour_score('$u_v') ->> 'up') || '/' || (public.neighbour_score('$u_v') ->> 'total'),
                        public.neighbour_limit('$u_v'),
                        (select count(*) from servicio.neighbour_yes where user_id = '$u_v'),
                        (select count(*) from public.reservation where buyer_id = '$u_v'),
                        public.neighbour_score('$u_o') ->> 'total') as s;" s
}
order() { # id — collected by her swipe at her hour, by the kitchen, whose
  sql "select concat_ws(' ', coalesce((picked_up_at = pickup_at)::text, 'no'), (handed_over_at is not null)::text,
                        case buyer_id when '$u_v' then 'hers' when '$u_o' then 'other' else 'nobody' end) as s
         from public.reservation where id = '$1';" s
}

check() { # name want-exit text readback want
  local rb; rb="$(eval "$4" 2>&1 | tr '\n' ' ' | sed 's/ $//')"
  if [[ "$code" == "$2" && "$rb" == "$5" ]] && grep -qF -- "$3" <<<"$out"; then
    echo "  ok    $1"
  else
    echo "  FAIL  $1 (exit $code, wanted $2; read back [$rb], wanted [$5]; wanted the line: $3)"
    printf '%s\n' "$out" | sed 's/^/          | /' | tail -14
  fi
  # ⚠️ A broken copy runs no further than the case that guards it (`cases` is in a subshell).
  if [[ "$1" == "${last:-}" ]]; then exit 0; fi
}
run() { out="$(bash "$score_book" "$@" --local 2>&1)"; code=$?; }

S_NOBODY="an email with no account is refused"
S_READ="the read: 1 of 6, a limit of one, the clock's thumbs named, the marks adding up — and nothing changes"
S_CLOCK="a No se presentó on a plate nobody recorded is not one to remove — the clock would count it again: refused, saying what fits"
S_OTHER="another neighbour's order is refused"
S_THUMB="the wrong thumb removed: 1 of 5"
S_SWIPED="a No se presentó on a plate she swiped: the thumb goes, her own moment stays: 1 of 4"
S_PICKED="a pickup nobody recorded, written at her hour and never as the kitchen's: 1 of 3"
S_UNLINK="a miss that was not hers points to nobody: 1 of 2, and her limit is three again"
S_COLLECTED="a collected plate is never unlinked: refused"
S_OPEN="an order still to collect is not marked collected: refused"
S_YES="her yes withdrawn, the open order and its hour printed"
S_YES_AGAIN="her yes withdrawn twice: refused"
S_DELETE="her score deleted: no thumb and no miss left, what she collected and the open order still hers"
W_SAME="the weekly counts with nobody left out are the function's own"
W_OUT="the weekly counts without her: only the orders that are not hers"

kitchen_week() { # the counts' own columns for this kitchen, added over its weeks
  python3 -c '
import csv, sys
rows = [r for r in csv.DictReader(sys.stdin) if r.get("kitchen_id") == sys.argv[1]]
print(*[sum(int(r[c]) for r in rows) for c in ("reservations", "collected", "se_libero", "thumbs_up", "thumbs_down", "no_show_by_clock")])
' "$k"
}
weekly() { out="$(WERA_LISTA_FUERA="$scratch/$tag.list" bash "$week_book" "$@" --local 2>&1)"; code=$?; }

cases() {
  run "$(mail ninguna)"
  check "$S_NOBODY" 1 "NOTHING CHANGED: no account has the email" state "1/6 1 1 7 1"
  run "$(mail vecina)"
  check "$S_READ" 0 "BY THE CLOCK  [in her score]  [a miss for her limit]" state "1/6 1 1 7 1"
  if grep -qF 'DO NOT ADD UP' <<<"$out"; then echo "  FAIL  $S_READ (the marks do not add up)"; fi

  weekly
  check "$W_SAME" 0 "left out: 0 account(s)" 'kitchen_week <<<"$out"' \
    "$(supabase db query --local -o csv "select * from servicio.apartados_por_semana()" 2>/dev/null | kitchen_week)"
  weekly --leave-out "$(mail vecina)"
  weekly
  check "$W_OUT" 0 "left out: 1 account(s)" 'kitchen_week <<<"$out"' "1 0 1 0 0 1"

  run "$(mail vecina)" --remove-thumb "$o_late"
  check "$S_CLOCK" 1 "use --picked-up" state "1/6 1 1 7 1"
  run "$(mail vecina)" --unlink "$o_other"
  check "$S_OTHER" 1 "that order is not hers" "state; order $o_other" "1/6 1 1 7 1 no false other"
  run "$(mail vecina)" --remove-thumb "$o_wrong"
  check "$S_THUMB" 0 "Done on the LOCAL database" state "1/5 1 1 7 1"
  run "$(mail vecina)" --picked-up "$o_swiped"
  check "$S_SWIPED" 0 "Done on the LOCAL database" "state; order $o_swiped" "1/4 1 1 7 1 true false hers"
  run "$(mail vecina)" --picked-up "$o_clock"
  check "$S_PICKED" 0 "Done on the LOCAL database" "state; order $o_clock" "1/3 1 1 7 1 true false hers"
  run "$(mail vecina)" --unlink "$o_shut"
  check "$S_UNLINK" 0 "Done on the LOCAL database" "state; order $o_shut" "1/2 3 1 6 1 no false nobody"
  run "$(mail vecina)" --unlink "$o_up"
  check "$S_COLLECTED" 1 "that plate was collected" state "1/2 3 1 6 1"
  run "$(mail vecina)" --picked-up "$o_open"
  check "$S_OPEN" 1 "still to collect" state "1/2 3 1 6 1"
  run "$(mail vecina)" --withdraw-yes
  check "$S_YES" 0 "  $o_open  Fonda Ensayo $tag  until " state "1/2 3 0 6 1"
  run "$(mail vecina)" --withdraw-yes
  check "$S_YES_AGAIN" 1 "she has no yes to withdraw" state "1/2 3 0 6 1"
  run "$(mail vecina)" --delete-score
  check "$S_DELETE" 0 "Run --delete-score once more" "state; order $o_open; order $o_late" "0/0 3 0 5 1 no false hers no false nobody"
}

newtag() { od -An -N4 -tx1 /dev/urandom | tr -d ' \n'; }
score_book="$root/docs/runbooks/neighbour-score.sh"
week_book="$root/docs/runbooks/weekly-counts.sh"

if [[ -z "$mode" ]]; then
  tag="$(newtag)"
  trap 'cleanup; rm -rf "$scratch"' EXIT
  fixtures || { echo "could not make the fixtures (above) — is \`supabase start\` up, with the migrations applied?" >&2; exit 2; }
  result="$(cases)"
  echo "$result"
  red="$(grep -c '^  FAIL' <<<"$result")"; green="$(grep -c '^  ok' <<<"$result")"
  echo
  if [[ "$red" -ne 0 || "$green" -ne 15 ]]; then echo "$red case(s) failed and $green passed, of 15."; exit 1; fi
  echo "all $green cases passed — a neighbour's score is read, corrected, withdrawn and deleted as the runbook says."
  exit 0
fi

# --- --falsify: a broken copy must turn the case that guards it red ---------
broken() { # number name which from to must-fail
  tag="$(newtag)"
  local copy="$scratch/broken-$1.sh" real="$score_book" result
  [[ "$3" == week ]] && real="$week_book"
  FROM="$4" TO="$5" python3 -c '
import os, sys
s = open(sys.argv[1]).read()
open(sys.argv[2], "w").write(s.replace(os.environ["FROM"], os.environ["TO"]))
' "$real" "$copy"
  if cmp -s "$real" "$copy"; then echo "  FAIL  $2 — the breakage did not apply; the runbook no longer has: $4"; return; fi
  if [[ "$3" == week ]]; then week_book="$copy"; else score_book="$copy"; fi
  if ! fixtures >/dev/null 2>&1; then echo "  FAIL  $2 — could not make the fixtures"; cleanup; return; fi
  # ⚠️⚠️ NEVER ON TO THE CASES AFTER ITS OWN: a copy that takes anybody's order for hers would
  # reach --delete-score and delete every thumb in the database it runs on — it did, on the
  # Mac's own local one, the night this was written (put back). Its own case names one order.
  last="$6"
  result="$(cases)"
  cleanup
  if grep -qF -- "  FAIL  $6" <<<"$result"; then echo "  ok    $2 — red on: $6"; else echo "  FAIL  $2 — stayed green on: $6"; fi
}

broken 1 "a thumb the clock would count again, removed" score "t.reservation_id = o.id and o.state <> 'liberado' returning 1" \
  "t.reservation_id = o.id returning 1" "$S_CLOCK" >"$scratch/1" &
broken 2 "anybody's order taken for hers" score 'join public.reservation r on r.buyer_id = who.id' \
  'join public.reservation r on r.buyer_id is not null' "$S_OTHER" >"$scratch/2" &
broken 3 "the pickup written, the No se presentó thumb left" score "t.reservation_id = fit.id and 'no_se_presento' = any (t.labels)" \
  "t.reservation_id = fit.id and false" "$S_SWIPED" >"$scratch/3" &
wait
broken 4 "the pickup written as the kitchen's" score 'set picked_up_at = coalesce(r.picked_up_at,' \
  'set handed_over_at = coalesce(r.picked_up_at,' "$S_PICKED" >"$scratch/4" &
broken 5 "her score deleted, the clock's misses left" score "where r.id = h.id and h.state = 'liberado' returning 1" \
  "where r.id = h.id and false returning 1" "$S_DELETE" >"$scratch/5" &
broken 6 "the list of who is left out never read" week 'if ids:' 'if False:' "$W_OUT" >"$scratch/6" &
wait
cat "$scratch"/[1-6]
bad="$(cat "$scratch"/[1-6] | grep -vc '^  ok')"
echo
if [[ "$bad" -ne 0 ]]; then echo "$bad broken copy(ies) were not caught — the rehearsal cannot fail where it should."; exit 1; fi
echo "all 6 broken copies turned their case red — the rehearsal can still fail."
