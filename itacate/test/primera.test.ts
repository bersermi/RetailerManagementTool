import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { firstTime, type DeviceStore } from '@/lib/store';
import { ES } from '@/strings';
import {
  COW_BOX,
  ICON_VIEW_UNITS,
  MARK_UNITS,
  OPENING,
  OPENING_KEY,
  SELLO,
  SPLASH_FADE_MS,
  SPLASH_IMAGE_WIDTH,
  SPLASH_VIEW_UNITS,
  SQUARE_SIDE,
  VACA_DEL_SPLASH,
  esperaDe,
  openingLength,
  settledScale,
} from '@/theme/apertura';
import { PALETTE } from '@/theme/palette';

import { opaqueColours, readPng } from './png';

// ============================================================================
// THE FIRST RUN — the owner's word of 2026-12-07, *"It isn't showing the animation of the cow as
// with Wera Cocina"*: the family-shell page's first run, drawn for both siblings (ruled
// 2026-11-05) and built for Wera Cocina alone (`10.5-v-d`, `cocina/test/primera.test.ts`) —
// the cow's opening on the neighbours' blue with *Descubre los sabores, a mejor precio*, then
// *Empezar* (`10.9p-ii-a`, *Crear cuenta* before it) and *Ya tengo cuenta*, on *Entrar*'s half.
//
// The guard's moves are `test/guard.test.ts`'s. What is pinned here: the opening starts on the
// splash's own frame — its size AND ITS COLOUR, read off the picture `app.json` names — and ends
// on the icon's picture; it plays once per phone; it is Wera Cocina's, step for step; and each
// screen hands on to the next, read as text. ⚠️ WHAT THIS CANNOT SEE (ADR-035 §2.11): a frame
// move, or the router land — the emulator and his phones.
// ============================================================================

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const read = (path: string) => readFileSync(join(ROOT, path), 'utf8');
const bytes = (path: string) => readFileSync(join(ROOT, path)).toString('base64');
const code = (path: string) => read(join('itacate/src', path)).replace(/^\s*\/\/.*$/gm, '');
/** A file with its comments gone and its spacing folded — to compare a copy with its twin. */
const fold = (text: string) => text.replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ').trim();

const app = JSON.parse(read('itacate/app.json')) as { expo: { plugins: (string | [string, { image?: string; imageWidth?: number; backgroundColor?: string }])[] } };
const splash = app.expo.plugins.find((p): p is [string, { image?: string; imageWidth?: number; backgroundColor?: string }] => Array.isArray(p) && p[0] === 'expo-splash-screen');

describe('the opening starts where the splash leaves her', () => {
  it('uses the width the splash draws its picture at', () => {
    expect(splash?.[1].imageWidth).toBe(SPLASH_IMAGE_WIDTH);
  });

  it('on the splash’s own ground — this app’s', () => {
    expect(splash?.[1].backgroundColor).toBe(PALETTE.fondo);
  });

  // ⚠️ The splash is native: an update cannot change it, so the colour the opening starts on is the
  // colour of the picture the build in her hand draws — this tree's `app.json`, this tree's runtime.
  it('and on the cow’s colour in the picture the splash draws', () => {
    const image = splash?.[1].image ?? '';
    const picture = readPng(image);
    const [cow] = opaqueColours(picture);
    expect(cow[0]).toBe(VACA_DEL_SPLASH);
    // One colour on nothing: the cow and her anti-aliased edge, no second ink.
    expect(picture.channels).toBe(4);
  });

  it('uses the view boxes the splash and the icon are drawn from', () => {
    const script = read('store/cocina-itacate/render.sh');
    const splashBox = /cat > "\$WORK\/app-splash\.html"[\s\S]*?viewBox="(-?\d+) (-?\d+) (\d+) (\d+)"/.exec(script);
    const iconBox = /cat > "\$WORK\/app-icon\.html"[\s\S]*?viewBox="(-?\d+) (-?\d+) (\d+) (\d+)"/.exec(script);
    expect(splashBox?.[3]).toBe(String(SPLASH_VIEW_UNITS));
    expect(iconBox?.slice(1)).toEqual(['-70', '-70', String(ICON_VIEW_UNITS), String(ICON_VIEW_UNITS)]);
    expect(read('brand/wera-mark.svg')).toContain(`viewBox="0 0 ${MARK_UNITS} ${MARK_UNITS}"`);
    // Wera Tienda's splash is drawn from the same box (`brand/render-icons.sh`), so either picture fits.
    expect(read('app/src/theme/apertura.ts')).toMatch(new RegExp(`SPLASH_VIEW_UNITS = ${SPLASH_VIEW_UNITS};`));
  });

  it('puts the whole mark at the size the splash shows it, and the icon square around it', () => {
    expect(COW_BOX).toBeCloseTo(158.58, 1);
    expect(SQUARE_SIDE / COW_BOX).toBeCloseTo(ICON_VIEW_UNITS / MARK_UNITS, 6);
    expect(SQUARE_SIDE * settledScale(SELLO)).toBeCloseTo(SELLO, 6);
  });

  it('ends on the icon: the cream cow on this app’s blue — the iPhone’s icon’s two colours', () => {
    const icon = readPng('assets/images/icon.png');
    const [ground] = opaqueColours(icon);
    expect(ground[0]).toBe(PALETTE.accion);
    const apertura = code('ui/Apertura.tsx');
    expect(apertura).toMatch(/borderRadius: SQUARE_SIDE \* SQUARE_CORNER, backgroundColor: PALETTE\.accion/);
  });

  it('with Wera Cocina’s steps, which are Wera’s, over in under two seconds', () => {
    const cocina = read('cocina/src/theme/apertura.ts');
    for (const [key, value] of Object.entries(OPENING)) {
      expect(cocina, key).toMatch(new RegExp(`${key}: ${value.toLocaleString('en-US').replace(',', '_')},`));
    }
    expect(cocina).toMatch(new RegExp(`SELLO = ${SELLO};`));
    expect(openingLength()).toBeLessThan(2_000);
    expect(openingLength()).toBeGreaterThan(1_000);
  });

  it('on Android, after the splash’s own fade — expo-splash-screen’s default, read off its source', () => {
    const kotlin = read('node_modules/expo-splash-screen/android/src/main/java/expo/modules/splashscreen/SplashScreenModule.kt');
    expect(kotlin).toMatch(new RegExp(`val duration: Long = ${SPLASH_FADE_MS}L`));
    expect(read('node_modules/expo-splash-screen/build/SplashScreen.types.d.ts')).toMatch(/@platform ios\s+\* @default false\s+\*\/\s+fade\?: boolean;/);
    expect(esperaDe('android')).toBe(SPLASH_FADE_MS);
    expect(esperaDe('ios')).toBe(0);
    const apertura = code('ui/Apertura.tsx');
    // The five steps, each after the fade.
    expect((apertura.match(/ESPERA \+ OPENING\.\w+From,\s*with(Timing|Sequence)\(/g) ?? []).length).toBe(5);
    expect(openingLength() - OPENING.squareFrom).toBeLessThan(2_000);
  });

  it('drawing Wera’s cream cow, byte for byte — the splash’s colour by tint, so no second picture', () => {
    expect(bytes('itacate/src/marca/vaca-crema.png')).toBe(bytes('app/src/marca/vaca-crema.png'));
    const apertura = code('ui/Apertura.tsx');
    expect(apertura).toMatch(/require\('@\/marca\/vaca-crema\.png'\)/);
    expect(apertura).toMatch(/tintColor: VACA_DEL_SPLASH/);
  });

  it('is Wera Cocina’s part, but for the cow’s first colour — every fix its phones needed comes with it', () => {
    const otra = fold(read('cocina/src/ui/Apertura.tsx'))
      .replace('tintColor: PALETTE.accion', 'tintColor: VACA_DEL_SPLASH')
      .replace(/\bverde\b/g, 'delSplash')
      .replace('SQUARE_SIDE, esperaDe,', 'SQUARE_SIDE, VACA_DEL_SPLASH, esperaDe,');
    expect(fold(read('itacate/src/ui/Apertura.tsx'))).toBe(otra);
  });
});

describe('with large text on a short phone', () => {
  it('the words and the buttons share one column that scrolls — neither is placed over the other', () => {
    const apertura = code('ui/Apertura.tsx');
    expect(apertura).toMatch(/<ScrollView[\s\S]*flexGrow: 1,\s*justifyContent: 'space-between'[\s\S]*<\/ScrollView>/);
    expect(apertura).toMatch(/<Animated\.View style=\{arriba\}>\{palabras\}<\/Animated\.View>\s*<Animated\.View style=\{abajo\}>\{botones\}<\/Animated\.View>/);
  });
});

describe('it plays once per phone', () => {
  function memoria(): DeviceStore & { readonly datos: Map<string, string> } {
    const datos = new Map<string, string>();
    return {
      datos,
      getItem: (k) => datos.get(k) ?? null,
      setItem: (k, v) => void datos.set(k, v),
      removeItem: (k) => void datos.delete(k),
    };
  }

  it('the first time, and never again', () => {
    const store = memoria();
    expect(firstTime(store, OPENING_KEY)).toBe(true);
    expect(firstTime(store, OPENING_KEY)).toBe(false);
    expect(store.datos.get(OPENING_KEY)).toBe('1');
  });

  it('and not at all where nothing can be remembered — an opening on every launch is worse than none', () => {
    expect(firstTime(undefined, OPENING_KEY)).toBe(false);
    const sorda: DeviceStore = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
    expect(firstTime(sorda, OPENING_KEY)).toBe(false);
  });

  it('asked once, as the screen mounts', () => {
    expect(code('app/(auth)/hola.tsx')).toMatch(/const \[plays\] = useState\(\(\) => firstTime\(deviceStore\(\), OPENING_KEY\)\);/);
  });

  it('`firstTime` is Wera Cocina’s, code for code', () => {
    const cuerpo = (text: string) => fold(text.slice(text.indexOf('export function firstTime(')));
    expect(cuerpo(read('itacate/src/lib/store.ts'))).toBe(cuerpo(read('cocina/src/lib/store.ts')));
  });
});

describe('the splash lets go where she will see the screen', () => {
  it('held from the root’s module; let go by the opening once its cow is in, and by the guard everywhere else', () => {
    const root = code('app/_layout.tsx');
    expect(root).toMatch(/^holdSplash\(\);$/m);
    expect(root).toMatch(/if \(ready && pathname !== '\/hola'\) releaseSplash\(\);/);
    expect(code('app/(auth)/hola.tsx')).toMatch(/onCargada=\{releaseSplash\}/);
    expect(code('ui/Apertura.tsx')).toMatch(/useEffect\(\(\) => \{\s*if \(!listo\) return;\s*onCargada\(\);/);
  });

  it('is Wera’s, below its header', () => {
    expect(fold(read('itacate/src/lib/splash.ts'))).toBe(fold(read('app/src/lib/splash.ts')));
  });
});

describe('each screen hands on to the next', () => {
  it('the opening: her app’s name and line, then *Empezar*, with no form, and *Ya tengo cuenta*', () => {
    const hola = code('app/(auth)/hola.tsx');
    expect(hola).toMatch(/\{ES\.nombre\}[\s\S]*\{ES\.lema\}/);
    expect(hola).toMatch(/label=\{ES\.hola\.empezar\} busy=\{ocupado\} onPress=\{\(\) => void entrar\(\)\}/);
    expect(hola).toMatch(/label=\{ES\.hola\.tengo\}\s*onPress=\{\(\) => \{\s*if \(!ocupado\) router\.push\(\{ pathname: '\/entrar', params: \{ cuenta: 'tengo' \} \}\);/);
  });

  it('*Entrar* opens on the half she picked, with *Volver* to the opening, and the account’s one sentence where the line was', () => {
    const entrar = code('app/(auth)/entrar.tsx');
    expect(entrar).toMatch(/useState\(cuenta !== 'tengo'\)/);
    expect(entrar).toMatch(/volver=\{router\.canGoBack\(\) \? \{ label: ES\.hola\.volver, onPress: \(\) => !busy && router\.back\(\) \} : null\}/);
    expect(entrar).toMatch(/\{ES\.hola\.misma\}/);
    expect(entrar).not.toMatch(/ES\.lema/);
  });

  // `10.9p-ii-a`: accepting is said beside the button that does it, with both pages one tap away.
  it('under *Empezar*, what tapping it accepts, with the two pages', () => {
    expect(`${ES.hola.aceptas}${ES.hola.terminos}${ES.hola.yEl}${ES.auth.aviso}${ES.hola.punto}`).toBe(
      'Al empezar aceptas los Términos de uso y el Aviso de privacidad.',
    );
    const hola = code('app/(auth)/hola.tsx');
    const orden = ['ES.hola.empezar', 'abrir(TERMINOS_URL)', 'ES.hola.terminos', 'abrir(AVISO_URL)', 'ES.auth.aviso', 'ES.hola.tengo', 'ES.hola.misma'].map((s) => hola.indexOf(s));
    expect(orden.every((at) => at > 0)).toBe(true);
    expect([...orden].sort((a, b) => a - b)).toEqual(orden);
  });

  it('with no signal it says so and sends nothing; where it may not start without an account, *Crear cuenta*', () => {
    const hola = code('app/(auth)/hola.tsx');
    expect(hola).toMatch(/setEsperaSenal\(senal === false\);\s*if \(senal === false\) return;/);
    expect(hola.indexOf('if (senal === false) return;')).toBeLessThan(hola.indexOf('await empezar()'));
    expect(hola).toMatch(/esperaSenal && senal === false \? ES\.auth\.errors\.offline : problema/);
    expect(hola).toMatch(/if \(entrada\.kind === 'crear'\) router\.push\('\/entrar'\);/);
  });

  it('in the words it shares with Wera Cocina', () => {
    const cocina = /\n {2}hola: \{[\s\S]*?\n {2}\},/.exec(read('cocina/src/strings.ts'))?.[0] ?? '';
    for (const clave of ['tengo', 'misma', 'volver'] as const) expect(cocina).toContain(`${clave}: '${ES.hola[clave]}'`);
  });
});
