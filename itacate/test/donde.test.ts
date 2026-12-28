import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { distanciaTexto, metrosEntre } from '@/lib/distancia';
import {
  FIRMA_ANDROID,
  GEOCODING_URL,
  ID_DE_LA_APP,
  cabecerasDeLaApp,
  claveDe,
  codigoPostalDe,
  preguntaDeSuDireccion,
  respuestaDeGeocoding,
  urlDeGeocodificar,
  urlDelCodigoPostal,
} from '@/lib/google';
import { husoDe } from '@/lib/huso';
import {
  CODIGO_DE_MUESTRA,
  centroDeBusqueda,
  comoPedirla,
  mensajeDelCodigo,
  motivoDe,
  ofreceMuestra,
  origenDe,
  permisoDe,
  puntoDeOrigen,
} from '@/lib/ubicacion';
import { CP_DE_LA_ZONA_PREFERIDA, RECTANGULO, RECTANGULO_PREFERIDO, ZONA_PREFERIDA, enLaZona } from '@/lib/zona';
import { ES } from '@/strings';

// ============================================================================
// WHERE SHE IS, HOW FAR EACH KITCHEN IS, AND WHAT ITACATE ASKS GOOGLE. Plan task
// `10.5-iv-a-i`.
//
// ⚠️ THE RULINGS HELD HERE: her location never leaves the phone (2026-11-04, night);
// declined or approximate, her postal code (2026-11-03); outside Wera Cocina's search
// zone, *Itacate aún no llega a tu zona* (2026-11-04, night); a kitchen with no point
// placed by her phone, for her alone, and nothing of Google's kept (the plan's row,
// Service Specific Terms §6.3.2). What Google answers Itacate's own package and
// signature was measured on 2026-11-05 (the plan's status log) — no suite reaches
// Google.
// ============================================================================

const SRC = fileURLToPath(new URL('../src', import.meta.url));
const read = (path: string) => readFileSync(join(SRC, path), 'utf8');
const code = (path: string) => read(path).replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');

function sources(dir = SRC): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? sources(path) : /\.tsx?$/.test(name) ? [path] : [];
  });
}
const files = sources().map((path) => ({ name: path.slice(SRC.length + 1), text: readFileSync(path, 'utf8') }));

const ZOCALO = { latitude: 19.4326, longitude: -99.1332 };

describe('what her answer allows', () => {
  it('no, approximate or precise — read from the permission, not guessed from a fix', () => {
    expect(permisoDe({ granted: false })).toBe('negada');
    expect(permisoDe({ granted: true, ios: { accuracy: 'full' } })).toBe('precisa');
    expect(permisoDe({ granted: true, ios: { accuracy: 'reduced' } })).toBe('aproximada');
    expect(permisoDe({ granted: true, android: { accuracy: 'fine' } })).toBe('precisa');
    expect(permisoDe({ granted: true, android: { accuracy: 'coarse' } })).toBe('aproximada');
  });
});

describe('*Usar mi ubicación* — her way back to her location (found on the emulator)', () => {
  it('asks again where the phone still allows it, else opens her app in Settings; not found, asks again', () => {
    expect(comoPedirla('sin-permiso', true)).toBe('preguntar');
    expect(comoPedirla('sin-permiso', false)).toBe('ajustes');
    expect(comoPedirla('aproximada', true)).toBe('ajustes');
    expect(comoPedirla('sin-ubicacion', false)).toBe('otra-vez');
  });

  it('a request that fails is *not found*, never a *no* — and the button is drawn under the box', () => {
    const ubicacion = code('lib/useUbicacion.ts');
    expect(ubicacion).toMatch(/if \(permiso === null\) return setDonde\(\{ kind: 'sin-ubicacion' \}\);/);
    expect(ubicacion).toMatch(/setPuedePreguntar\(permiso\.canAskAgain\);/);
    const list = code('app/(vecino)/(tabs)/index.tsx');
    expect(list).toMatch(/origen\.kind === 'pide-codigo' && \(\s*<BotonLleno label=\{ES\.cerca\.usarUbicacion\}[^>]*onPress=\{usarUbicacion\}/);
  });
});

describe('where the list is measured from', () => {
  const cp = { cp: '06400', punto: { latitude: 19.45, longitude: -99.16 } };

  it('her location inside the zone — unless she picked a postal code, which wins even with it on (`10.5-v-b`)', () => {
    expect(origenDe({ kind: 'aqui', punto: ZOCALO }, null)).toEqual({ kind: 'aqui', punto: ZOCALO });
    // The owner's answer 5 of 2026-11-05: *"We can let the user pick the codigo postal or use her location"*.
    expect(origenDe({ kind: 'aqui', punto: ZOCALO }, cp)).toEqual({ kind: 'codigo', ...cp });
    expect(origenDe({ kind: 'buscando' }, cp)).toEqual({ kind: 'codigo', ...cp });
  });

  it('declined, approximate or not found: her postal code, and why it is asked', () => {
    expect(origenDe({ kind: 'sin-permiso' }, null)).toEqual({ kind: 'pide-codigo', porque: 'sin-permiso' });
    expect(origenDe({ kind: 'aproximada' }, null)).toEqual({ kind: 'pide-codigo', porque: 'aproximada' });
    expect(origenDe({ kind: 'sin-ubicacion' }, null)).toEqual({ kind: 'pide-codigo', porque: 'sin-ubicacion' });
    expect(origenDe({ kind: 'aproximada' }, cp)).toEqual({ kind: 'codigo', ...cp });
    expect(motivoDe('sin-permiso')).toBe('Sin tu ubicación, escribe tu código postal y te mostramos lo que hay cerca.');
    expect(motivoDe('aproximada')).toMatch(/^Tu teléfono solo nos deja ver tu ubicación aproximada\./);
  });

  // `10.5b-vi-g`: the zone is all of Mexico — Puebla is in it now; outside it is abroad.
  it('outside the zone: Wera aún no llega a tu zona — unless she typed a code inside it', () => {
    const habana = { latitude: 23.1136, longitude: -82.3666 };
    expect(origenDe({ kind: 'aqui', punto: habana }, null)).toEqual({ kind: 'fuera' });
    expect(origenDe({ kind: 'aqui', punto: habana }, cp)).toEqual({ kind: 'codigo', ...cp });
    const puebla = { latitude: 19.0414, longitude: -98.2063 };
    expect(origenDe({ kind: 'aqui', punto: puebla }, null)).toEqual({ kind: 'aqui', punto: puebla });
  });

  it('nothing to measure from while her phone is still asked', () => {
    expect(origenDe({ kind: 'buscando' }, null)).toEqual({ kind: 'buscando' });
    expect(puntoDeOrigen({ kind: 'buscando' })).toBeNull();
    expect(puntoDeOrigen({ kind: 'fuera' })).toBeNull();
    expect(puntoDeOrigen({ kind: 'codigo', ...cp })).toEqual(cp.punto);
  });

  // ⚠️ `10.5-iv-b-iii`: *BUSCAR EN ESTA ZONA* — his question of 2026-11-19, evening, and his *"yes"* to its shape.
  it('a zone of the map she searched wins over her location and her postal code, while it lasts', () => {
    const zona = { latitude: 19.47, longitude: -99.18 };
    expect(origenDe({ kind: 'aqui', punto: ZOCALO }, null, zona)).toEqual({ kind: 'zona', punto: zona, fuera: false });
    expect(origenDe({ kind: 'aqui', punto: ZOCALO }, cp, zona)).toEqual({ kind: 'zona', punto: zona, fuera: false });
    expect(origenDe({ kind: 'buscando' }, null, zona)).toEqual({ kind: 'zona', punto: zona, fuera: false });
    expect(puntoDeOrigen({ kind: 'zona', punto: zona, fuera: false })).toEqual(zona);
    // Without one, her pick as before.
    expect(origenDe({ kind: 'aqui', punto: ZOCALO }, cp, null)).toEqual({ kind: 'codigo', ...cp });
  });

  it('a zone outside Wera Cocina’s: *Wera aún no llega a esa zona.* — no list, but the button still measures from it', () => {
    const habana = { latitude: 23.1136, longitude: -82.3666 };
    const origen = origenDe({ kind: 'aqui', punto: ZOCALO }, null, habana);
    expect(origen).toEqual({ kind: 'zona', punto: habana, fuera: true });
    expect(puntoDeOrigen(origen)).toBeNull();
    expect(centroDeBusqueda(origen)).toEqual(habana);
    // `10.5b-vi-g`: a zone of the map in Monterrey is a list now.
    const monterrey = { latitude: 25.6866, longitude: -100.3161 };
    expect(origenDe({ kind: 'aqui', punto: ZOCALO }, null, monterrey)).toEqual({ kind: 'zona', punto: monterrey, fuera: false });
  });

  it('the button’s kilometre is measured from the list’s point — and with no list, there is no button', () => {
    expect(centroDeBusqueda({ kind: 'aqui', punto: ZOCALO })).toEqual(ZOCALO);
    expect(centroDeBusqueda({ kind: 'codigo', ...cp })).toEqual(cp.punto);
    expect(centroDeBusqueda({ kind: 'buscando' })).toBeNull();
    expect(centroDeBusqueda({ kind: 'pide-codigo', porque: 'sin-permiso' })).toBeNull();
    expect(centroDeBusqueda({ kind: 'fuera' })).toBeNull();
  });
});

describe('the zone — Wera Cocina’s search zone: all of Mexico since `10.5b-vi-g` (his word of 2026-12-08)', () => {
  it('every corner of Mexico, and the edges of the countries around', () => {
    expect(enLaZona(ZOCALO)).toBe(true);
    expect(enLaZona({ latitude: 19.2826, longitude: -99.6557 })).toBe(true); // Toluca
    expect(enLaZona({ latitude: 19.0414, longitude: -98.2063 })).toBe(true); // Puebla
    expect(enLaZona({ latitude: 20.6597, longitude: -103.3496 })).toBe(true); // Guadalajara
    expect(enLaZona({ latitude: 32.5149, longitude: -117.0382 })).toBe(true); // Tijuana
    expect(enLaZona({ latitude: 21.1619, longitude: -86.8515 })).toBe(true); // Cancún
    expect(enLaZona({ latitude: 14.9054, longitude: -92.2631 })).toBe(true); // Tapachula
    expect(enLaZona({ latitude: 32.7157, longitude: -117.1611 })).toBe(true); // San Diego: a box's cost
    expect(enLaZona({ latitude: 34.0522, longitude: -118.2437 })).toBe(false); // Los Angeles
    expect(enLaZona({ latitude: 23.1136, longitude: -82.3666 })).toBe(false); // La Habana
    expect(RECTANGULO.low.latitude).toBeLessThan(RECTANGULO.high.latitude);
  });

  it('and where Geocoding leans: Mexico City and the State of Mexico, as Wera Cocina’s does', () => {
    expect(ZONA_PREFERIDA).toBe('-100.62,18.36,-98.59,20.29');
    expect(CP_DE_LA_ZONA_PREFERIDA.test('06400')).toBe(true);
    expect(CP_DE_LA_ZONA_PREFERIDA.test('44100')).toBe(false);
  });

  it('and the neighbour outside it reads that Wera is in Mexico only', () => {
    expect(ES.cerca.fueraDeZona).toBe('Wera aún no llega a tu zona.');
    expect(ES.cerca.fueraDeZonaDetalle).toBe('Por ahora está solo en México.');
  });
});

describe('from abroad — *Ver cocinas en Ciudad de México*', () => {
  const AQUI = { kind: 'aqui', punto: { latitude: 14.6349, longitude: -90.5069 } } as const; // Guatemala, inside the box
  const raiz = join(SRC, '../..');

  it('is offered outside the zone, and inside its box on a phone whose clock is not Mexico’s', () => {
    expect(ofreceMuestra({ kind: 'fuera' }, null)).toBe(true);
    expect(enLaZona(AQUI.punto)).toBe(true);
    for (const huso of ['America/Guatemala', 'America/Chicago', 'America/Los_Angeles', 'America/Bogota', 'UTC']) {
      expect(ofreceMuestra(AQUI, husoDe(huso))).toBe(true);
      expect(ofreceMuestra({ kind: 'pide-codigo', porque: 'sin-permiso' }, husoDe(huso))).toBe(true);
    }
  });

  it('is never offered to a neighbour in Mexico, while her phone is asked, or once it looks there', () => {
    for (const huso of ['America/Mexico_City', 'America/Tijuana', 'America/Cancun', 'Mexico/General']) {
      expect(ofreceMuestra(AQUI, husoDe(huso))).toBe(false);
      expect(ofreceMuestra({ kind: 'pide-codigo', porque: 'sin-permiso' }, husoDe(huso))).toBe(false);
    }
    expect(ofreceMuestra({ kind: 'buscando' }, null)).toBe(false);
    expect(ofreceMuestra(origenDe(AQUI, CODIGO_DE_MUESTRA), null)).toBe(false);
  });

  it('looks from the demo kitchen’s own point and code, inside the zone', () => {
    const demo = readFileSync(join(raiz, 'docs/runbooks/cocina-demo.mjs'), 'utf8');
    const { cp, punto } = CODIGO_DE_MUESTRA;
    expect(demo).toContain(`p_postal_code: '${cp}'`);
    expect(demo).toContain(`{ p_lat: ${punto.latitude}, p_lng: ${punto.longitude} }`);
    expect(enLaZona(punto)).toBe(true);
  });

  it('reads the clock as Wera Cocina does', () => {
    const cuerpo = (app: string) => {
      const texto = readFileSync(join(raiz, app, 'src/lib/huso.ts'), 'utf8');
      return texto.slice(texto.indexOf('/** Mexico'));
    };
    expect(cuerpo('itacate')).toBe(cuerpo('cocina'));
    expect(cuerpo('itacate').length).toBeGreaterThan(500);
  });
});

describe('how far — a straight line, on her phone', () => {
  it('a degree of latitude is the mean Earth’s, and the arithmetic is symmetric', () => {
    expect(metrosEntre({ latitude: 0, longitude: 0 }, { latitude: 1, longitude: 0 })).toBeCloseTo(111_195.08, 1);
    const angel = { latitude: 19.427, longitude: -99.1677 };
    expect(metrosEntre(ZOCALO, angel)).toBeCloseTo(metrosEntre(angel, ZOCALO), 6);
    expect(metrosEntre(ZOCALO, angel)).toBeGreaterThan(3600);
    expect(metrosEntre(ZOCALO, angel)).toBeLessThan(3700);
    expect(metrosEntre(ZOCALO, ZOCALO)).toBe(0);
  });

  it('as she reads it: 50 m at least, 350 m, 1.2 km, 12 km', () => {
    expect(distanciaTexto(0)).toBe('50 m');
    expect(distanciaTexto(349)).toBe('350 m');
    expect(distanciaTexto(974)).toBe('950 m');
    expect(distanciaTexto(975)).toBe('1 km');
    expect(distanciaTexto(1250)).toBe('1.3 km');
    expect(distanciaTexto(9940)).toBe('9.9 km');
    expect(distanciaTexto(9960)).toBe('10 km');
    expect(distanciaTexto(12_400)).toBe('12 km');
  });
});

describe('what Itacate asks Google — as Itacate, never as Wera Cocina', () => {
  it('names this app: its id, and its test builds’ signature as the handbook recorded it for the key', () => {
    expect(ID_DE_LA_APP).toBe('mx.wera.vecino');
    expect(cabecerasDeLaApp('ios')).toEqual({ 'X-Ios-Bundle-Identifier': 'mx.wera.vecino' });
    expect(cabecerasDeLaApp('android')).toEqual({ 'X-Android-Package': 'mx.wera.vecino', 'X-Android-Cert': FIRMA_ANDROID });
    const handbook = readFileSync(new URL('../../docs/HANDBOOK.md', import.meta.url), 'utf8');
    const recorded = /`mx\.wera\.vecino` with `([0-9A-F:]{59})`/.exec(handbook)?.[1];
    expect(recorded, 'the handbook’s step 10 lists the signature the key accepts for Itacate').toBeDefined();
    expect((recorded as string).replace(/:/g, '')).toBe(FIRMA_ANDROID);
  });

  it('only with a key that looks like one — the build’s placeholder asks nothing', () => {
    expect(claveDe('sin-clave')).toBeNull();
    expect(claveDe(undefined)).toBeNull();
    expect(claveDe(`AIza${'x'.repeat(35)}`)).toBe(`AIza${'x'.repeat(35)}`);
  });

  it('a kitchen’s address, as she wrote it — never without its street', () => {
    const direccion = { street: 'Sabino', number: '12', colonia: 'Santa María la Ribera', city: 'Cuauhtémoc', postalCode: '06400' };
    expect(preguntaDeSuDireccion(direccion)).toBe('Sabino 12, Santa María la Ribera, Cuauhtémoc, 06400');
    expect(preguntaDeSuDireccion({ ...direccion, number: '', city: '' })).toBe('Sabino, Santa María la Ribera, 06400');
    expect(preguntaDeSuDireccion({ ...direccion, street: '' })).toBeNull();
  });

  it('Geocoding in Spanish, Mexico only, leaning on the preferred zone — unless the address’s postal code is from elsewhere', () => {
    const url = new URL(urlDeGeocodificar('Sabino 12, 06400', 'CLAVE'));
    expect(`${url.origin}${url.pathname}`).toBe(GEOCODING_URL);
    expect(Object.fromEntries(url.searchParams)).toEqual({
      address: 'Sabino 12, 06400',
      language: 'es',
      region: 'mx',
      components: 'country:MX',
      bounds: `${RECTANGULO_PREFERIDO.low.latitude},${RECTANGULO_PREFERIDO.low.longitude}|${RECTANGULO_PREFERIDO.high.latitude},${RECTANGULO_PREFERIDO.high.longitude}`,
      key: 'CLAVE',
    });
    // `10.5b-vi-g`: a kitchen in Chihuahua's Cuauhtémoc is not pulled to Mexico City's.
    expect(new URL(urlDeGeocodificar('Juárez 100, Centro, Cuauhtémoc, 31500', 'CLAVE')).searchParams.has('bounds')).toBe(false);
  });

  it('her postal code: five digits, asked as a component — never her location', () => {
    expect(codigoPostalDe('06400')).toBe('06400');
    expect(codigoPostalDe(' 06 400 ')).toBe('06400');
    expect(codigoPostalDe('6400')).toBeNull();
    expect(codigoPostalDe('0640a')).toBeNull();
    const url = new URL(urlDelCodigoPostal('06400', 'CLAVE'));
    expect(Object.fromEntries(url.searchParams)).toEqual({ components: 'postal_code:06400|country:MX', language: 'es', region: 'mx', key: 'CLAVE' });
  });
});

describe('what Google answers', () => {
  const resultado = (lat: number, lng: number) => ({ geometry: { location: { lat, lng } } });

  it('its first point inside the zone', () => {
    const body = { status: 'OK', results: [resultado(23.11, -82.37), resultado(19.45, -99.16)] };
    expect(respuestaDeGeocoding(200, body)).toEqual({ kind: 'punto', punto: { latitude: 19.45, longitude: -99.16 } });
    // `10.5b-vi-g`: Puebla is in it now.
    expect(respuestaDeGeocoding(200, { status: 'OK', results: [resultado(19.04, -98.2)] })).toEqual({ kind: 'punto', punto: { latitude: 19.04, longitude: -98.2 } });
  });

  it('points only outside it: fuera — Wera aún no llega a esa zona', () => {
    expect(respuestaDeGeocoding(200, { status: 'OK', results: [resultado(23.11, -82.37)] })).toEqual({ kind: 'fuera' });
    expect(mensajeDelCodigo({ kind: 'fuera' })).toBe('Wera aún no llega a esa zona.');
  });

  it('nothing found, and Google’s refusals — a 200 whose status says so', () => {
    expect(respuestaDeGeocoding(200, { status: 'ZERO_RESULTS', results: [] })).toEqual({ kind: 'ninguna' });
    expect(respuestaDeGeocoding(200, { status: 'REQUEST_DENIED', error_message: 'not authorized' })).toEqual({ kind: 'falla' });
    expect(respuestaDeGeocoding(200, { status: 'OVER_QUERY_LIMIT' })).toEqual({ kind: 'falla' });
    expect(respuestaDeGeocoding(500, null)).toEqual({ kind: 'falla' });
    expect(respuestaDeGeocoding(200, { status: 'OK', results: [{ geometry: {} }] })).toEqual({ kind: 'ninguna' });
    expect(mensajeDelCodigo({ kind: 'ninguna' })).toBe('No encontramos ese código postal.');
    expect(mensajeDelCodigo({ kind: 'sin-senal' })).toBe('Sin conexión a internet. Intenta de nuevo en un momento.');
    expect(mensajeDelCodigo({ kind: 'falla' })).toBe('No pudimos buscar ese código postal. Intenta de nuevo.');
  });
});

describe('her location never leaves the phone, and nothing of Google’s is kept', () => {
  it('her location is asked by one module, and handed to the list alone', () => {
    const askers = files.filter((f) => /from 'expo-location'/.test(f.text)).map((f) => f.name);
    expect(askers).toEqual(['lib/useUbicacion.ts']);
    const users = files.filter((f) => /from '@\/lib\/useUbicacion'/.test(f.text)).map((f) => f.name);
    expect(users).toEqual(['app/(vecino)/(tabs)/index.tsx']);
  });

  // ⚠️ `10.5-v-b`: HER PICK — her location or a postal code — is set on *Tú* and read by
  // the list; a postal code's centre is a point, so it is held as her location is: in
  // memory, away from the pages, and while she searches from it her phone is not asked.
  it('her pick of where to search: in memory only, set on *Dónde buscar* and the list, read by the list, never by the pages', () => {
    const readers = files.filter((f) => /from '@\/lib\/DondeBuscarProvider'/.test(f.text)).map((f) => f.name);
    expect(readers.sort()).toEqual(
      ['app/(vecino)/(tabs)/index.tsx', 'app/(vecino)/(tabs)/tu.tsx', 'app/(vecino)/donde.tsx', 'app/_layout.tsx'].sort(),
    );
    const provider = code('lib/DondeBuscarProvider.tsx');
    expect(provider).not.toMatch(/localStorage|expo-sqlite|AsyncStorage|zustand|@\/api\//);
    // It belongs to the login that chose it.
    expect(provider).toMatch(/const codigo = eleccion\.quien === quien \? eleccion\.codigo : null;/);
    // ⚠️ `10.5-iv-b-iii`: so does a zone of the map she searched — and a pick on *Dónde buscar* lets it go.
    expect(provider).toMatch(/const zona = eleccion\.quien === quien \? eleccion\.zona : null;/);
    expect(provider).toMatch(/const elegirCodigo = useCallback\(\(nuevo: Codigo\) => setEleccion\(\{ quien, codigo: nuevo, zona: null \}\), \[quien\]\);/);
    expect(provider).toMatch(/const elegirUbicacion = useCallback\(\(\) => setEleccion\(\{ quien, codigo: null, zona: null \}\), \[quien\]\);/);
    // *Dónde buscar* and *Tú* never ask the phone where she is.
    for (const screen of ['app/(vecino)/donde.tsx', 'app/(vecino)/(tabs)/tu.tsx']) {
      expect(code(screen), screen).not.toMatch(/@\/lib\/useUbicacion'|expo-location/);
    }
    const list = code('app/(vecino)/(tabs)/index.tsx');
    // ⚠️ Since `10.5-iv-b-i`: never while she is signed out — the tab mounts for a frame before the guard moves her.
    expect(list).toMatch(/const \{ donde, otraVez, usarUbicacion \} = useDondeEstoy\(codigo === null && session !== null\);/);
    expect(list).toMatch(/const \{ session \} = useAuth\(\);/);
    // Since `10.5-iv-b-i` the box sits in the sheet over the map: a code placed is her pick, and the sheet comes half-way.
    expect(list).toMatch(/onLugar=\{enCodigo\}/);
    expect(list).toMatch(/function enCodigo\(nuevo: Codigo\) \{\s*Keyboard\.dismiss\(\);\s*elegirCodigo\(nuevo\);/);
    expect(code('lib/useUbicacion.ts')).toMatch(/if \(!activo\) return;/);
  });

  // ⚠️ `10.5-iv-a-ii`: a kitchen's page and a dish's show how far she is — the list's
  // number, handed over by `@/lib/DistanciasProvider` — and never learn where she is.
  it('her two pages read each kitchen’s distance from the list — a number per kitchen — and nothing that knows where she is', () => {
    const pages = ['app/(vecino)/cocina/[id].tsx', 'app/(vecino)/platillo/[cocina]/[oferta]/[linea].tsx'];
    const readers = files.filter((f) => /from '@\/lib\/DistanciasProvider'/.test(f.text)).map((f) => f.name);
    expect(readers.sort()).toEqual(['app/(vecino)/(tabs)/index.tsx', ...pages, 'app/_layout.tsx'].sort());
    for (const page of pages) {
      const text = code(page);
      expect(text, page).toMatch(/useDistancia\(/);
      expect(text, page).not.toMatch(/@\/lib\/(useUbicacion|ubicacion|useGoogle|google|DondeBuscarProvider)'|expo-location|usePonerDistancias/);
    }
    // ⚠️ `10.5-v-c-ii`: what the two pages draw is two components, handed the distance in
    // words — they read no distance, no location, nothing (Wera Cocina draws the same two).
    for (const part of ['ui/PaginaDeCocina.tsx', 'ui/PaginaDePlatillo.tsx', 'ui/FilaCocina.tsx']) {
      expect(code(part), part).not.toMatch(/@\/lib\/(useUbicacion|ubicacion|useGoogle|google|DondeBuscarProvider|DistanciasProvider|distancia)'|expo-location|@\/api\/hooks'/);
    }
    const writers = files.filter((f) => /=\s*usePonerDistancias\(\)/.test(code(f.name))).map((f) => f.name);
    expect(writers).toEqual(['app/(vecino)/(tabs)/index.tsx']);
    const provider = code('lib/DistanciasProvider.tsx');
    expect(provider).toMatch(/ReadonlyMap<string, number>/);
    expect(provider).not.toMatch(/Punto|latitude|longitude|@\/lib\/(useUbicacion|ubicacion|useGoogle)'/);
    expect(provider).not.toMatch(/localStorage|expo-sqlite|AsyncStorage|zustand/);
  });

  it('never Google’s *Location Accuracy* prompt — her GPS is enough, and that consent is not Itacate’s to ask for', () => {
    const ubicacion = code('lib/useUbicacion.ts');
    const calls = ubicacion.match(/Location\.(getCurrentPositionAsync|watchPositionAsync)\(/g) ?? [];
    expect(calls.length).toBe(2);
    expect((ubicacion.match(/mayShowUserSettingsDialog: false/g) ?? []).length).toBe(calls.length);
    // ⚠️ And the GPS itself: a balanced request is served by Google's network location,
    // which that prompt turns on — without it, no fix ever reached the emulator's list.
    expect((ubicacion.match(/accuracy: Location\.Accuracy\.High/g) ?? []).length).toBe(calls.length);
    expect(ubicacion).not.toMatch(/Accuracy\.Balanced/);
  });

  it('only while the app is open — no background location of any kind', () => {
    const ubicacion = code('lib/useUbicacion.ts');
    expect(ubicacion).not.toMatch(/Background|startLocationUpdatesAsync|Geofencing|TaskManager/);
    expect(ubicacion).toMatch(/if \(!enFrente\) return;/);
    expect(ubicacion).toMatch(/\}, \[vuelta, enFrente, activo\]\);/);
    const app = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8')).expo;
    expect(app.android.blockedPermissions).toEqual(
      expect.arrayContaining(['android.permission.ACCESS_BACKGROUND_LOCATION', 'android.permission.FOREGROUND_SERVICE_LOCATION']),
    );
  });

  it('the data layer sends nothing of hers or of Google’s: no module in `src/api/` reads where she is or what Google said', () => {
    for (const file of files.filter((f) => f.name.startsWith('api/'))) {
      expect(file.text, file.name).not.toMatch(/@\/lib\/(useUbicacion|useGoogle|google|ubicacion|distancia)'/);
    }
  });

  it('Google is asked from one module, and its answers stay in memory', () => {
    const askers = files.filter((f) => /\bfetch\(/.test(code(f.name))).map((f) => f.name);
    expect(askers).toEqual(['lib/useGoogle.ts']);
    const google = code('lib/useGoogle.ts');
    expect(google).toMatch(/staleTime: Infinity,\s*gcTime: Infinity,/);
    for (const file of files.filter((f) => /^(lib\/use|ui\/|app\/\(vecino\))/.test(f.name))) {
      expect(file.text, file.name).not.toMatch(/localStorage|expo-sqlite|persistQueryClient|AsyncStorage/);
    }
  });

  it('a kitchen’s photo is kept in memory, never on the phone’s disk', () => {
    expect(code('ui/Foto.tsx')).toMatch(/cachePolicy="memory"/);
  });

  it('a photo is asked for with her own session, and only from that kitchen’s own folder (`0076`’s rule)', () => {
    const hooks = code('api/hooks.ts');
    expect(hooks).toMatch(/if \(path === null \|\| token === null \|\| !isPicturePath\(path, kitchenId\)\) return null;/);
    expect(hooks).toMatch(/const token = session\?\.access_token \?\? null;/);
  });
});
