#!/usr/bin/env bash
# ============================================================================
# BUILDS THE COMPUTER'S VERSION OF AN APP INTO ITS `dist-web/`. It publishes nothing.
#
#   scripts/web/exportar.sh app       # Wera Tienda
#   scripts/web/exportar.sh cocina    # Wera Cocina
#
# It needs the app's two EXPO_PUBLIC_SUPABASE_ variables, from the environment or its
# `.env.local`, as a phone's build does.
# ============================================================================
set -euo pipefail
raiz="$(cd "$(dirname "$0")/../.." && pwd)"
app="${1:-}"
case "$app" in app|cocina) ;; *) echo "usage: $0 app|cocina" >&2; exit 2 ;; esac

cd "$raiz/$app"
export WERA_WEB=1 EXPO_NO_WEB_SETUP=1
export NODE_OPTIONS="--require $raiz/scripts/web/plataforma-web.cjs ${NODE_OPTIONS:-}"
npx expo export --platform web --output-dir dist-web --clear
node "$raiz/scripts/web/instalable.cjs" dist-web "$app"
