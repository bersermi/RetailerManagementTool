import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { redirectSystemPath } from '@/app/+native-intent';
import { RUTA_DE_COCINA, SITIO, cocinaDelEnlace, cocinaDelReferente, rutaDelEnlace } from '@/lib/enlaces';

// ============================================================================
// A KITCHEN'S ADDRESS ON TU-WERA.COM OPENS ITACATE ON HER PAGE. Plan task `10.9c` (G40).
//
// ⚠️ THREE PLACES MUST SAY THE SAME HOST AND PATH, AND NOTHING FAILS WHEN THEY DRIFT — the link just opens
// the browser: Itacate's `app.json` (the iPhone's `applinks:` and Android's link filter, baked into the
// build), the site's two files (`site/.well-known/`, published by `site.yml`), and `@/lib/enlaces`, which
// turns the address into her page's route. This reads all three. ⚠️ WHAT IT CANNOT SAY: that a phone
// opens Itacate — Android's `pm get-app-links mx.wera.vecino` reading `verified`, and a tap on an iPhone,
// are the instruments (the handbook); `docs/checks/5R-d-ii-site-live.sh` reads what the domain serves.
// ============================================================================

const app = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8')).expo;
const sitio = (f: string) => readFileSync(new URL(`../../site/${f}`, import.meta.url), 'utf8');

const ID = '3f2a9c1e-5b7d-4e8f-9a0b-1c2d3e4f5a6b';
const ENLACE = `https://tu-wera.com/cocina/?k=${ID}&n=Fonda%20Do%C3%B1a%20Mari`;

/** Apple's id for this app: the team that signs its builds (read off its ad hoc profile, 2026-11-18), and its id. */
const EQUIPO_DE_APPLE = 'RGWA74UM3G';
/**
 * The key EAS signs Itacate's builds with — the `preview` APKs and the `production` bundle Play receives
 * (read off both with `apksigner` and `keytool`, 2026-11-18). An app installed FROM Play never carries it.
 */
const LLAVE_DE_EAS = '0B:6D:44:CC:65:01:E4:00:33:DE:89:F2:39:13:DF:59:99:66:56:81:B0:D1:3F:D1:CA:D8:19:42:60:38:EA:03';
/**
 * ⚠️ PLAY SIGNS WHAT IT INSTALLS WITH THREE KEYS OF ITS OWN (its *quantum-ready* signing): one for Android 16
 * and below, and a pair — classical and post-quantum — for Android 17 and up. Read in Play Console →
 * *Protected with Play* → *App signing* → *Copy all certificate fingerprints*, 2026-12-12; its own *Digital
 * Asset Links JSON* box shows the first alone. One missing here, and those phones open the site's page.
 */
const LLAVES_DE_PLAY = [
  '6A:4A:EC:B5:48:A4:A7:CA:54:2C:C3:AB:71:18:E9:45:92:EF:EA:9D:EE:D0:F4:D9:8A:58:02:7F:D6:51:0A:CE',
  '7C:20:E8:C5:AC:C0:31:E1:E0:97:2D:5A:6B:02:34:92:5B:8D:AB:F0:75:53:29:7C:EB:95:40:42:B2:A9:95:D9',
  'DB:BA:3D:DB:42:B8:55:13:D8:74:E8:84:C5:AA:B0:F9:8E:72:20:D5:56:71:94:59:B9:0F:9A:6C:18:01:94:07',
];

describe('a kitchen’s address, read', () => {
  it('her id, from `k`, whatever else the address carries', () => {
    expect(cocinaDelEnlace(ENLACE)).toBe(ID);
    expect(cocinaDelEnlace(`https://tu-wera.com/cocina/?n=Mari&k=${ID.toUpperCase()}`)).toBe(ID);
    expect(cocinaDelEnlace(`https://TU-WERA.com/cocina/?k=${ID}#arriba`)).toBe(ID);
    expect(cocinaDelEnlace(`  https://tu-wera.com/cocina/?k=${ID}  `)).toBe(ID);
  });

  it('the app’s own scheme, as the site’s *Ya tengo Itacate* sends it, and an id in the path', () => {
    expect(cocinaDelEnlace(`mx.wera.vecino://cocina/${ID}`)).toBe(ID);
    expect(cocinaDelEnlace(`https://tu-wera.com/cocina/${ID}/`)).toBe(ID);
  });

  it('becomes her page’s route — the one the list opens', () => {
    expect(rutaDelEnlace(ENLACE)).toBe(`/cocina/${ID}`);
    // The route is `(vecino)/cocina/[id]`, and it takes the door's id as it is.
    expect(readFileSync(new URL('../src/app/(vecino)/cocina/[id].tsx', import.meta.url), 'utf8')).toMatch(/useLocalSearchParams<\{ id: string \}>/);
  });

  it('anything that is not a kitchen’s address is not one', () => {
    for (const otro of [
      'mx.wera.vecino://auth/callback?code=abc',
      `http://tu-wera.com/cocina/?k=${ID}`,
      `https://www.tu-wera.com/cocina/?k=${ID}`,
      `https://tu-wera.com.mx/cocina/?k=${ID}`,
      `https://otro.com/https://tu-wera.com/cocina/?k=${ID}`,
      `https://tu-wera.com/privacidad/?k=${ID}`,
      'https://tu-wera.com/cocina/?n=Mari',
      'https://tu-wera.com/cocina/?k=no-es-un-id',
      'https://tu-wera.com/cocina/?k=%E0%A4%A',
      '/cocina/abc',
      '',
    ]) {
      expect(cocinaDelEnlace(otro), otro).toBeNull();
    }
  });
});

describe('every link the phone hands Itacate (`+native-intent`)', () => {
  it('a kitchen’s goes to her page; the sign-in’s return, and anything else, as it came', () => {
    expect(redirectSystemPath({ path: ENLACE, initial: true })).toBe(`/cocina/${ID}`);
    expect(redirectSystemPath({ path: ENLACE, initial: false })).toBe(`/cocina/${ID}`);
    for (const igual of ['mx.wera.vecino://auth/callback#access_token=x', 'mx.wera.vecino://', '/apartados', 'https://tu-wera.com/']) {
      expect(redirectSystemPath({ path: igual, initial: true })).toBe(igual);
    }
  });
});

describe('the three places agree on one host and one path', () => {
  it('the build: the iPhone’s associated domain, and Android’s verified filter on the path alone', () => {
    expect(app.ios.associatedDomains).toEqual([`applinks:${SITIO}`]);
    expect(app.android.intentFilters).toEqual([
      {
        action: 'VIEW',
        autoVerify: true,
        data: [{ scheme: 'https', host: SITIO, pathPrefix: RUTA_DE_COCINA }],
        category: ['BROWSABLE', 'DEFAULT'],
      },
    ]);
  });

  it('the iPhone’s file names this app, signed by its team, on the same path and nothing wider', () => {
    const aasa = JSON.parse(sitio('.well-known/apple-app-site-association'));
    expect(aasa.applinks.details).toHaveLength(1);
    const [d] = aasa.applinks.details;
    expect(d.appIDs).toEqual([`${EQUIPO_DE_APPLE}.${app.ios.bundleIdentifier}`]);
    expect(d.components.map((c: { '/': string }) => c['/'])).toEqual([`${RUTA_DE_COCINA}*`]);
  });

  it('Android’s file names this package, the key EAS signs it with and Play’s three, and no other', () => {
    const links = JSON.parse(sitio('.well-known/assetlinks.json'));
    expect(links).toHaveLength(1);
    expect(links[0].relation).toEqual(['delegate_permission/common.handle_all_urls']);
    expect(links[0].target.namespace).toBe('android_app');
    expect(links[0].target.package_name).toBe(app.android.package);
    expect(links[0].target.sha256_cert_fingerprints).toEqual([LLAVE_DE_EAS, ...LLAVES_DE_PLAY]);
  });

  it('the page on the site sits at that path, and opens Itacate by the app’s own scheme', () => {
    const pagina = sitio('cocina/index.html');
    expect(pagina).toContain(`'${app.scheme}://cocina/' + id`);
    // It reads `k` and `n` — the two names `@/lib/enlaces` documents — and nothing else of the address.
    expect(pagina).toMatch(/q\.get\('n'\)/);
    expect(pagina).toMatch(/q\.get\('k'\)/);
    expect(pagina.match(/q\.get\('/g)).toHaveLength(2);
  });
});

describe('⚠️ `10.9p-iv`: the kitchen of the poster, through the store', () => {
  const archivo = (p: string) => readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8');

  it('what the site’s own script puts on Google Play’s link is what the app reads back', () => {
    const pagina = sitio('cocina/index.html');
    const guion = /<script>([\s\S]*?)<\/script>/.exec(pagina)![1];
    const href = /<a id="play" href="([^"]+)"/.exec(pagina)![1];
    const correr = (search: string) => {
      const nodos: Record<string, { textContent: string; hidden: boolean; attrs: Record<string, string> }> = {};
      const nodo = (id: string) => (nodos[id] ??= { textContent: '', hidden: true, attrs: id === 'play' ? { href } : {} });
      const document = {
        title: '',
        getElementById: (id: string) => ({
          set textContent(t: string) { nodo(id).textContent = t; },
          set hidden(h: boolean) { nodo(id).hidden = h; },
          getAttribute: (k: string) => nodo(id).attrs[k],
          setAttribute: (k: string, v: string) => { nodo(id).attrs[k] = v; },
        }),
      };
      new Function('window', 'document', 'URLSearchParams', guion)({ location: { search } }, document, URLSearchParams);
      return new URL(nodo('play').attrs.href);
    };
    const tienda = correr(`?k=${ID.toUpperCase()}&n=Mari`);
    expect(tienda.searchParams.get('id')).toBe(app.android.package);
    expect(cocinaDelReferente(tienda.searchParams.get('referrer'))).toBe(ID);
    // An address with no kitchen, or with something else in its place, leaves the link as it was.
    for (const otra of ['', '?k=no-es-un-id', '?k=%26id%3Dotra.app']) expect(correr(otra).href, otra).toBe(new URL(href).href);
  });

  it('decoded or still encoded once; Play’s own words, or anything else, are nobody’s', () => {
    expect(cocinaDelReferente(`k=${ID}`)).toBe(ID);
    expect(cocinaDelReferente(`k%3D${ID}`)).toBe(ID);
    expect(cocinaDelReferente(`utm_source=x&k=${ID}`)).toBe(ID);
    for (const otro of ['utm_source=google-play&utm_medium=organic', '', 'k=', 'k=abc', '%E0%A4%A', null, undefined]) {
      expect(cocinaDelReferente(otro), String(otro)).toBeNull();
    }
  });

  it('it is asked only while nobody has been in on this phone, and a link that named a kitchen wins', () => {
    const raiz = archivo('app/_layout.tsx');
    expect(raiz).toMatch(/if \(dentro\) \{\s*gastarTienda\(\);\s*return;/);
    expect(raiz).toMatch(/if \(vive && cocina !== null && despues\.current === null\)/);
    // *Empezar* gives the store a moment before anyone is in.
    expect(archivo('app/(auth)/hola.tsx')).toMatch(/await esperarTienda\(\);\s*const entrada = await empezar\(\);/);
    expect(archivo('lib/deLaTienda.ts')).toMatch(/Platform\.OS !== 'android' \|\| readKey\(deviceStore\(\), TIENDA_KEY\) !== null\) return null;/);
    // Used once: nor does signing out and in again, with the app still open, bring that kitchen back.
    expect(archivo('lib/deLaTienda.ts')).toMatch(/function gastarTienda\(\)[^}]*pregunta = Promise\.resolve\(null\);\s*\}/);
  });

  it('the scanner opens the poster’s kitchen, and never while a reward is being claimed', () => {
    const escanear = archivo('app/(vecino)/escanear.tsx');
    expect(escanear).toMatch(/premioId === null \? cocinaDelEnlace\(texto\) : null;/);
    // ⚠️ `dismissTo` finds a page by its name: only for the kitchen whose page is under the scanner.
    expect(escanear).toMatch(/if \(cartel === cocinaId\?\.toLowerCase\(\)\) router\.dismissTo\(pagina\);\s*else router\.replace\(pagina\);/);
  });
});
