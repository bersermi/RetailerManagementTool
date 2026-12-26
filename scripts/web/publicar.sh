#!/usr/bin/env bash
# ============================================================================
# PUBLISHES THE COMPUTER'S VERSION OF AN APP, from `main` as merged, to Cloudflare Pages.
#
#   scripts/web/publicar.sh app       # Wera Tienda → tienda.tu-wera.com
#   scripts/web/publicar.sh cocina    # Wera Cocina → cocina.tu-wera.com
#   scripts/web/publicar.sh app --revisar   # everything but the sending; needs no key
#
# ⚠️ THE FIRST TIME OPENS AN ADDRESS TO THE PUBLIC: the privacy text that covers a computer, and the
# email it promises before such a change, go first (card wera-mx/pendientes#46).
#
# It needs CLOUDFLARE_API_TOKEN (Pages: Edit, nothing else) and CLOUDFLARE_ACCOUNT_ID, and the app's two
# EXPO_PUBLIC_SUPABASE_ variables, from the environment or its `.env.local`. The key is never printed.
#
# ⚠️ GOING BACK is in Cloudflare: the project → Deployments → the one before → Rollback. An open window
# keeps its files until it is closed (`sw.js`).
# ============================================================================
set -euo pipefail
WRANGLER="wrangler@4.177.0"

raiz="$(cd "$(dirname "$0")/../.." && pwd)"
app="${1:-}"
case "$app" in
  app) proyecto=wera-tienda ;;
  cocina) proyecto=wera-cocina ;;
  *) echo "usage: $0 app|cocina [--revisar]" >&2; exit 2 ;;
esac
cd "$raiz"

git fetch -q origin main
[[ -z "$(git status --porcelain)" ]] || { echo "FAIL: this checkout has changes that are not on main" >&2; exit 1; }
[[ "$(git rev-parse HEAD)" == "$(git rev-parse FETCH_HEAD)" ]] || { echo "FAIL: this checkout is not main as merged" >&2; exit 1; }

scripts/web/exportar.sh "$app"
# The policy names the database the build talks to: a build made for a test never goes out.
grep -qE "connect-src [^;]*https://[a-z]{20}\.supabase\.co " "$app/dist-web/_headers" \
  || { echo "FAIL: this build does not talk to the hosted database" >&2; exit 1; }
rm -f "$app/dist-web/metadata.json"

if [[ "${2:-}" == "--revisar" ]]; then
  echo "ready: $app/dist-web, for the project $proyecto. Nothing was sent."
  exit 0
fi
: "${CLOUDFLARE_API_TOKEN:?is not set}" "${CLOUDFLARE_ACCOUNT_ID:?is not set}"
npx --yes "$WRANGLER" pages deploy "$app/dist-web" --project-name "$proyecto" --branch main --commit-hash "$(git rev-parse HEAD)"
