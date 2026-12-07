import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createFingerprintAsync } from '@expo/fingerprint';
import { afterAll, describe, expect, it } from 'vitest';

// ============================================================================
// THE RUNTIME DOES NOT DEPEND ON THE SECRETS — AND IS THE ONE ITACATE'S TEST BUILDS
// IN THE FIELD CARRY, ON BOTH PHONES. Plan tasks `10.2a`, `10.5-iv-a-i`,
// `10.5-iv-b-i` and `10.5-iv-b-ii`.
//
// ⚠️⚠️ SINCE `10.5-iv-b-i` THE IPHONE KEY IS IN THE MAP'S OPTIONS — ALWAYS, THE
// PLACEHOLDER AT WORST — and the iPhone has an icon of its own (`ios.icon`, the cow on
// Itacate's blue): its presence compiles Google's map into every iPhone build, which
// Google's terms require of Google's points (3.2.3(e)). Neither touches Android's build,
// and `fingerprint.config.js` takes both out of the config before it is hashed, so
// Android's runtime stays the field build's and the map reaches it as an update. The
// iPhone's icon FILE is still hashed, for the iPhone alone — read below off the
// fingerprint's own list of sources.
//
// EAS has the two keys and google-services.json; this Mac and CI do not. The
// runtime an update is published to is computed on this Mac, and the one a build
// carries is computed on EAS, so if the secrets entered the hash the two would
// disagree: the build refuses, or an update reaches nobody and still says
// "Published!". `fingerprint.config.js` drops each. This computes the runtime with
// the same command the update runbook uses, without the secrets and with stand-ins
// for all three, on both platforms, and requires one answer.
//
// ⚠️ NOT VACUOUS: before comparing, it shows the stand-ins reached the config — the
// Android key in react-native-maps' options, both keys in `extra.google`, the file
// as `googleServicesFile`. Equal hashes over a config the stand-ins never reached
// would prove nothing.
//
// ⚠️ AND PINNED TO THE FIELD: each platform's runtime must be the one Itacate's test
// build on that platform carries — since `10.9c` (the camera module, `applinks:` and the
// link filter) Android's `d56bd2cc` and the iPhone's `de2ae178` (before them, `2b638d21`
// and `282cfb7d`) — because a
// change that moves either strands every update to that platform until a new build,
// and `ship-an-update.sh` then leaves it out without failing, as
// `docs/checks/wera-runtime.sh` holds Wera's. A new build moves its pin, in the PR
// that makes it.
//
// ⚠️⚠️ `13.2` (2026-11-22) MOVED BOTH ON PURPOSE, WITH NO BUILD: the app's name under its
// icon (*Itacate* → *Wera*) and its two permission sentences are native, so the runtime
// moved — Android `09c70ded` → `f37239fe`, the iPhone `f3ddd688` → `22388973`, computed on
// this Mac. Nothing is stranded: the owner's ruling of 2026-11-19 sends no update to the
// test builds before the MVP version, and that build (`10.5b-vi`) carries this runtime —
// its PR writes the build's id here. Until then the pin holds the tree to the names, and
// any other native change still turns it red.
//
// ⚠️⚠️ `11.11-ii` (2026-11-29) MOVED BOTH AGAIN, ON PURPOSE, WITH NO BUILD: the launch screen's ground
// (`expo-splash-screen`'s `backgroundColor`, B's cream → the counter's grey `#E9E8E3`) is native — Android
// `f37239fe` → `1ec51d3b`, the iPhone `22388973` → `265a35bf`, computed on this Mac from a tree with no `ios/` or
// `android/` folder (the same command, on `main`, still gave `13.2`'s two). Stranded nothing, for `13.2`'s reason:
// no update reaches the test builds before the release builds (`10.5b-vi-d`), and they carry this runtime.
//
// ⚠️⚠️ `10.5b-vi-c` (2026-12-03) MOVED BOTH A THIRD TIME, ON PURPOSE, WITH NO BUILD: the app declares Spanish
// (`app.json`'s `locales` and `CFBundleDevelopmentRegion`, held by `identity.test.ts`) — Android `1ec51d3b` →
// `4971453d`, the iPhone `265a35bf` → `41f34643`, computed on this Mac from a tree with no `ios/` or `android/`
// folder (`main`'s `app.json` in the same tree still gave `11.11-ii`'s two). The same reason strands nothing.
//
// ⚠️⚠️ `10.5b-vi-d` (2026-12-06) MOVED BOTH A FOURTH TIME: Apple refused the iPhone release build for lacking
// `NSMotionUsageDescription` (ITMS-90683 — `ExpoLocation` links `CMMotionActivityManager`), so `app.json`'s
// `motionUsagePermission` became the sentence. The whole config is hashed, so Android moved too: `4971453d` →
// `7637f9dc`, the iPhone `41f34643` → `a238b6f0`, computed on this Mac. Strands nothing: the release builds of
// `4b923f6` (Android 5, iPhone 4) never reached a store, and the four store builds are made again from the fix.
//
// ⚠️⚠️ 1.0.1 (2026-12-07, the owner's word: *"the cow is orange, not blue … shipped for the store out of the box"*)
// MOVED BOTH A FIFTH TIME: the splash's picture became this app's own blue cow (`assets/images/splash-icon.png`,
// `render.sh itacate-splash`) instead of Wera Tienda's rust one, and the top-level icon — Android's below 8 — this
// app's own too. Android `7637f9dc` → `4c9e3958`, the iPhone `a238b6f0` → `bc18dbbc`, computed on this Mac from a
// tree with no `ios/` or `android/` folder (the version, 1.0.0 → 1.0.1, is not hashed: `SourceSkips.ExpoConfigVersions`).
// ⚠️ THIS ONE STRANDS: the 1.0.0 builds are in people's hands (the App Store since 2026-12-07), and an update
// published from here on reaches 1.0.1 only. 1.0.0 got the opening over the air first, from the tree before this
// change (its rust first frame, `VACA_DEL_SPLASH`); after it, a phone on 1.0.0 gets nothing more until the store
// updates it to 1.0.1.
// ============================================================================

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const FIREBASE = join(ROOT, 'google-services.json');
const STAND_IN_KEY = 'clave-de-prueba-10-2a';
const STAND_IN_IOS_KEY = 'clave-de-prueba-10-5-iv-a-i';

/**
 * ⚠️ 1.0.1 (2026-12-07): the blue splash and this app's top-level icon. Before it, 1.0.0's `7637f9dc…`, below.
 * ⚠️ `10.5b-vi-d` (2026-12-06): the runtime with Apple's motion sentence — the release builds' after Apple refused the
 * first iPhone build. Before it, `10.5b-vi-c`'s `4971453d…` (its Spanish; the never-shipped builds of `4b923f6`); before that, `11.11-ii`'s `1ec51d3b…` (its names and its grey, no build); before that, `13.2`'s `f37239fe…` (its names, no build); before that, build
 * `d56bd2cc`'s `09c70ded…`, Itacate's Android test build of `10.9c` — computed on this Mac and by EAS for the
 * build, the same (2026-11-18); and before that, `2b638d21`'s `4de35b0b…`.
 */
const RUNTIME_DE_SU_BUILD_ANDROID = '4c9e3958f5bd835fe722b65cbc19426e714fbba4';

/**
 * ⚠️ 1.0.1 (2026-12-07): the blue splash and this app's top-level icon. Before it, 1.0.0's `a238b6f0…`, below.
 * ⚠️ `10.5b-vi-d` (2026-12-06): the runtime with Apple's motion sentence — the release builds' after Apple refused the
 * first iPhone build. Before it, `10.5b-vi-c`'s `41f34643…` (its Spanish; the never-shipped builds of `4b923f6`); before that, `11.11-ii`'s `265a35bf…` (its names and its grey, no build); before that, `13.2`'s `22388973…` (its names, no build); before that,
 * `f3ddd688…`, the runtime of build `de2ae178`, Itacate's iPhone test build of `10.9c` (from `8cf5944`, made by the owner's
 * Terminal on 2026-11-18 — the first try, `ab888164`, stopped at signing: its profile had no Associated Domains,
 * which only an Apple sign-in adds) — read inside it (`EXUpdates.bundle/fingerprint`); and before that, `282cfb7d`'s `a46650e4…`.
 */
const RUNTIME_DE_SU_BUILD_IOS = 'bc18dbbc862f6c26e02fbef2c70f87703c842f25';

function npx(args: string[], withSecrets: boolean): string {
  const env = { ...process.env };
  delete env.GOOGLE_MAPS_ANDROID_API_KEY;
  delete env.GOOGLE_MAPS_IOS_API_KEY;
  if (withSecrets) {
    env.GOOGLE_MAPS_ANDROID_API_KEY = STAND_IN_KEY;
    env.GOOGLE_MAPS_IOS_API_KEY = STAND_IN_IOS_KEY;
  }
  return execFileSync('npx', args, { cwd: ROOT, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
}

function runtime(platform: 'ios' | 'android', withSecrets: boolean): string {
  const hash = JSON.parse(npx(['expo-updates', 'fingerprint:generate', '--platform', platform], withSecrets)).hash;
  expect(hash).toMatch(/^[0-9a-f]{40}$/);
  return hash;
}

function config(withSecrets: boolean) {
  return JSON.parse(npx(['expo', 'config', '--json', '--type', 'prebuild'], withSecrets));
}

function mapsOptions(cfg: { plugins?: unknown[] }) {
  const entry = (cfg.plugins ?? []).find((p) => Array.isArray(p) && p[0] === 'react-native-maps');
  return (entry as [string, { androidGoogleMapsApiKey?: string; iosGoogleMapsApiKey?: string }] | undefined)?.[1];
}

describe('the runtime ignores the two keys and google-services.json', () => {
  const hadFirebase = existsSync(FIREBASE);
  afterAll(() => {
    if (!hadFirebase) rmSync(FIREBASE, { force: true });
  });

  it('without them: the placeholder for each key — the iPhone’s in the map’s options too — and no Firebase file', () => {
    if (hadFirebase) return; // a real file is here; the comparison below still runs
    const cfg = config(false);
    expect(mapsOptions(cfg)?.androidGoogleMapsApiKey).toBe('sin-clave');
    // ⚠️ Present even without the key: Google's map is compiled into EVERY iPhone build.
    expect(mapsOptions(cfg)?.iosGoogleMapsApiKey).toBe('sin-clave');
    expect(cfg.extra?.google).toEqual({ android: 'sin-clave', ios: 'sin-clave' });
    expect(cfg.android?.googleServicesFile).toBeUndefined();
  }, 120_000);

  it('the same runtime with stand-ins for all three, on both platforms — each the field build’s', () => {
    const without = { ios: runtime('ios', false), android: runtime('android', false) };
    expect(without.android).toBe(RUNTIME_DE_SU_BUILD_ANDROID);
    expect(without.ios).toBe(RUNTIME_DE_SU_BUILD_IOS);

    if (!hadFirebase) writeFileSync(FIREBASE, JSON.stringify({ project_info: { project_id: 'prueba' } }));
    const cfg = config(true);
    expect(mapsOptions(cfg)?.androidGoogleMapsApiKey).toBe(STAND_IN_KEY);
    expect(mapsOptions(cfg)?.iosGoogleMapsApiKey).toBe(STAND_IN_IOS_KEY);
    expect(cfg.extra?.google).toEqual({ android: STAND_IN_KEY, ios: STAND_IN_IOS_KEY });
    expect(cfg.android?.googleServicesFile).toBe('./google-services.json');

    expect(runtime('ios', true)).toBe(without.ios);
    expect(runtime('android', true)).toBe(without.android);
  }, 240_000);
});

describe('the icon and the splash are this app’s own, and hashed (`10.5-iv-b-i`; 1.0.1)', () => {
  // ⚠️ Until 1.0.1 the top-level icon — Android's below 8 — stayed Wera Tienda's, so Android's runtime did not
  // read this app's icon (`10.5-iv-b-i`). The 1.0.1 builds move both runtimes for the blue splash (the owner's
  // word of 2026-12-07), so the top-level icon became this app's own in the same change.
  it('`ios.icon` and the top-level icon are this app’s file, and so is the splash’s picture', () => {
    const app = JSON.parse(readFileSync(join(ROOT, 'app.json'), 'utf8')).expo;
    expect(app.ios.icon).toBe('./assets/images/icon.png');
    expect(app.icon).toBe('./assets/images/icon.png');
    const splash = (app.plugins as unknown[]).find((p): p is [string, { image: string }] => Array.isArray(p) && p[0] === 'expo-splash-screen');
    expect(splash?.[1].image).toBe('./assets/images/splash-icon.png');
  });

  // ⚠️ The iPhone icon's key is still taken out of the config's text before hashing; its file is hashed — and,
  // since 1.0.1, the top-level icon's (the same file) and the splash's for both platforms.
  it('both runtimes read the icon’s file and the splash’s', async () => {
    const files = async (platform: 'ios' | 'android') => {
      const print = await createFingerprintAsync(ROOT, { platforms: [platform], debug: true });
      return (print.sources as { filePath?: string }[]).map((source) => source.filePath).filter(Boolean);
    };
    for (const platform of ['ios', 'android'] as const) {
      const leidos = await files(platform);
      expect(leidos, platform).toContain('assets/images/icon.png');
      expect(leidos, platform).toContain('assets/images/splash-icon.png');
    }
  }, 120_000);
});
