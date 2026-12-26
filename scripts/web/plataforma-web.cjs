// ============================================================================
// ADDS `web` TO AN APP'S CONFIG FOR ONE COMMAND, and writes it nowhere. Loaded by
// `scripts/web/exportar.sh` with `--require`; no phone's build or update loads it.
//
// ⚠️⚠️ WHY IT IS NOT IN `app.json`, NOR IN `app.config.*`, NOR A SCRIPT IN `package.json`:
// each of the three is part of the runtime's hash. Measured 2026-12-26 in both apps: any one
// of them moves both runtimes, and then no over-the-air update reaches a phone in the field
// (`docs/checks/wera-runtime.sh`).
// ============================================================================
const path = require('node:path');

const config = require(require.resolve('@expo/config', { paths: [process.cwd(), path.join(process.cwd(), '..')] }));
const { getConfig } = config;

function conWeb(...args) {
  const leido = getConfig(...args);
  const { exp } = leido;
  const platforms = [...new Set([...(exp.platforms ?? ['ios', 'android']), 'web'])];
  return { ...leido, exp: { ...exp, platforms, web: { ...exp.web, bundler: 'metro', output: 'single' } } };
}

Object.defineProperty(config, 'getConfig', { value: conWeb, enumerable: true, configurable: true });
if (config.getConfig !== conWeb) throw new Error('plataforma-web: @expo/config did not take the web platform');
