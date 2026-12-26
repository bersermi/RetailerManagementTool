# own-db — a database of a check's own: started for it, read by it, gone when it
# ends. Sourced, never run.
#
# WHY (wera-mx/pendientes#114): `field-rule.sh` built its schemas with `supabase db
# reset`, which empties the ONE local database every session on a computer shares.
# On 2026-12-26 that erased 236 test accounts nobody had a copy of. A check that
# needs an empty database makes one here instead.
#
#   own_db_start DIR FILE…   a Postgres in a Supabase project of its own, holding
#                            exactly these migrations and no seed. Sets OWN_DB, its
#                            container. DIR (new) holds its files and its logs.
#   own_db_up FILE…          these migrations on top, as `supabase db push` would.
#   own_db_drop              the container and its volume, gone. Safe to call twice,
#                            and what a caller's EXIT trap must do.
#
# ⚠️ NOTHING HERE NAMES THE SHARED DATABASE: every command is given this project's
# folder or its id, and the id is this process's own.

OWN_DB=""
OWN_DB_DIR=""
OWN_DB_ID=""

_own_db_free_port() {
  python3 -c 'import socket; s = socket.socket(); s.bind(("127.0.0.1", 0)); print(s.getsockname()[1])'
}

own_db_start() { # dir migration-file…
  local dir="$1" port shadow
  shift
  docker info > /dev/null 2>&1 || { echo "FAIL: Docker is not running, and this check makes a database of its own"; return 1; }
  OWN_DB_ID="own-db-$$-$RANDOM"
  OWN_DB_DIR="$dir"
  port="$(_own_db_free_port)" && shadow="$(_own_db_free_port)" || return 1
  mkdir -p "$dir/supabase/migrations" || return 1
  # What the config points at comes along; the migrations are the caller's, and no seed.
  (cd supabase && tar -cf - --exclude ./migrations --exclude ./.temp --exclude ./.branches --exclude ./tests --exclude ./pgtap .) \
    | tar -xf - -C "$dir/supabase" || return 1
  python3 - "$dir/supabase/config.toml" "$OWN_DB_ID" "$port" "$shadow" <<'PY' || return 1
import re, sys
path, name, port, shadow = sys.argv[1:]
text = open(path).read()
def one(pattern, put):
    global text
    text, n = re.subn(pattern, put, text, count=1, flags=re.M | re.S)
    if n != 1:
        sys.exit(f'FAIL: own-db cannot find {pattern!r} in supabase/config.toml, so it will not start')
one(r'^project_id\s*=\s*"[^"]*"', f'project_id = "{name}"')
one(r'(^\[db\]\n(?:(?!^\[).)*?^port\s*=\s*)\d+', rf'\g<1>{port}')
one(r'(^\[db\]\n(?:(?!^\[).)*?^shadow_port\s*=\s*)\d+', rf'\g<1>{shadow}')
one(r'(^\[db\.seed\]\n(?:(?!^\[).)*?^enabled\s*=\s*)true', r'\g<1>false')
open(path, 'w').write(text)
PY
  (( $# == 0 )) || cp "$@" "$dir/supabase/migrations/" || return 1
  if ! supabase db start --workdir "$dir" > "$dir/start.log" 2>&1; then
    tail -8 "$dir/start.log"
    return 1
  fi
  OWN_DB="supabase_db_$OWN_DB_ID"
}

own_db_up() { # migration-file…
  cp "$@" "$OWN_DB_DIR/supabase/migrations/" || return 1
  supabase migration up --local --workdir "$OWN_DB_DIR" > "$OWN_DB_DIR/up.log" 2>&1 || { tail -8 "$OWN_DB_DIR/up.log"; return 1; }
}

own_db_drop() {
  [[ -n "$OWN_DB_ID" ]] || return 0
  supabase stop --no-backup --project-id "$OWN_DB_ID" > /dev/null 2>&1 \
    || echo "  note  could not remove this check's own database: supabase stop --no-backup --project-id $OWN_DB_ID"
  # CLI 2.114.0 leaves an empty edge-runtime volume behind: anything still carrying this id goes too.
  docker volume ls -q 2>/dev/null | grep -F -- "$OWN_DB_ID" | xargs docker volume rm > /dev/null 2>&1
  OWN_DB="" OWN_DB_ID="" OWN_DB_DIR=""
}
