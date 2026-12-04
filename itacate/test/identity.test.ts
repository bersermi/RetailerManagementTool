import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

// ============================================================================
// WHO THIS APP IS, TO THE STORES AND TO SIGN-IN. Plan task `10.2a`.
//
// ⚠️ THE ID BECOMES PERMANENT AT THE FIRST UPLOAD to Google Play or App Store
// Connect — ruled by the owner on 2026-10-27 (plan `10.2a`). It says
// `vecino`, not the app's name, on purpose: *Itacate* waits on the owner's IMPI
// search, and a display name can change where an id cannot. It is also the
// deep-link scheme, as in Wera (`app/src/auth/oauth.ts`): a sign-in that leaves
// for Google comes back to `<id>://auth/callback`, a string the Supabase
// dashboard must also hold. This reads `app.json` and requires one string.
//
// And what this app may ask the person for: her location only while the app is
// open (to show what is near), notifications, and — since `10.9c` — the camera,
// to scan a kitchen's code (the loyalty card, `10.9e`: nothing asks it until
// then). Never in the background, never the microphone, never her photos.
// ============================================================================

const app = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8')).expo;
const ID = 'mx.wera.vecino';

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

  it('location while the app is open, with a Spanish reason — and nothing “always”', () => {
    const [, location] = named('expo-location') as [string, Record<string, unknown>];
    expect(location.locationWhenInUsePermission).toMatch(/ubicación/);
    expect(location.locationAlwaysAndWhenInUsePermission).toBe(false);
    expect(location.locationAlwaysPermission).toBe(false);
    expect(location.isIosBackgroundLocationEnabled).toBe(false);
    expect(location.isAndroidBackgroundLocationEnabled).toBe(false);
    expect(location.isAndroidForegroundServiceEnabled).toBe(false);
    expect(app.android.blockedPermissions).toContain('android.permission.ACCESS_BACKGROUND_LOCATION');
  });

  it('notifications, and never her photos', () => {
    expect(named('expo-notifications')).toBeTruthy();
    expect(named('expo-image-picker')).toBeUndefined();
  });

  it('`10.9c`: the camera, to scan a kitchen’s code — a Spanish reason, no microphone, no recording', () => {
    const [, camera] = named('expo-camera') as [string, Record<string, unknown>];
    expect(camera.cameraPermission).toBe('Wera usa la cámara para escanear el código de la cocina.');
    expect(camera.microphonePermission).toBe(false);
    expect(camera.recordAudioAndroid).toBe(false);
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
