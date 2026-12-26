#!/usr/bin/env bash
# ============================================================================
# THE THREE SETTINGS OF THE HOSTED PROJECT THAT *EMPEZAR* NEEDS. Plan task
# `10.9p-ii-a` (card wera-mx/pendientes#13). The owner runs it — a session's own
# write to the hosted project is refused by its permission check — and anyone
# reads them back with `--check`. Running it again changes only what differs.
#
#   bash docs/runbooks/set-no-account-sign-in.sh            # sets the three, then reads them back
#   bash docs/runbooks/set-no-account-sign-in.sh --check    # reads them back, changes nothing
#   bash docs/runbooks/set-no-account-sign-in.sh --off      # no new login without an account; nobody inside is put out
#
# 1. A LOGIN WITH NO DATA may start (`external_anonymous_users_enabled`).
# 2. IT MAY BE SAVED LATER as the same login, with Google or Apple
#    (`security_manual_linking_enabled`, `10.9p-ii-b`).
# 3. HOW MANY MAY START AN HOUR FROM ONE ADDRESS (`rate_limit_anonymous_users`):
#    the default is 30, and the neighbours of one carrier share an address. Over
#    the limit the app opens *Crear cuenta*, so a low number shuts nobody out.
#
# ⚠️ THE DATABASE FIRST: it refuses to switch anything on until migration 0110 —
# what such a login may not do — is on the hosted project. `--off` never waits, and
# `--check` reads the settings all the same and says whether it is there.
# ⚠️ AND THE APP CAN GO FIRST: with 1 off, *Empezar* opens *Crear cuenta*.
# ⚠️ NO CAPTCHA (his yes of 2026-12-24): Supabase asks it of every sign-in in the
# three apps, and the versions already on phones do not send it.
# ============================================================================
set -euo pipefail

mode="${1:-}"
[[ -z "$mode" || "$mode" == "--check" || "$mode" == "--off" ]] || { echo "usage: bash docs/runbooks/set-no-account-sign-in.sh [--check|--off]" >&2; exit 2; }

PROJECT="https://api.supabase.com/v1/projects/hweutzjhzvioswnjzqki"
NEEDS_MIGRATION="0110"
PER_HOUR=100

token="$(security find-generic-password -s 'Supabase CLI' -w 2>/dev/null || true)"
if [[ -z "$token" ]]; then
  echo "  REFUSED: no Supabase token in this Mac's keychain (item 'Supabase CLI'). Run: supabase login" >&2
  exit 1
fi
api() { curl -sS --fail -H "Authorization: Bearer $token" "$@"; }

if [[ "$mode" == "--off" ]]; then
  wanted='{"external_anonymous_users_enabled":false}'
else
  wanted="{\"external_anonymous_users_enabled\":true,\"security_manual_linking_enabled\":true,\"rate_limit_anonymous_users\":$PER_HOUR}"
  if ! applied="$(api "$PROJECT/database/migrations")"; then
    echo "  REFUSED: could not read which migrations the hosted project has. Nothing changed." >&2
    exit 1
  fi
  if ! node -e 'process.exit(JSON.parse(process.argv[1]).some((m) => m.version === process.argv[2]) ? 0 : 1)' "$applied" "$NEEDS_MIGRATION"; then
    if [[ "$mode" == "--check" ]]; then
      echo "  note  migration $NEEDS_MIGRATION is not on the hosted project yet: these stay off until it is"
    else
      echo "  REFUSED: migration $NEEDS_MIGRATION is not on the hosted project yet — it says what such a login may not do. Nothing changed." >&2
      exit 1
    fi
  fi
fi

if [[ "$mode" != "--check" ]]; then
  if ! api -o /dev/null -X PATCH -H 'Content-Type: application/json' --data "$wanted" "$PROJECT/config/auth"; then
    echo "  FAIL  the hosted project refused the change" >&2
    exit 1
  fi
fi

if ! after="$(api "$PROJECT/config/auth")"; then
  echo "  FAIL  could not read the hosted project's sign-in settings back" >&2
  exit 1
fi
fails=0
node -e '
  const now = JSON.parse(process.argv[1]), wanted = JSON.parse(process.argv[2]);
  let bad = 0;
  for (const [name, value] of Object.entries(wanted)) {
    const ok = now[name] === value;
    if (!ok) bad += 1;
    console.log((ok ? "  ok    " : "  FAIL  ") + name + ": " + now[name] + (ok ? "" : " — wanted " + value));
  }
  const captcha = now.security_captcha_enabled === true;
  if (captcha) bad += 1;
  console.log((captcha ? "  FAIL  " : "  ok    ") + "captcha " + (captcha ? "ON — the apps already on phones cannot sign in" : "off"));
  process.exit(bad);
' "$after" "$wanted" || fails=$?

echo
if [[ "$fails" -gt 0 ]]; then
  echo "$fails setting(s) differ — each FAIL above names one."
  exit 1
fi
if [[ "$mode" == "--off" ]]; then
  echo "off — a new phone's Empezar opens Crear cuenta; whoever is already in stays in."
else
  echo "the three settings hold — a new phone is in with one tap on Empezar."
fi
