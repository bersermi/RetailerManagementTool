import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

// ============================================================================
// WHO THIS APP IS, TO THE STORES AND TO SIGN-IN. Plan task `10.2a`.
//
// ⚠️ THE ID BECOMES PERMANENT AT THE FIRST UPLOAD to Google Play or App Store
// Connect — ruled by the owner on 2026-10-27 (plan `10.2a`). It is also
// the deep-link scheme, as in Wera (`app/src/auth/oauth.ts`): a sign-in that
// leaves for Google comes back to `<id>://auth/callback`, a string the Supabase
// dashboard must also hold. Three copies of one string drifting apart is the
// failure, so this reads `app.json` and requires one.
//
// And what this app may ask the person for: the camera (photos of what a fonda
// publishes, and since `10.9c` a code it scans), notifications, and — since
// `10.5d-i` — her location only while the app is open, with the owner's sentence
// of 2026-12-02 (once blocked: plan `10.2a`). The module is in the build so
// `10.5d-iii` ships by update; nothing asks for it until then (`buscar.test.ts`
// holds that no file in `src/` imports it). Never in the background, never the
// microphone.
// ============================================================================

const app = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8')).expo;
const ID = 'mx.wera.cocina';

describe('identity', () => {
  it('one id: iOS bundle, Android package and the sign-in scheme', () => {
    expect(app.ios.bundleIdentifier).toBe(ID);
    expect(app.android.package).toBe(ID);
    expect(app.scheme).toBe(ID);
  });

  it('a runtime that is a fingerprint, as Wera’s', () => {
    expect(app.runtimeVersion).toEqual({ policy: 'fingerprint' });
  });
});

describe('what it may ask for', () => {
  const plugins: unknown[] = app.plugins;
  const named = (name: string) =>
    plugins.find((p) => p === name || (Array.isArray(p) && p[0] === name));

  it('notifications, and the camera with a Spanish reason and no gallery or microphone', () => {
    expect(named('expo-notifications')).toBeTruthy();
    const [, camera] = named('expo-image-picker') as [string, Record<string, unknown>];
    expect(camera.cameraPermission).toMatch(/cámara/);
    expect(camera.photosPermission).toBe(false);
    expect(camera.microphonePermission).toBe(false);
  });

  it('`10.9c`: ONE camera sentence — two plugins write it, and an iPhone shows whichever ran last', () => {
    const [, fotos] = named('expo-image-picker') as [string, Record<string, unknown>];
    const [, escaner] = named('expo-camera') as [string, Record<string, unknown>];
    expect(escaner.cameraPermission).toBe(fotos.cameraPermission);
    // It names both uses: her photos, and a code — the kitchen's she joins, a customer's (`10.9e`).
    expect(escaner.cameraPermission).toMatch(/fotos/);
    expect(escaner.cameraPermission).toMatch(/escanear el código/);
    expect(escaner.microphonePermission).toBe(false);
    expect(escaner.recordAudioAndroid).toBe(false);
  });

  it('`10.9c`: printing and sharing in the build, for the counter poster (`10.9e`) — at Wera’s own ranges', () => {
    const cocina = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).dependencies;
    const wera = JSON.parse(readFileSync(new URL('../../app/package.json', import.meta.url), 'utf8')).dependencies;
    for (const m of ['expo-print', 'expo-sharing']) expect(cocina[m], m).toBe(wera[m]);
  });

  it('`10.5d-i`: location only while the app is open — the owner’s sentence alone, nothing “always”, no background, no motion asked — only Apple’s required sentence', () => {
    const [, location] = named('expo-location') as [string, Record<string, unknown>];
    expect(location.locationWhenInUsePermission).toBe(
      'Wera Cocina usa tu ubicación solo mientras tienes la app abierta, para ubicar tu cocina.',
    );
    expect(location.locationAlwaysAndWhenInUsePermission).toBe(false);
    expect(location.locationAlwaysPermission).toBe(false);
    // ⚠️ `10.5b-vi-d` (2026-12-06): Apple refused build 5 for lacking this sentence (ITMS-90683) —
    // `ExpoLocation` links `CMMotionActivityManager`. The app never asks for motion; the sentence
    // says so, and the neighbours' app carries the same words with its own name.
    expect(location.motionUsagePermission).toBe('Wera Cocina no usa los datos de movimiento de tu teléfono.');
    const itacate = JSON.parse(readFileSync(new URL('../../itacate/app.json', import.meta.url), 'utf8')).expo;
    const theirs = (itacate.plugins as unknown[]).find((p) => Array.isArray(p) && p[0] === 'expo-location') as [string, Record<string, unknown>];
    expect(theirs[1].motionUsagePermission).toBe('Wera no usa los datos de movimiento de tu teléfono.');
    expect(location.isIosBackgroundLocationEnabled).toBe(false);
    expect(location.isAndroidBackgroundLocationEnabled).toBe(false);
    expect(location.isAndroidForegroundServiceEnabled).toBe(false);
  });

  // ⚠️ Google's precise-location rule binds from 2027-01-27 (Play Console Help, answer 17033915), and nothing in
  // this app asks for a location: the precise permission leaves the build (card wera-mx/pendientes#25). The
  // approximate one stays, for one reading at her counter if it ever ships.
  it('Android: the approximate location only, while the app is open — never the precise one, never in the background', () => {
    const blocked = app.android.blockedPermissions as string[];
    expect(blocked).not.toContain('android.permission.ACCESS_COARSE_LOCATION');
    for (const p of ['ACCESS_FINE_LOCATION', 'ACCESS_BACKGROUND_LOCATION', 'FOREGROUND_SERVICE_LOCATION']) {
      expect(blocked).toContain(`android.permission.${p}`);
    }
    const itacate = JSON.parse(readFileSync(new URL('../../itacate/app.json', import.meta.url), 'utf8')).expo;
    expect(itacate.android.blockedPermissions).not.toContain('android.permission.ACCESS_FINE_LOCATION');
  });

  it('`10.5d-i`: `expo-location` at the neighbours’ app’s exact version — one copy in the shared tree, no range', () => {
    const cocina = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).dependencies;
    const itacate = JSON.parse(readFileSync(new URL('../../itacate/package.json', import.meta.url), 'utf8')).dependencies;
    expect(cocina['expo-location']).toMatch(/^\d+\.\d+\.\d+$/);
    expect(cocina['expo-location']).toBe(itacate['expo-location']);
  });
});

// `10.5b-vi-d`'s first line, built by `10.5b-vi-c` (2026-12-03): THE LANGUAGE IT DECLARES — SPANISH, AND ONLY
// SPANISH. Apple's App Store lists an app's languages from the `.lproj` folders in its bundle (Apple's
// engineers, on its developer forums); with none, it listed Wera Tienda 1.2.0 as English only. Expo writes
// `es.lproj/InfoPlist.strings` only for a locale with at least one key, so the key is the name under the icon,
// and it must be the app's own name or the phone would show another. Spanish is also the development region,
// so nothing in the bundle names English. ⚠️ The system's own words inside the app (Apple's button, a text
// box's menu) still follow the PHONE's language: measured 2026-12-03 on a Simulator whose first language is
// English, with this build. Android's store takes its language from the listing; Expo writes an empty
// `values-b+es/strings.xml` there. Read inside each build before the release builds.
describe('the language it declares', () => {
  it('one localization, `es`, carrying only the app’s own name, and Spanish as the development region', () => {
    expect(Object.keys(app.locales ?? {})).toEqual(['es']);
    expect(app.locales.es).toEqual({ ios: { CFBundleDisplayName: app.name } });
    expect(app.ios.infoPlist.CFBundleDevelopmentRegion).toBe('es');
  });
});
