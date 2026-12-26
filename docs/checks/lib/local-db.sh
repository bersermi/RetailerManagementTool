# ============================================================================
# local-db.sh — THE ONE LOCAL DATABASE A CHECK MEANS. Card wera-mx/pendientes#115.
#
# Sourced from the repository root. Sets DB_CONTAINER to `supabase_db_<project_id>`,
# the id read from `supabase/config.toml` — the one `supabase status` in the same
# folder answers for — and STOPS THE CHECK when that database is not running.
#
# ⚠️ NEVER "THE FIRST ONE RUNNING". Two sessions on one computer can each have a
# Supabase of their own, and a check that took the first it found could read, or
# with a falsifier break, somebody else's.
# ============================================================================

if [[ ! -r supabase/config.toml ]]; then
  echo "FAIL: run this from the repository root"
  exit 1
fi
DB_CONTAINER="supabase_db_$(sed -n 's/^project_id[[:space:]]*=[[:space:]]*"\(.*\)"/\1/p' supabase/config.toml | head -1)"
if [[ "$(docker inspect -f '{{.State.Running}}' "$DB_CONTAINER" 2>/dev/null)" != true ]]; then
  echo "FAIL: this check's database, $DB_CONTAINER, is not running. Nothing was read or changed."
  echo "      Its name comes from project_id in supabase/config.toml. Run \`supabase start\` from the repository root."
  OTHER_DBS="$(docker ps --format '{{.Names}}' 2>/dev/null | grep '^supabase_db_' | tr '\n' ' ')"
  [[ -n "$OTHER_DBS" ]] && echo "      Running, and not used because they belong to other projects: $OTHER_DBS"
  exit 1
fi
