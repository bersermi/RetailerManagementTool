#!/usr/bin/env bash
# ============================================================================
# CAN `computadora.mjs` STILL FAIL? Three copies of a good build, each broken one way.
#
#   (the build `computadora.mjs` asks for)  &&  bash docs/checks/computadora-falsify.sh app
# ============================================================================
set -uo pipefail
app="${1:-app}"
bueno="$app/dist-web"
[[ -r "$bueno/_headers" ]] || { echo "FAIL: no build in $bueno"; exit 1; }
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

mal=0
espera() { # nombre  lo que debe decir  carpeta
  local dice; dice="$(node docs/checks/computadora.mjs "$app" "$3" 2>&1)"
  if [[ $? -ne 0 ]] && grep -qE "$2" <<< "$dice"; then echo "  ok    $1"; else echo "  FAIL  $1 — it said:"; tail -5 <<< "$dice"; mal=1; fi
}
copia() { cp -r "$bueno" "$tmp/$1"; }

copia cerrada; sed -i.b -E "s#connect-src [^;]*#connect-src 'self'#" "$tmp/cerrada/_headers"
copia sinapp;  for js in "$tmp"/sinapp/_expo/static/js/web/entry-*.js; do echo 'throw new Error("rota a propósito");' > "$js"; done
copia ruidosa; echo 'setTimeout(() => { throw new Error("rota a propósito"); }, 300);' >> "$tmp/ruidosa/arranque.js"

espera "a policy that does not let the page reach the database" "connect-src|Content Security Policy|Timeout" "$tmp/cerrada"
espera "an app that never starts" "Timeout|blank" "$tmp/sinapp"
espera "an exception on a screen that still draws" "exception: rota a propósito" "$tmp/ruidosa"
[[ "$mal" -eq 0 ]] || exit 1
echo "all 3 fixtures behaved — the check goes red on every one"
