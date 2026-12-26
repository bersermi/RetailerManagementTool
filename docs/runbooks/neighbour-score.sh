#!/usr/bin/env bash
# ============================================================================
# REVIEW ONE NEIGHBOUR'S SCORE, AND CORRECT IT, WHEN SHE ASKS. Plan task
# `10.5b-vi-f` (wera-mx/pendientes#6).
#
# The siblings' aviso (section 10, *Tu calificación*) says a person reviews a
# score and corrects an error, that she may object to what the app decides alone,
# withdraw her yes, and ask for her score to be deleted. No screen and no function
# does any of it: this is what the owner runs once he has confirmed the request
# comes from the account's own address (docs/HANDBOOK.md, *If a neighbour
# disagrees with their score*).
#
#   bash docs/runbooks/neighbour-score.sh someone@example.com                       # READS: her score, her limit, and what each counted
#   bash docs/runbooks/neighbour-score.sh someone@example.com --remove-thumb <id>   # a kitchen's wrong thumb goes
#   bash docs/runbooks/neighbour-score.sh someone@example.com --picked-up <id>      # she did collect it, and nobody recorded it
#   bash docs/runbooks/neighbour-score.sh someone@example.com --unlink <id>         # a miss that was not hers: the order stops being hers
#   bash docs/runbooks/neighbour-score.sh someone@example.com --withdraw-yes        # her yes, withdrawn
#   bash docs/runbooks/neighbour-score.sh someone@example.com --delete-score        # every thumb and every miss of hers
#   … --local                                                                       # rehearsal, on any of them
#
# <id> is an order's, as the first line prints it.
#
# ⚠️ WHAT THE READ SHOWS IS FOR THE OWNER'S EYES. It names the kitchen beside each
# thumb, which the app never tells her, and a kitchen is never told any of it.
#
# ⚠️ WHY THREE WAYS TO CORRECT ONE ORDER. A plate nobody marked collected, unrated
# for 24 hours, is a 👎 *No se presentó* READ FROM THE CLOCK (`neighbour_score`,
# `0080`): there is no row to delete. So:
#   --remove-thumb   deletes the kitchen's thumb. Refused on a plate that *se liberó*,
#                    where the clock would count the same 👎 again;
#   --picked-up      writes *Ya lo tengo* for her, at her hour (`picked_up_at` — hers,
#                    never the kitchen's `handed_over_at`), and takes away a *No se
#                    presentó* thumb, as *Sí pasó* does. It gives no loyalty stamp, and
#                    the kitchen's own numbers count the plate from then on;
#   --unlink         for a plate she truly did not collect, through no fault of hers (the
#                    kitchen was shut): the order stays the kitchen's and points to nobody,
#                    as when an account is deleted. It leaves her app's list too.
#
# ⚠️ --withdraw-yes DOES NOT CLOSE AN OPEN ORDER: until 24 hours after its window
# that kitchen still sees her short name and score and may rate her, as the aviso
# says. It prints each such order. She can give her yes again, in the app.
#
# ⚠️ --delete-score CANNOT BE UNDONE, and deletes what counts AGAINST her limit too.
# An order still open, or not yet rated, can earn a thumb afterwards: it prints them,
# and until when.
#
# ⚠️ WHAT CANNOT BE DONE FOR ONE PERSON WITHOUT A MIGRATION: exempt her from a kitchen's
# minimum or from the limit of one or three, set her limit by hand, or stop new thumbs
# while she keeps reserving. Say so when she asks.
#
# ⚠️ IT WRITES TO THE HOSTED DATABASE, and Claude's sessions are not allowed to
# — the owner runs it, through `supabase db query --linked` (the Management
# API, no database password).
#
# ⚠️ IT REFUSES, AND CHANGES NOTHING, WHEN no account has that email, when the order
# is not hers, or when the correction does not fit the order's state. The check and
# the write are one statement, so they cannot disagree.
#
# `docs/checks/10.5b-vi-f-neighbour-score-rehearsal.sh` runs all of this against the
# local database (CI: `db.yml`).
# ============================================================================
set -euo pipefail

usage='usage: bash docs/runbooks/neighbour-score.sh <email> [--remove-thumb <id> | --picked-up <id> | --unlink <id> | --withdraw-yes | --delete-score] [--local]'

email="${1:-}"
if [[ -z "$email" || "$email" == -* ]]; then echo "$usage" >&2; exit 2; fi
shift

target='--linked'
action='read'
order=''
while [[ $# -gt 0 ]]; do
  case "$1" in
    --local) target='--local'; shift ;;
    --remove-thumb|--picked-up|--unlink|--withdraw-yes|--delete-score)
      if [[ "$action" != read ]]; then echo "one correction at a time" >&2; exit 2; fi
      action="${1#--}"; shift
      case "$action" in
        remove-thumb|picked-up|unlink)
          order="${1:-}"
          if ! [[ "$order" =~ ^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$ ]]; then
            echo "--$action needs the order's id, as the read prints it" >&2; exit 2
          fi
          shift ;;
      esac ;;
    *) echo "unknown argument: $1" >&2; echo "$usage" >&2; exit 2 ;;
  esac
done

# The email goes inside a SQL string, so anything that could close the string
# is refused rather than escaped.
if ! [[ "$email" =~ ^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]+$ ]]; then
  echo "that does not look like an email address: $email" >&2
  exit 2
fi

# One statement, one column of its result, one row per line — `delete-a-kitchen.sh`'s reader.
query() { # sql column
  local out err
  err=$(mktemp)
  if ! out=$(supabase db query "$target" -o csv "$1" 2>"$err"); then
    grep -v '^Connecting to' "$err" >&2; [[ -n "$out" ]] && printf '%s\n' "$out" >&2; rm -f "$err"; return 1
  fi
  rm -f "$err"
  printf '%s\n' "$out" | python3 -c '
import csv, sys
rows = list(csv.DictReader(sys.stdin))
if not rows or sys.argv[1] not in rows[0]:
    sys.exit("unexpected reply: no column " + sys.argv[1])
for r in rows:
    print(r[sys.argv[1]])
' "$2"
}

# Her orders with their state, the one definition of it (`reservation_state`).
hers="who as (
  select u.id from auth.users u where lower(u.email) = lower('$email')
),
hers as (
  select r.*, w.display_name as kitchen, l.timezone as tz,
         public.reservation_state(r.cancelled_at, r.handed_over_at, r.picked_up_at,
                                  r.held_until, r.pickup_at, r.cancelled_by) as state,
         t.reservation_id is not null as has_thumb, t.up, t.labels, t.given_at
    from who
    join public.reservation r on r.buyer_id = who.id
    join public.workspace w on w.id = r.workspace_id
    join public.location l on l.id = r.location_id
    left join servicio.reservation_thumb t on t.reservation_id = r.id
)"

# The read. The score and the limit are the database's own functions; the marks
# beside each order repeat their rules, and the last line says if the two disagree.
read_sql="
with $hers,
thumbs as (
  select h.id, coalesce(h.given_at, h.held_until + interval '24 hours') as at,
         coalesce(h.up, false) as up
    from hers h
   where h.has_thumb
      or (h.state = 'liberado' and h.held_until + interval '24 hours' <= now())
),
counted as (
  select id, up from thumbs where at > now() - interval '12 months' order by at desc, id limit 20
),
last_ten as (
  select h.id, h.state = 'liberado' or (h.has_thumb and 'no_se_presento' = any (h.labels)) as missed
    from hers h
   where h.state in ('recogido', 'liberado') and h.pickup_at > now() - interval '12 months'
   order by h.pickup_at desc, h.id limit 10
),
s as (
  select who.id, public.neighbour_score(who.id) as sc, public.neighbour_limit(who.id) as lim,
         (select y.given_at from servicio.neighbour_yes y where y.user_id = who.id) as yes_at
    from who
),
lines as (
  select 1 as part, null::timestamptz as at, null::uuid as id,
         'her yes:   ' || coalesce('given ' || to_char(yes_at at time zone 'America/Mexico_City', 'YYYY-MM-DD HH24:MI'), 'none — she cannot reserve') as line from s
  union all
  select 2, null, null, 'her score: ' || (sc ->> 'up') || ' of ' || (sc ->> 'total') || ' are thumbs up'
         || case when (sc ->> 'total')::integer < 3 then ' — not shown to anyone yet (it is from the third)' else
              ' — ' || floor((sc ->> 'up')::numeric * 100 / (sc ->> 'total')::numeric) || '%, refused at kitchens asking more than: '
              || coalesce((select string_agg(m || '%', ', ' order by m) from unnest(array[75, 80, 85]) m
                            where (sc ->> 'up')::integer * 100 <= m * (sc ->> 'total')::integer), 'none') end from s
  union all
  select 3, null, null, 'her limit: ' || lim || ' to collect at once; holds '
         || (select count(*) from hers where state = 'apartado') || ' now; misses among her last ten: '
         || (select count(*) from last_ten where missed) from s
  union all
  select 4, null, null, 'her orders, newest first (day and hour in the kitchen''s zone):' where exists (select 1 from hers)
  union all
  select 4, null, null, 'she has no orders' where not exists (select 1 from hers)
  union all
  select 5, h.pickup_at, h.id,
         '  ' || h.id || '  ' || to_char(h.pickup_at at time zone h.tz, 'YYYY-MM-DD HH24:MI') || '  ' || h.kitchen || '  ' || h.state
         || case when h.has_thumb then '  ' || case when h.up then '👍' else '👎' end || coalesce(' ' || nullif(array_to_string(h.labels, ', '), ''), '')
                 when h.state = 'liberado' and h.held_until + interval '24 hours' <= now() then '  👎 no_se_presento, BY THE CLOCK'
                 when h.state in ('recogido', 'liberado') and now() < h.held_until + interval '24 hours' then '  not rated yet'
                 else '' end
         || case when h.id in (select id from counted) then '  [in her score]' else '' end
         || case when h.id in (select id from last_ten where missed) then '  [a miss for her limit]' else '' end
    from hers h
  union all
  select 6, null, null, '⚠️ THE MARKS ABOVE DO NOT ADD UP TO THE SCORE: this script no longer repeats the database''s rule. Tell Claude.'
    from s where (sc ->> 'total')::integer <> (select count(*) from counted)
              or (sc ->> 'up')::integer <> (select count(*) from counted where up)
)
select (select count(*) from who)::text as found, coalesce(l.line, '') as line
  from (select 1) one left join lines l on true
 order by l.part, l.at desc, l.id;"

show() {
  local lines
  lines=$(query "$read_sql" line) || return 1
  printf '%s\n' "$lines"
}

found=$(query "select count(*)::text as n from auth.users u where lower(u.email) = lower('$email');" n) \
  || { echo "NOTHING CHANGED: the lookup failed (above)." >&2; exit 1; }
if [[ "$found" == 0 ]]; then
  echo "NOTHING CHANGED: no account has the email $email." >&2
  echo "Check the spelling with the person. They may have signed up with another address." >&2
  exit 1
fi
if [[ "$found" != 1 ]]; then
  echo "UNEXPECTED: $found accounts have the email $email. Nothing changed." >&2
  exit 1
fi

if [[ "$action" == read ]]; then
  show || { echo "the read failed (above). It changes nothing." >&2; exit 1; }
  exit 0
fi

# Each write answers `done`, or why it refused. ⚠️ Every part of one statement sees
# the rows as they were before it, so the reason is read from the same rows the write
# was decided on.
one="$hers, o as (select * from hers where id = '$order')"
case "$action" in
  remove-thumb)
    sql="with $one,
    gone as (delete from servicio.reservation_thumb t using o
              where t.reservation_id = o.id and o.state <> 'liberado' returning 1)
    select case when exists (select 1 from gone) then 'done'
                when not exists (select 1 from o) then 'that order is not hers'
                when not (select has_thumb from o) and (select state from o) <> 'liberado' then 'that order has no thumb'
                else 'nobody recorded that plate collected, so the clock would count the same thumb down again: use --picked-up (she did collect it) or --unlink (she did not, through no fault of hers)'
           end as answer;" ;;
  picked-up)
    sql="with $one,
    fit as (select * from o where state = 'liberado'
               or (state = 'recogido' and has_thumb and 'no_se_presento' = any (labels))),
    wrote as (update public.reservation r set picked_up_at = coalesce(r.picked_up_at, greatest(r.pickup_at, r.created_at))
                from fit where r.id = fit.id returning 1),
    gone as (delete from servicio.reservation_thumb t using fit
              where t.reservation_id = fit.id and 'no_se_presento' = any (t.labels) returning 1)
    select case when exists (select 1 from wrote) then 'done'
                when not exists (select 1 from o) then 'that order is not hers'
                when (select state from o) = 'recogido' then 'that order already counts as collected'
                when (select state from o) = 'apartado' then 'that order is still to collect: she can swipe Ya lo tengo herself'
                else 'that order was cancelled, and a cancelled order counts for nothing'
           end as answer, (select count(*) from gone) as thumbs;" ;;
  unlink)
    sql="with $one,
    fit as (select * from o where state = 'liberado'),
    gone as (delete from servicio.reservation_thumb t using fit where t.reservation_id = fit.id returning 1),
    wrote as (update public.reservation r set buyer_id = null from fit where r.id = fit.id returning 1)
    select case when exists (select 1 from wrote) then 'done'
                when not exists (select 1 from o) then 'that order is not hers'
                when (select state from o) = 'recogido' then 'that plate was collected: for a wrong thumb use --remove-thumb'
                when (select state from o) = 'apartado' then 'that order is still to collect'
                else 'that order was cancelled, and a cancelled order counts for nothing'
           end as answer, (select count(*) from gone) as thumbs;" ;;
  withdraw-yes)
    sql="with who as (select u.id from auth.users u where lower(u.email) = lower('$email')),
    gone as (delete from servicio.neighbour_yes y using who where y.user_id = who.id returning 1)
    select case when exists (select 1 from gone) then 'done' else 'she has no yes to withdraw' end as answer;" ;;
  delete-score)
    sql="with $hers,
    gone as (delete from servicio.reservation_thumb t using hers h where t.reservation_id = h.id returning 1),
    wrote as (update public.reservation r set buyer_id = null from hers h
               where r.id = h.id and h.state = 'liberado' returning 1)
    select case when (select count(*) from gone) + (select count(*) from wrote) > 0 then 'done'
                else 'she has no thumb and no miss to delete' end as answer;" ;;
esac

echo "before:"
show || { echo "NOTHING CHANGED: the read failed (above)." >&2; exit 1; }
echo
answer=$(query "$sql" answer) || {
  echo "UNKNOWN: the write failed (above). Run the read again before telling the person anything." >&2; exit 1; }
if [[ "$answer" != 'done' ]]; then
  echo "NOTHING CHANGED: $answer." >&2
  exit 1
fi

# Read it back; never report what was not measured.
echo "after:"
show || { echo "UNKNOWN: the change was made, and the read-back failed (above). Run the read again." >&2; exit 1; }

if [[ "$action" == withdraw-yes || "$action" == delete-score ]]; then
  open=$(query "with $hers
    select coalesce((select string_agg('  ' || id || '  ' || kitchen || '  until ' || to_char((held_until + interval '24 hours') at time zone tz, 'YYYY-MM-DD HH24:MI'), E'\n' order by held_until)
                       from hers where state in ('apartado', 'recogido', 'liberado') and not has_thumb
                                   and now() < held_until + interval '24 hours'), '') as line;" line) \
    || { echo "UNKNOWN: which orders are still open could not be read (above)." >&2; exit 1; }
  if [[ -n "${open//[$'\n ']/}" ]]; then
    echo
    echo "⚠️ These kitchens can still see her score and rate her, until the hour beside each:"
    printf '%s\n' "$open"
    if [[ "$action" == delete-score ]]; then echo "Run --delete-score once more after the last of them, or a new thumb stays."; fi
  fi
fi

where='the shop (hosted)'; [[ "$target" == --local ]] && where='the LOCAL database'
echo
echo "Done on $where: --$action${order:+ $order}, for $email."
echo "Reply to the person from privacidad@tu-wera.com, saying what changed — never which kitchen."
