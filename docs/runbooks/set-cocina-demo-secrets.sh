#!/usr/bin/env bash
# ============================================================================
# GIVE THE DAILY DEMO OFFER ITS FOUR SECRETS. Plan task `10.5b-vi-b`.
#
# `.github/workflows/cocina-demo.yml` signs in as the Wera Cocina demo account
# and publishes *Cocina Demo*'s dish (docs/runbooks/cocina-demo.mjs). It reads
# four repository secrets, which this sets — the owner runs it, because a
# session's change to the repository's settings is refused:
#
#   bash docs/runbooks/set-cocina-demo-secrets.sh
#
# Where each value comes from, so nothing is typed and nothing is printed:
#   SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY  Wera Cocina's production values on EAS (what the app ships)
#   COCINA_DEMO_EMAIL, COCINA_DEMO_PASSWORD the keychain item «Wera revisión — Wera Cocina» on this Mac
#
# Run it again after changing the demo account's password (in the keychain,
# then App Store Connect's and Play Console's sign-in fields): the workflow
# fails loudly on a password it cannot sign in with.
# ============================================================================
set -euo pipefail

root=$(cd "$(dirname "$0")/../.." && pwd)
item='Wera revisión — Wera Cocina'

email=$(security find-generic-password -s "$item" 2>/dev/null | sed -n 's/^ *"acct"<blob>="\(.*\)"$/\1/p')
password=$(security find-generic-password -s "$item" -w 2>/dev/null || true)
[[ -n "$email" && -n "$password" ]] || { echo "FAIL: no keychain item «$item» on this Mac"; exit 1; }

scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
# ⚠️ Its error is hidden (it can echo values), so a failure must say so itself: on 2026-12-06 it
# ended silently, with nothing set, in a worktree without installs (EAS reads cocina's config
# through expo-router's plugin, which needs node_modules).
( umask 077; cd "$root/cocina" && npx --yes eas-cli env:list production --format short --include-sensitive > "$scratch/env.txt" 2>/dev/null ) \
  || { echo "FAIL: EAS did not answer for Wera Cocina. Run this from a checkout with its installs (npm ci at the root)"; exit 1; }
url=$(sed -n 's/^EXPO_PUBLIC_SUPABASE_URL=//p' "$scratch/env.txt")
key=$(sed -n 's/^EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=//p' "$scratch/env.txt")
[[ "$url" == https://*.supabase.co && -n "$key" ]] || { echo "FAIL: Wera Cocina's production values were not read from EAS"; exit 1; }

cd "$root"
printf %s "$url" | gh secret set SUPABASE_URL
printf %s "$key" | gh secret set SUPABASE_PUBLISHABLE_KEY
printf %s "$email" | gh secret set COCINA_DEMO_EMAIL
printf %s "$password" | gh secret set COCINA_DEMO_PASSWORD

# ⚠️ READ BACK, NEVER TRUSTED: GitHub lists a secret's name and date, never its value.
listed=$(gh secret list)
for name in SUPABASE_URL SUPABASE_PUBLISHABLE_KEY COCINA_DEMO_EMAIL COCINA_DEMO_PASSWORD; do
  grep -q "^$name[[:space:]]" <<< "$listed" || { echo "FAIL: $name is not listed after it was set"; exit 1; }
done
echo "The four secrets are set: the demo kitchen publishes from the next scheduled run (09:07 Mexico City)."
