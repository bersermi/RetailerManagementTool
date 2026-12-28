#!/usr/bin/env bash
# ============================================================================
# THE KITCHENS' RESERVATIONS BY WEEK, LEAVING OUT WHOEVER ASKED TO BE. Plan task
# `10.5b-vi-f` (wera-mx/pendientes#6).
#
# The siblings' aviso lists this count (`servicio.apartados_por_semana()`, `0080`)
# among what is NOT necessary for the service, so a neighbour may say no to it by
# writing to privacidad@tu-wera.com. The function takes no person to leave out, so
# this is how the owner reads it from now on — never the function alone, once
# anybody is on the list.
#
#   bash docs/runbooks/weekly-counts.sh                                      # the counts, as CSV
#   bash docs/runbooks/weekly-counts.sh --leave-out someone@example.com      # adds her to the list; prints no counts
#   … --local                                                                # rehearsal: its own list
#
# THE LIST is a file on this Mac, `~/.wera/fuera-de-conteos.txt`: one account id per
# line, no email and no name. ⚠️ It lives nowhere else: on another Mac, copy it first.
# An id whose account was deleted matches nobody, and may stay.
#
# ⚠️ THE FUNCTION'S OWN TEXT IS RUN, with one table swapped for the same table without
# those people's orders, so there is no second copy of the count to keep in step. If a
# migration rewrites the function so the swap no longer fits, this stops and says so.
#
# It reads the hosted database and writes nothing to it. No column names a person.
# Rehearsed by `docs/checks/10.5b-vi-f-neighbour-score-rehearsal.sh` (CI: `db.yml`).
# ============================================================================
set -euo pipefail

usage='usage: bash docs/runbooks/weekly-counts.sh [--leave-out <email>] [--local]'
target='--linked'
email=''
while [[ $# -gt 0 ]]; do
  case "$1" in
    --local) target='--local'; shift ;;
    --leave-out)
      email="${2:-}"
      if ! [[ "$email" =~ ^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]+$ ]]; then echo "--leave-out needs an email address" >&2; exit 2; fi
      shift 2 ;;
    *) echo "unknown argument: $1" >&2; echo "$usage" >&2; exit 2 ;;
  esac
done

list="${WERA_LISTA_FUERA:-$HOME/.wera/fuera-de-conteos.txt}"
[[ "$target" == --local && -z "${WERA_LISTA_FUERA:-}" ]] && list="$HOME/.wera/fuera-de-conteos-local.txt"

rows() { # sql — its rows, as CSV
  local err; err=$(mktemp)
  if ! supabase db query "$target" -o csv "$1" 2>"$err"; then
    grep -v '^Connecting to' "$err" >&2; rm -f "$err"; return 1
  fi
  rm -f "$err"
}

if [[ -n "$email" ]]; then
  id=$(rows "select coalesce((select u.id::text from auth.users u where lower(u.email) = lower('$email')), 'none') as id;" | tail -1 | tr -d '\r') \
    || { echo "NOTHING CHANGED: the lookup failed (above)." >&2; exit 1; }
  if ! [[ "$id" =~ ^[0-9a-f-]{36}$ ]]; then echo "NOTHING CHANGED: no account has the email $email." >&2; exit 1; fi
  mkdir -p "$(dirname "$list")"
  if [[ -f "$list" ]] && grep -qx "$id" "$list"; then echo "She was already left out of the weekly counts."; exit 0; fi
  printf '%s\n' "$id" >>"$list"
  echo "Done: $email is left out of the weekly counts from now on ($list)."
  exit 0
fi

ids=''
if [[ -f "$list" ]]; then
  while IFS= read -r id; do
    [[ -z "$id" ]] && continue
    if ! [[ "$id" =~ ^[0-9a-f-]{36}$ ]]; then echo "the list has a line that is no account id: $list" >&2; exit 1; fi
    ids+="${ids:+,}'$id'"
  done <"$list"
fi

source_csv=$(rows "select p.prosrc as body, array_to_string(p.proargnames, ',') as cols
  from pg_proc p where p.oid = 'servicio.apartados_por_semana()'::regprocedure;") || exit 1
sql=$(IDS="$ids" python3 -c '
import csv, os, re, sys
rows = list(csv.DictReader(sys.stdin))
body = rows[0]["body"].strip().rstrip(";")
found = re.findall(r"\bfrom\s+public\.reservation\s+x\b", body)
if len(found) != 1 or len(re.findall(r"\bpublic\.reservation\b(?!_)", body)) != 1:
    sys.exit("the function apartados_por_semana changed, and nobody can be left out of it this way. Tell Claude.")
ids = os.environ["IDS"]
if ids:
    body = body.replace(found[0], "from (select * from public.reservation q where q.buyer_id is null or q.buyer_id not in (" + ids + ")) x")
print("select * from (" + body + ") as t(" + rows[0]["cols"] + ")")
' <<<"$source_csv") || exit 1
rows "$sql"
echo "left out: $(printf '%s' "$ids" | tr -cd ',' | wc -c | awk -v some="${ids:+1}" '{ print some ? $1 + 1 : 0 }') account(s)" >&2
