import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { EMPTY_ADDRESS, type AddressForm } from '@/api/place';
import {
  ANCHO_CALLE_METROS,
  ANCHO_ZONA_MAX_METROS,
  CAMPOS_DE_DETALLES,
  CP_DE_LA_ZONA_PREFERIDA,
  DETALLES_URL,
  FIRMA_ANDROID,
  GEOCODING_URL,
  ID_DE_LA_APP,
  LIMITE_MS,
  MIN_LETRAS,
  PAUSA_MS,
  RECTANGULO,
  RECTANGULO_PREFERIDO,
  SUGERENCIAS_URL,
  ZONA_DE_BUSQUEDA,
  ZONA_PREFERIDA,
  anchoPara,
  cabecerasDeLaApp,
  cajasDe,
  calleDeGeocoding,
  claveDe,
  cuerpoDeSugerencias,
  destinoDeGeocoding,
  lugarDe,
  otraCalle,
  preguntaConSuDireccion,
  preguntaDe,
  preguntaDeDireccion,
  seInclina,
  sugerenciasDe,
  urlDeDetalles,
  urlDeGeocodificar,
  urlDeLaCalle,
  type Sugerencia,
} from '@/lib/google';
import { CLOSE_METRES } from '@/lib/mapa';
import { ES } from '@/strings';

// ============================================================================
// HER KITCHEN'S ADDRESS SEARCH, ON GOOGLE. Plan task `10.4g-i`, the owner's
// ruling of 2026-11-03 (LocationIQ's since `10.4c` and the phones' own since
// `10.4d` until then).
//
// ⚠️ WHAT ONLY A PHONE CAN SAY — that Google's map draws on an iPhone, that the
// suggestions draw over it, that a pick flies it, that the card reads well, that
// the form's list opens above the keyboard — is the `preview` build's (a build made
// on this Mac has no key: its map never moves, and it draws no search).
// Here: every value sent to Google, every answer read back, her five boxes from
// Google's parts, the street the card compares, and the rule a careless edit could
// break unseen: AN ANSWER ONLY MOVES THE MAP, and the pin is the middle she put
// there herself.
//
// The answers below are shaped like Google's own (Places API (New), Geocoding),
// read on 2026-11-03 with the iPhone key — the streets and towns are real, the
// coordinates rounded.
// ============================================================================

const SRC = fileURLToPath(new URL('../src', import.meta.url));
const code = (path: string) =>
  readFileSync(join(SRC, path), 'utf8')
    .replace(/^\s*\/\/.*$/gm, '')
    .replace(/\/\*[\s\S]*?\*\//g, '');

function sources(dir = SRC): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? sources(path) : /\.tsx?$/.test(name) ? [path] : [];
  });
}

const LUPE: AddressForm = { street: 'General Anaya', number: '17', colonia: 'San Bartolo Ameyalco', city: 'La Magdalena Contreras', postalCode: '10010' };

const SUGERENCIA: Sugerencia = {
  id: 'ChIJ-anaya-17',
  titulo: 'General Anaya 17',
  detalle: 'San Bartolo Ameyalco, La Magdalena Contreras, Ciudad de México, CDMX',
};

/** Places Autocomplete (New)'s answer: a place, then a query's own suggestion. */
const SUGERENCIAS = {
  suggestions: [
    {
      placePrediction: {
        place: 'places/ChIJ-anaya-17',
        placeId: 'ChIJ-anaya-17',
        text: { text: 'General Anaya 17, San Bartolo Ameyalco, La Magdalena Contreras, Ciudad de México, CDMX' },
        structuredFormat: {
          mainText: { text: 'General Anaya 17', matches: [{ endOffset: 16 }] },
          secondaryText: { text: 'San Bartolo Ameyalco, La Magdalena Contreras, Ciudad de México, CDMX' },
        },
        types: ['premise', 'geocode'],
      },
    },
    { queryPrediction: { text: { text: 'general anaya 17 restaurantes' } } },
  ],
};

const componente = (longText: string, ...types: string[]) => ({ longText, shortText: longText, types, languageCode: 'es' });

/** Place Details (New), Essentials, for the door above. */
const DETALLES = {
  id: 'ChIJ-anaya-17',
  location: { latitude: 19.3302, longitude: -99.2658 },
  viewport: { low: { latitude: 19.3289, longitude: -99.2671 }, high: { latitude: 19.3316, longitude: -99.2645 } },
  addressComponents: [
    componente('17', 'street_number'),
    componente('General Anaya', 'route'),
    componente('San Bartolo Ameyalco', 'sublocality_level_1', 'sublocality', 'political'),
    componente('Ciudad de México', 'locality', 'political'),
    componente('La Magdalena Contreras', 'administrative_area_level_3', 'political'),
    componente('Ciudad de México', 'administrative_area_level_1', 'political'),
    componente('México', 'country', 'political'),
    componente('10010', 'postal_code'),
  ],
};

const v3 = (long_name: string, ...types: string[]) => ({ long_name, short_name: long_name, types });

/** Geocoding's answer for her four parts. */
const GEOCODIFICADA = {
  status: 'OK',
  results: [
    {
      types: ['street_address'],
      formatted_address: 'General Anaya 17, San Bartolo Ameyalco, La Magdalena Contreras, 10010 Ciudad de México, CDMX, México',
      geometry: {
        location: { lat: 19.3302, lng: -99.2658 },
        location_type: 'ROOFTOP',
        viewport: { northeast: { lat: 19.3315, lng: -99.2645 }, southwest: { lat: 19.3289, lng: -99.2671 } },
      },
      address_components: [v3('17', 'street_number'), v3('General Anaya', 'route')],
    },
  ],
};

/** Geocoding's answer for the point under her pin: a door, then the street, then the colonia. */
const BAJO_EL_PIN = {
  status: 'OK',
  results: [
    { types: ['street_address'], address_components: [v3('17', 'street_number'), v3('General Anaya', 'route'), v3('San Bartolo Ameyalco', 'sublocality_level_1')] },
    { types: ['route'], address_components: [v3('Rosa Blanca', 'route')] },
    { types: ['sublocality_level_1', 'political'], address_components: [v3('San Bartolo Ameyalco', 'sublocality_level_1')] },
  ],
};

describe('the key', () => {
  it('is Google’s kind — AIza and 35 more — trimmed', () => {
    const clave = `AIza${'A1b2C3d4E5'.repeat(3)}x_-y5`;
    expect(clave).toHaveLength(39);
    expect(claveDe(` ${clave}\n`)).toBe(clave);
  });

  it('or none — the build’s placeholder, nothing, a value put in the wrong variable — and then no box is drawn', () => {
    expect(claveDe('sin-clave')).toBeNull();
    expect(claveDe(undefined)).toBeNull();
    expect(claveDe(null)).toBeNull();
    expect(claveDe('')).toBeNull();
    expect(claveDe('AIza')).toBeNull();
    expect(claveDe('pk.abc123')).toBeNull(); // LocationIQ's, before 10.4g-i
    expect(claveDe(`AIza${'x'.repeat(36)}`)).toBeNull();
    expect(claveDe(42)).toBeNull();
  });

  it('is sent with the app’s own name: the bundle id on an iPhone, the package and a fingerprint the key accepts on Android', () => {
    const appJson = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8')).expo;
    expect(ID_DE_LA_APP).toBe(appJson.ios.bundleIdentifier);
    expect(ID_DE_LA_APP).toBe(appJson.android.package);
    expect(cabecerasDeLaApp('ios')).toEqual({ 'X-Ios-Bundle-Identifier': 'mx.wera.cocina' });
    expect(cabecerasDeLaApp('android')).toEqual({ 'X-Android-Package': 'mx.wera.cocina', 'X-Android-Cert': FIRMA_ANDROID });
    // Expo's test-build fingerprint, as the handbook lists it for the key (step 10), without its colons.
    expect(FIRMA_ANDROID).toBe('4C:38:47:6F:5A:81:5C:5F:D5:7C:65:9F:17:B3:33:1E:CD:77:F1:D0'.replaceAll(':', ''));
  });

  it('reaches the search only from the config, each phone its own', () => {
    const hooks = code('lib/useGoogle.ts');
    expect(hooks).toMatch(/Constants\.expoConfig\?\.extra/);
    expect(hooks).toMatch(/export const CLAVE: string \| null = claveDe\(\s*Platform\.OS === 'web' \? CLAVE_DEL_NAVEGADOR : Platform\.OS === 'ios' \? CLAVES\.ios : CLAVES\.android,\s*\);/);
    expect(hooks).toMatch(/const APP = Platform\.OS === 'web' \? \{\} : cabecerasDeLaApp\(Platform\.OS\);/);
    expect(hooks).not.toMatch(/process\.env/);
  });
});

describe('what is asked, and when', () => {
  it('what she typed, on one line, from three letters on', () => {
    expect(MIN_LETRAS).toBe(3);
    expect(preguntaDe('Du')).toBeNull();
    expect(preguntaDe('  Du  ')).toBeNull();
    expect(preguntaDe('Dur')).toBe('Dur');
    expect(preguntaDe('  Durango   220,\nRoma  Norte ')).toBe('Durango 220, Roma Norte');
    expect(preguntaDe('Ñu')).toBeNull();
    expect(preguntaDe('Ñuñ')).toBe('Ñuñ');
  });

  it('after she pauses, and given up after eight seconds — a late suggestion is no use', () => {
    expect(PAUSA_MS).toBe(450);
    expect(LIMITE_MS).toBe(8_000);
  });

  // `10.5b-vi-g`: Mexico only by its country code, leaning on Mexico City and the State of
  // Mexico — never fenced in them again (`locationRestriction` until then).
  it('the suggestions: Mexico’s Spanish, Mexico only, leaning on the preferred zone, in her session', () => {
    expect(SUGERENCIAS_URL).toBe('https://places.googleapis.com/v1/places:autocomplete');
    expect(cuerpoDeSugerencias('General Anaya 17, San Bartolo Ameyalco', 'sesion-1')).toEqual({
      input: 'General Anaya 17, San Bartolo Ameyalco',
      languageCode: 'es-MX',
      regionCode: 'mx',
      includedRegionCodes: ['mx'],
      locationBias: { rectangle: { low: { latitude: 18.36, longitude: -100.62 }, high: { latitude: 20.29, longitude: -98.59 } } },
      sessionToken: 'sesion-1',
    });
    expect(JSON.stringify(cuerpoDeSugerencias('x x x', 's'))).not.toMatch(/locationRestriction/);
  });

  // ⚠️ A session ended by Essentials bills its first 12 requests and nothing after;
  // a field of a dearer tier bills it all at that tier.
  it('her pick’s details: Essentials’ fields alone, in the same session', () => {
    expect(CAMPOS_DE_DETALLES).toBe('id,location,viewport,addressComponents');
    const url = new URL(urlDeDetalles('ChIJ/anaya 17', 'sesion-1'));
    expect(`${url.origin}${url.pathname}`).toBe(`${DETALLES_URL}ChIJ%2Fanaya%2017`);
    expect(Object.fromEntries(url.searchParams)).toEqual({ languageCode: 'es-MX', regionCode: 'mx', sessionToken: 'sesion-1' });
  });

  it('Geocoding: the generally available one, in Spanish, Mexico only, leaning on the zone', () => {
    expect(GEOCODING_URL).toBe('https://maps.googleapis.com/maps/api/geocode/json');
    const url = new URL(urlDeGeocodificar('Niños Héroes 5 & Cía, Centro', 'AIza-clave'));
    expect(`${url.origin}${url.pathname}`).toBe(GEOCODING_URL);
    expect(Object.fromEntries(url.searchParams)).toEqual({
      address: 'Niños Héroes 5 & Cía, Centro',
      language: 'es',
      region: 'mx',
      components: 'country:MX',
      bounds: '18.36,-100.62|20.29,-98.59',
      key: 'AIza-clave',
    });
  });

  // `10.5b-vi-g`, measured 2026-12-08: *Juárez 100, Centro, Cuauhtémoc, 31500* — Chihuahua's
  // Cuauhtémoc — landed on Mexico City's while Geocoding leaned on it.
  it('Geocoding leans on the preferred zone unless her question ends in a postal code from elsewhere', () => {
    expect(seInclina('Sabino 120, Santa María la Ribera, Cuauhtémoc, 06400')).toBe(true);
    expect(seInclina('Lerdo 200, Centro, Toluca, 50000')).toBe(true);
    expect(seInclina('Morelos 15, Centro, Chalco, 56600')).toBe(true);
    expect(seInclina('Niños Héroes 5 & Cía, Centro')).toBe(true); // no postal code: the keyboard's Buscar
    expect(seInclina('Calle 16 300, Centro')).toBe(true); // a street's number is not a postal code
    expect(seInclina('Insurgentes Sur 10000')).toBe(true); // nor five digits inside a part
    expect(seInclina('Juárez 100, Centro, Cuauhtémoc, 31500')).toBe(false);
    expect(seInclina('Avenida Juárez 976, Centro, Guadalajara, 44100')).toBe(false);
    expect(seInclina('Morelos 200, Centro, Cuernavaca, 62000')).toBe(false);
    expect(seInclina('Avenida Tulum 100, SM 5, Cancún, 77500')).toBe(false);
    const sinLean = new URL(urlDeGeocodificar('Juárez 100, Centro, Cuauhtémoc, 31500', 'AIza-clave'));
    expect(Object.fromEntries(sinLean.searchParams)).toEqual({
      address: 'Juárez 100, Centro, Cuauhtémoc, 31500',
      language: 'es',
      region: 'mx',
      components: 'country:MX',
      key: 'AIza-clave',
    });
    expect(new URL(urlDeGeocodificar('Sabino 120, Cuauhtémoc, 06400', 'k')).searchParams.get('bounds')).toBe('18.36,-100.62|20.29,-98.59');
  });

  it('the postal codes that lean: Mexico City’s 01–16 and the State of Mexico’s 50–57, first two digits', () => {
    for (const cp of ['01000', '06400', '16090', '50000', '57999']) expect(CP_DE_LA_ZONA_PREFERIDA.test(cp), cp).toBe(true);
    for (const cp of ['00999', '17000', '20000', '44100', '49999', '58000', '62000', '0640', '064000']) {
      expect(CP_DE_LA_ZONA_PREFERIDA.test(cp), cp).toBe(false);
    }
  });

  it('the point under her pin, at the six decimals her pin is kept at', () => {
    const url = new URL(urlDeLaCalle({ latitude: 19.33021234, longitude: -99.2658 }, 'AIza-clave'));
    expect(Object.fromEntries(url.searchParams)).toEqual({ latlng: '19.330212,-99.265800', language: 'es', key: 'AIza-clave' });
  });

  // min_lon,min_lat,max_lon,max_lat. `10.5b-vi-g`, the owner's word of 2026-12-08: all of Mexico
  // (Mexico City and the State of Mexico from `10.4f`, 2026-11-02; the Valle de México before).
  describe('the search’s zone: all of Mexico', () => {
    const [minLon, minLat, maxLon, maxLat] = ZONA_DE_BUSQUEDA.split(',').map(Number);
    const dentro = (lat: number, lon: number) => lat > minLat && lat < maxLat && lon > minLon && lon < maxLon;
    const dms = (g: number, m: number, s: number) => g + m / 60 + s / 3600;

    it('holds INEGI’s extremes of the country, a hundredth of a degree to spare', () => {
      expect(ZONA_DE_BUSQUEDA).toBe('-118.47,14.53,-86.70,32.73');
      expect(maxLat).toBeGreaterThan(dms(32, 43, 6)); // the north: the Colorado, Baja California
      expect(minLat).toBeLessThan(dms(14, 32, 27)); // the south: the Suchiate, Chiapas
      expect(maxLon).toBeGreaterThan(-dms(86, 42, 36)); // the east: Isla Mujeres
      expect(minLon).toBeLessThan(-dms(118, 27, 24)); // the west: Isla Guadalupe
      for (const sobra of [maxLat - dms(32, 43, 6), dms(14, 32, 27) - minLat, maxLon + dms(86, 42, 36), -dms(118, 27, 24) - minLon]) {
        expect(sobra).toBeLessThan(0.02);
      }
    });

    it('is the rectangle an answer must fall in', () => {
      expect(RECTANGULO).toEqual({ low: { latitude: minLat, longitude: minLon }, high: { latitude: maxLat, longitude: maxLon } });
    });

    it('every state’s capital is in it — and Mexico City and the State of Mexico, as before', () => {
      for (const [lat, lon] of [
        [19.4326, -99.1332], // the Zócalo
        [19.2826, -99.6557], // Toluca
        [32.5149, -117.0382], // Tijuana
        [32.6245, -115.4523], // Mexicali
        [24.1426, -110.3128], // La Paz
        [29.0729, -110.9559], // Hermosillo
        [28.6353, -106.0889], // Chihuahua
        [25.6866, -100.3161], // Monterrey
        [20.6597, -103.3496], // Guadalajara
        [21.1619, -86.8515], // Cancún
        [20.9674, -89.5926], // Mérida
        [16.7531, -93.1156], // Tuxtla Gutiérrez
        [14.9054, -92.2631], // Tapachula
        [17.0732, -96.7266], // Oaxaca
      ]) {
        expect(dentro(lat, lon), `${lat},${lon}`).toBe(true);
      }
    });

    it('what is past Mexico’s extremes is out of it', () => {
      for (const [lat, lon] of [
        [34.0522, -118.2437], // Los Angeles
        [23.1136, -82.3666], // La Habana
        [4.711, -74.0721], // Bogotá
        [13.6929, -89.2182], // San Salvador
      ]) {
        expect(dentro(lat, lon), `${lat},${lon}`).toBe(false);
      }
    });

    // A rectangle: the honest cost of not drawing the country's outline. Google answers in
    // Mexico only (`includedRegionCodes`, `components`), so nothing from these comes back.
    it('a box, so the edges of the countries around come with it', () => {
      expect(dentro(32.7157, -117.1611)).toBe(true); // San Diego
      expect(dentro(14.6349, -90.5069)).toBe(true); // Ciudad de Guatemala
    });

    // A fonda anywhere in Mexico is inside it, so the box names no place.
    it('and when nothing is found, the box names no place', () => {
      expect(ES.mapa.ninguna).toBe('No encontramos esa calle. Escríbela de otra forma, o busca tu cocina en el mapa.');
      expect(ES.mapa.ninguna).not.toMatch(/Ciudad de México|Estado de México/);
    });
  });

  // `10.4f`'s box, kept as where the search leans (`10.5b-vi-g`).
  describe('the preferred zone: Mexico City and the State of Mexico', () => {
    const [minLon, minLat, maxLon, maxLat] = ZONA_PREFERIDA.split(',').map(Number);
    const dentro = (lat: number, lon: number) => lat > minLat && lat < maxLat && lon > minLon && lon < maxLon;
    const dms = (g: number, m: number, s: number) => g + m / 60 + s / 3600;

    it('holds INEGI’s extremes of the State of Mexico, a hundredth of a degree to spare (cuadro 1.1, 2021)', () => {
      expect(ZONA_PREFERIDA).toBe('-100.62,18.36,-98.59,20.29');
      expect(maxLat).toBeGreaterThan(dms(20, 17, 9));
      expect(minLat).toBeLessThan(dms(18, 22, 1));
      expect(maxLon).toBeGreaterThan(-dms(98, 35, 49));
      expect(minLon).toBeLessThan(-dms(100, 36, 47));
      expect(maxLat - dms(20, 17, 9)).toBeLessThan(0.02);
      expect(dms(18, 22, 1) - minLat).toBeLessThan(0.02);
    });

    it('is the rectangle the suggestions lean on', () => {
      expect(RECTANGULO_PREFERIDO).toEqual({ low: { latitude: minLat, longitude: minLon }, high: { latitude: maxLat, longitude: maxLon } });
    });

    it('and Mexico City whole — INEGI’s extremes of it too — and the State of Mexico’s towns', () => {
      for (const [lat, lon] of [
        [dms(19, 36, 0), -99.2], // Mexico City's north
        [dms(19, 3, 0), -99.1], // its south
        [19.4, -dms(98, 57, 0)], // its east
        [19.4, -dms(99, 22, 0)], // its west
        [19.2826, -99.6557], // Toluca
        [19.1951, -100.1309], // Valle de Bravo
        [18.6836, -100.1861], // Amatepec
        [19.7969, -99.0997], // Zumpango
      ]) {
        expect(dentro(lat, lon), `${lat},${lon}`).toBe(true);
      }
      expect(dentro(20.6597, -103.3496)).toBe(false); // Guadalajara: found, not leaned on
    });
  });
});

// ⚠️ MEASURED 2026-11-03: without her colonia, hers was among Google's five
// suggestions for 3 to 5 of the twenty addresses; with her colonia and alcaldía,
// 11 to 14 — and the first row on her block for 12.
describe('the colonia and city she gave', () => {
  it('are added from her form when she typed none', () => {
    expect(preguntaConSuDireccion('General Anaya 17', { colonia: ' San Bartolo  Ameyalco ', city: ' La Magdalena Contreras ' })).toBe(
      'General Anaya 17, San Bartolo Ameyalco, La Magdalena Contreras',
    );
  });

  // 10.4f, measured 2026-11-02: most of the State of Mexico's town centres have no colonia, and
  // across a state a street and number alone name a dozen towns — the city decides it.
  it('a town with no colonia: her city alone', () => {
    expect(preguntaConSuDireccion('Constitución 11', { colonia: '', city: 'Coyotepec' })).toBe('Constitución 11, Coyotepec');
  });

  it('what she typed is left alone when she typed a comma herself, or gave no form', () => {
    expect(preguntaConSuDireccion('Durango 220, Condesa', { colonia: 'Roma Norte', city: 'Cuauhtémoc' })).toBe('Durango 220, Condesa');
    expect(preguntaConSuDireccion('Durango 220', null)).toBe('Durango 220');
    expect(preguntaConSuDireccion('Durango 220', { colonia: '  ', city: '' })).toBe('Durango 220');
    expect(preguntaConSuDireccion('Du', { colonia: 'Roma Norte', city: 'Cuauhtémoc' })).toBeNull();
  });
});

describe('the map opens near her kitchen: the address she typed, asked once', () => {
  const lupe = { ...LUPE, street: ' General  Anaya ' };

  it('street and number, colonia, city, postcode — as she wrote them, as measured', () => {
    expect(preguntaDeDireccion(lupe)).toBe('General Anaya 17, San Bartolo Ameyalco, La Magdalena Contreras, 10010');
  });

  it('the colonia may be empty, as the form allows', () => {
    expect(preguntaDeDireccion({ ...lupe, colonia: '  ' })).toBe('General Anaya 17, La Magdalena Contreras, 10010');
  });

  it('nothing is asked while the address is not whole — the map stays on the city', () => {
    expect(preguntaDeDireccion(EMPTY_ADDRESS)).toBeNull();
    expect(preguntaDeDireccion({ ...lupe, number: '' })).toBeNull();
    expect(preguntaDeDireccion({ ...lupe, postalCode: '6700' })).toBeNull();
  });
});

describe('what Google suggests, read', () => {
  it('a place: its first line and its second, under its id', () => {
    expect(sugerenciasDe(200, SUGERENCIAS)).toEqual({ kind: 'sugerencias', sugerencias: [SUGERENCIA] });
  });

  it('a query’s own suggestion is no address, and a malformed row is skipped, never shown', () => {
    const body = {
      suggestions: [
        { queryPrediction: { text: { text: 'tacos' } } },
        { placePrediction: { placeId: '', structuredFormat: { mainText: { text: 'Sin id' } } } },
        { placePrediction: { placeId: 'ChIJ-x' } },
        null,
        { placePrediction: { placeId: 'ChIJ-y', text: { text: 'Morelos 2, San Antonio Culhuacán' } } },
      ],
    };
    expect(sugerenciasDe(200, body)).toEqual({
      kind: 'sugerencias',
      sugerencias: [{ id: 'ChIJ-y', titulo: 'Morelos 2, San Antonio Culhuacán', detalle: '' }],
    });
  });

  // Places (New) says "nothing" with a 200 and no list — not LocationIQ's 404.
  it('nothing found is a 200 with no list; a refused key or his project’s limit is a failure', () => {
    expect(sugerenciasDe(200, {})).toEqual({ kind: 'ninguna' });
    expect(sugerenciasDe(200, { suggestions: [] })).toEqual({ kind: 'ninguna' });
    expect(sugerenciasDe(200, null)).toEqual({ kind: 'ninguna' });
    expect(sugerenciasDe(403, { error: { status: 'PERMISSION_DENIED' } })).toEqual({ kind: 'falla' });
    expect(sugerenciasDe(429, { error: { status: 'RESOURCE_EXHAUSTED' } })).toEqual({ kind: 'falla' });
    expect(sugerenciasDe(400, {})).toEqual({ kind: 'falla' });
  });
});

describe('her pick: where the map flies, and her five boxes', () => {
  it('a door: block level, and the five boxes she would have typed — Mexico City’s alcaldía', () => {
    const lugar = lugarDe(200, DETALLES, SUGERENCIA, EMPTY_ADDRESS);
    expect(lugar).toEqual({
      punto: { latitude: 19.3302, longitude: -99.2658 },
      conNumero: true,
      anchoMetros: expect.any(Number),
      direccion: LUPE,
      // ⚠️ `10.5-i-b-ii`: Google's ID for the place, kept with its point — the details' own, else the suggestion's.
      placeId: 'ChIJ-anaya-17',
    });
    expect(anchoPara(lugar!)).toBe(CLOSE_METRES);
    expect(lugarDe(200, { ...DETALLES, id: 'ChIJ-anaya-17-nuevo' }, SUGERENCIA, EMPTY_ADDRESS)?.placeId).toBe('ChIJ-anaya-17-nuevo');
    expect(lugarDe(200, { ...DETALLES, id: undefined }, SUGERENCIA, EMPTY_ADDRESS)?.placeId).toBe('ChIJ-anaya-17');
  });

  it('a street with no number: about five blocks at least, and her number kept', () => {
    const calle = { ...DETALLES, addressComponents: DETALLES.addressComponents.filter((c) => !c.types.includes('street_number')) };
    const lugar = lugarDe(200, calle, SUGERENCIA, { ...EMPTY_ADDRESS, number: '17-B' })!;
    expect(lugar.conNumero).toBe(false);
    expect(lugar.direccion.number).toBe('17-B');
    expect(anchoPara(lugar)).toBe(ANCHO_CALLE_METROS);
  });

  it('outside the zone, without a point, or refused: nothing — the map stays where it is', () => {
    expect(lugarDe(200, { ...DETALLES, location: { latitude: 23.1136, longitude: -82.3666 } }, SUGERENCIA, EMPTY_ADDRESS)).toBeNull();
    // `10.5b-vi-g`: Guadalajara is in the zone now.
    expect(lugarDe(200, { ...DETALLES, location: { latitude: 20.6597, longitude: -103.3496 } }, SUGERENCIA, EMPTY_ADDRESS)?.punto).toEqual({
      latitude: 20.6597,
      longitude: -103.3496,
    });
    expect(lugarDe(200, { ...DETALLES, location: undefined }, SUGERENCIA, EMPTY_ADDRESS)).toBeNull();
    expect(lugarDe(200, { ...DETALLES, location: { latitude: '19.33', longitude: -99.26 } }, SUGERENCIA, EMPTY_ADDRESS)).toBeNull();
    expect(lugarDe(403, DETALLES, SUGERENCIA, EMPTY_ADDRESS)).toBeNull();
  });

  // Read off Google's answers on 2026-11-03, five State of Mexico towns.
  describe('the State of Mexico’s municipality', () => {
    it('is Google’s locality — Tepetlixpa, Toluca de Lerdo', () => {
      const tepetlixpa = [
        componente('5', 'street_number'),
        componente('Hidalgo', 'route'),
        componente('031', 'sublocality_level_3', 'sublocality', 'political'),
        componente('Tepetlixpa', 'locality', 'political'),
        componente('Estado de México', 'administrative_area_level_1', 'political'),
        componente('56880', 'postal_code'),
      ];
      expect(cajasDe(tepetlixpa, 'MZ 031, Tepetlixpa, Méx.', EMPTY_ADDRESS)).toEqual({
        street: 'Hidalgo',
        number: '5',
        colonia: '',
        city: 'Tepetlixpa',
        postalCode: '56880',
      });
    });

    it('but where Google puts the colonia there too, the town of the suggestion’s second line — Texcoco', () => {
      const texcoco = [
        componente('10', 'street_number'),
        componente('Calle Fray Pedro de Gante', 'route'),
        componente('020', 'sublocality_level_3', 'sublocality', 'political'),
        componente('Centro', 'sublocality_level_1', 'sublocality', 'political'),
        componente('Centro', 'locality', 'political'),
        componente('Estado de México', 'administrative_area_level_1', 'political'),
        componente('56100', 'postal_code'),
      ];
      expect(cajasDe(texcoco, 'MZ 020, Centro, Texcoco de Mora, Méx.', EMPTY_ADDRESS)).toEqual({
        street: 'Calle Fray Pedro de Gante',
        number: '10',
        colonia: 'Centro',
        city: 'Texcoco de Mora',
        postalCode: '56100',
      });
    });

    it('and none at all keeps the city she typed — Chalco’s pueblo is its colonia twice', () => {
      const chalco = [
        componente('15', 'street_number'),
        componente('Calle Morelos', 'route'),
        componente('Santa Maria Huexoculco', 'sublocality_level_1', 'sublocality', 'political'),
        componente('Santa María Huexoculco', 'locality', 'political'),
        componente('Estado de México', 'administrative_area_level_1', 'political'),
        componente('56646', 'postal_code'),
      ];
      const cajas = cajasDe(chalco, 'MZ 007, Santa Maria Huexoculco, Santa María Huexoculco, Méx.', { ...EMPTY_ADDRESS, city: 'Chalco' });
      expect(cajas.city).toBe('Chalco');
      expect(cajas.colonia).toBe('Santa Maria Huexoculco');
    });
  });

  // `10.5b-vi-g`: read off Google's answers on 2026-12-08 — outside the centre the city is
  // `locality`, and the second line ends in the state, short (*Jal.*, *Q.R.*) or whole.
  describe('the other states', () => {
    it('the city is Google’s locality — Guadalajara', () => {
      const guadalajara = [
        componente('976', 'street_number'),
        componente('Avenida Juárez', 'route'),
        componente('Zona Centro', 'sublocality_level_1', 'sublocality', 'political'),
        componente('Guadalajara', 'locality', 'political'),
        componente('Jalisco', 'administrative_area_level_1', 'political'),
        componente('44100', 'postal_code'),
      ];
      expect(cajasDe(guadalajara, 'Zona Centro, Guadalajara, Jal.', EMPTY_ADDRESS)).toEqual({
        street: 'Avenida Juárez',
        number: '976',
        colonia: 'Zona Centro',
        city: 'Guadalajara',
        postalCode: '44100',
      });
    });

    it('and where Google puts the colonia there too, the second line’s town before any state’s name', () => {
      const colonia = (ciudad: string, detalle: string) =>
        cajasDe(
          [componente('Centro', 'sublocality_level_1', 'sublocality', 'political'), componente('Centro', 'locality', 'political')],
          detalle,
          EMPTY_ADDRESS,
        ).city === ciudad;
      expect(colonia('Mérida', 'Centro, Mérida, Yuc.')).toBe(true);
      expect(colonia('Cancún', 'Supermanzana 5, Cancún, Q.R.')).toBe(true);
      expect(colonia('Cancún', 'Supermanzana 5, Cancún, Q. Roo')).toBe(true);
      expect(colonia('Tijuana', 'Zona Centro, Tijuana, B.C.')).toBe(true);
      expect(colonia('La Paz', 'Centro, La Paz, B.C.S.')).toBe(true);
      expect(colonia('San Pedro Garza García', 'Centro, San Pedro Garza García, N.L.')).toBe(true);
      expect(colonia('Ciudad Valles', 'Centro, Ciudad Valles, S.L.P.')).toBe(true);
      expect(colonia('Tierra Blanca', 'Centro, Tierra Blanca, Veracruz')).toBe(true);
      expect(colonia('Torreón', 'Centro, Torreón, Coahuila de Zaragoza')).toBe(true);
      expect(colonia('Uruapan', 'Centro, Uruapan, Michoacán de Ocampo')).toBe(true);
      expect(colonia('Españita', 'Centro, Españita, Tlax.')).toBe(true);
    });

    it('every state’s short form and whole name is read as a state, never as her city', () => {
      for (const estado of [
        'Ags.', 'B.C.', 'B.C.S.', 'Camp.', 'Chis.', 'Chih.', 'CDMX', 'Coah.', 'Col.', 'Dgo.', 'Gto.', 'Gro.', 'Hgo.', 'Jal.', 'Méx.',
        'Mich.', 'Mor.', 'Nay.', 'N.L.', 'Oax.', 'Pue.', 'Qro.', 'Q.R.', 'S.L.P.', 'Sin.', 'Son.', 'Tab.', 'Tamps.', 'Tlax.', 'Ver.',
        'Yuc.', 'Zac.', 'Aguascalientes', 'Baja California', 'Baja California Sur', 'Nuevo León', 'Quintana Roo', 'San Luis Potosí',
      ]) {
        const cajas = cajasDe([componente('Centro', 'locality', 'political'), componente('Centro', 'sublocality_level_1')], `Centro, Villa Hermosa, ${estado}`, EMPTY_ADDRESS);
        expect(cajas.city, estado).toBe('Villa Hermosa');
      }
    });
  });

  it('a part Google does not name keeps what she typed; a postcode that is not five digits is none', () => {
    const pocas = [componente('Unnamed Road', 'route'), componente('1001', 'postal_code')];
    expect(cajasDe(pocas, '', LUPE)).toEqual(LUPE);
    expect(cajasDe('nada', '', LUPE)).toEqual(LUPE);
  });

  // ⚠️ `10.4g-i`: the form's *Busca tu dirección* fills the boxes she already has on
  // her kitchen's screen — a number or a colonia left over from another address
  // would read as decided.
  it('but another street is another address: nothing she had is kept', () => {
    const otra = [
      componente('Calle Morelos', 'route'),
      componente('Santa María Huexoculco', 'locality', 'political'),
      componente('Estado de México', 'administrative_area_level_1', 'political'),
    ];
    expect(cajasDe(otra, 'Santa María Huexoculco, Méx.', LUPE)).toEqual({
      street: 'Calle Morelos',
      number: '',
      colonia: '',
      city: 'Santa María Huexoculco',
      postalCode: '',
    });
  });

  it('while her own street, written another way, keeps what Google does not name', () => {
    const suya = [componente('Calle General Anaya', 'route'), componente('San Bartolo Ameyalco', 'sublocality_level_1')];
    expect(cajasDe(suya, '', LUPE)).toEqual({ ...LUPE, street: 'Calle General Anaya' });
    // A street of a number is never another's: Calle 6 is not Calle 16.
    expect(cajasDe([componente('Calle 16', 'route')], '', { ...LUPE, street: 'Calle 6' }).number).toBe('');
  });
});

describe('what Geocoding answers, read', () => {
  it('her door: the first answer inside the zone, at block level', () => {
    const r = destinoDeGeocoding(200, GEOCODIFICADA);
    expect(r).toEqual({ kind: 'destino', destino: { punto: { latitude: 19.3302, longitude: -99.2658 }, conNumero: true, anchoMetros: expect.any(Number) } });
    if (r.kind === 'destino') expect(anchoPara(r.destino)).toBe(CLOSE_METRES);
  });

  it('a street: as wide as the stretch it found, five blocks at least, never a whole alcaldía', () => {
    const calle = (sw: number, ne: number) => ({
      status: 'OK',
      results: [{ types: ['route'], geometry: { location: { lat: 19.33, lng: -99.26 }, viewport: { southwest: { lat: sw, lng: -99.26 }, northeast: { lat: ne, lng: -99.26 } } } }],
    });
    const ancho = (body: unknown) => {
      const r = destinoDeGeocoding(200, body);
      return r.kind === 'destino' ? anchoPara(r.destino) : null;
    };
    expect(ancho(calle(19.3299, 19.3301))).toBe(ANCHO_CALLE_METROS);
    expect(ancho(calle(19.325, 19.335))).toBeCloseTo(1113.2, 0);
    expect(ancho(calle(19.2, 19.5))).toBe(ANCHO_ZONA_MAX_METROS);
  });

  it('an answer outside the zone is dropped — Geocoding only leans on it', () => {
    const fuera = { location: { lat: 23.1136, lng: -82.3666 } };
    expect(destinoDeGeocoding(200, { status: 'OK', results: [{ geometry: fuera }] })).toEqual({ kind: 'ninguna' });
    expect(destinoDeGeocoding(200, { status: 'OK', results: [{ geometry: fuera }, GEOCODIFICADA.results[0]] }).kind).toBe('destino');
  });

  // Geocoding answers every question with a 200, and says how it went in `status`.
  it('ZERO_RESULTS is nothing found; a limit, a refused key or anything else is a failure', () => {
    expect(destinoDeGeocoding(200, { status: 'ZERO_RESULTS', results: [] })).toEqual({ kind: 'ninguna' });
    expect(destinoDeGeocoding(200, { status: 'OVER_QUERY_LIMIT' })).toEqual({ kind: 'falla' });
    expect(destinoDeGeocoding(200, { status: 'REQUEST_DENIED', error_message: 'This IP, site or mobile application is not authorized' })).toEqual({ kind: 'falla' });
    expect(destinoDeGeocoding(200, null)).toEqual({ kind: 'falla' });
    expect(destinoDeGeocoding(500, GEOCODIFICADA)).toEqual({ kind: 'falla' });
  });
});

describe('the street Google names under her pin', () => {
  it('is its first door’s street — not the street of an answer after it', () => {
    expect(calleDeGeocoding(200, BAJO_EL_PIN)).toBe('General Anaya');
    const sinPuerta = { status: 'OK', results: BAJO_EL_PIN.results.slice(1) };
    expect(calleDeGeocoding(200, sinPuerta)).toBe('Rosa Blanca');
  });

  it('or none: no street named, Google’s nameless road, nothing found, a failure', () => {
    expect(calleDeGeocoding(200, { status: 'OK', results: [BAJO_EL_PIN.results[2]] })).toBeNull();
    expect(calleDeGeocoding(200, { status: 'OK', results: [{ types: ['route'], address_components: [v3('Unnamed Road', 'route')] }] })).toBeNull();
    expect(calleDeGeocoding(200, { status: 'ZERO_RESULTS', results: [] })).toBeNull();
    expect(calleDeGeocoding(200, { status: 'OVER_QUERY_LIMIT' })).toBeNull();
    expect(calleDeGeocoding(403, BAJO_EL_PIN)).toBeNull();
  });
});

// ⚠️ THE CARD WARNS ONLY WHEN GOOGLE NAMES ANOTHER STREET (his ruling of 2026-11-03).
// The pairs are the twenty recorded doors as she typed her street and as Google
// named the street there (Geocoding, 2026-11-03): 14 hers, 6 another — 1 of them
// among the 12 whose recorded point is trusted (*Rey Yupanqui*).
describe('the card’s warning: her street, and the one Google names under her pin', () => {
  const SUYAS: readonly [string, string][] = [
    ['General Anaya', 'General Anaya'],
    ['Morelos', 'Calle Morelos'],
    ['Miguel Hidalgo', 'Miguel Hidalgo'],
    ['Canal del Norte', 'Canal del Norte'],
    ['Calle 30', 'Calle 30'],
    ['Cedral', 'Avenida Cedral'],
    ['Poniente 110', 'Poniente 110'],
    ['Lucio Blanco', 'Calzada Lucio Blanco'],
    ['Calle Lago Colhue', 'Cerrada Lago Colhue'],
    ['Cerrada de la Cruz', 'Cerrada la Cruz'],
    ['Calle 6', 'Calle 6'],
    ['Tulipanes', 'Calle Tulipanes'],
    ['Calzada México Tacuba', 'Calzada México-Tacuba'],
    ['San Marcos', 'Calle San Marcos'],
  ];
  const OTRAS: readonly [string, string][] = [
    ['Yobain', 'Chilpa'],
    ['Minas Zoyopan', 'Mina Etzalan'],
    ['Rey Yupanqui', 'David R. Scott'],
    ['Nogal', 'Atzayacatl'],
    ['Higueras', 'Camino Real'],
    ['Ignacio Molina', 'Avenida 414-A'],
  ];

  it('the measured twenty: her street at fourteen, another at six', () => {
    expect(SUYAS.filter(([suya, deGoogle]) => otraCalle(suya, deGoogle))).toEqual([]);
    expect(OTRAS.filter(([suya, deGoogle]) => !otraCalle(suya, deGoogle))).toEqual([]);
  });

  it('a kind of street written short or left out is the same street, and accents and case do not count', () => {
    expect(otraCalle('Av. Gustavo Baz', 'Avenida Doctor Gustavo Baz')).toBe(false);
    expect(otraCalle('Gral. Anaya', 'General Anaya')).toBe(false);
    expect(otraCalle('Cda. de la Cruz', 'Cerrada de la Cruz')).toBe(false);
    expect(otraCalle('pte. 110', 'Poniente 110')).toBe(false);
    expect(otraCalle('yobaín', 'Yobain')).toBe(false);
    expect(otraCalle('Reforma', 'Paseo de la Reforma')).toBe(false);
  });

  it('but a number or a direction is never dropped: Calle 6 is not Calle 16, Poniente 110 is not Oriente 110', () => {
    expect(otraCalle('Calle 6', 'Calle 16')).toBe(true);
    expect(otraCalle('Calle 6', '16 de Septiembre')).toBe(true);
    expect(otraCalle('Poniente 110', 'Oriente 110')).toBe(true);
    expect(otraCalle('Sur 12', 'Sur 128')).toBe(true);
  });

  it('no warning when Google names no street, or either name is only a kind of street', () => {
    expect(otraCalle('General Anaya', null)).toBe(false);
    expect(otraCalle('Calle', 'Rosa Blanca')).toBe(false);
    expect(otraCalle('General Anaya', 'Avenida')).toBe(false);
    expect(otraCalle('', 'Rosa Blanca')).toBe(false);
  });

  it('says her address, and Google’s street only to warn — never as hers', () => {
    expect(ES.mapa.suDireccion('General Anaya 17, San Bartolo Ameyalco')).toBe('Tu dirección: General Anaya 17, San Bartolo Ameyalco');
    expect(ES.mapa.otraCalle('David R. Scott', 'Rey Yupanqui')).toBe(
      'El pin parece estar en David R. Scott, no en Rey Yupanqui. Mueve el mapa hasta tu puerta.',
    );
  });
});

// ⚠️⚠️ THE RULE A CARELESS EDIT COULD BREAK UNSEEN. On *Ajusta el punto* what is
// stored is her pin — never Google's point or what it names. Since `10.4e` (the
// owner's ruling of 2026-11-02, as Uber does it) her pin is the middle of the map,
// and only once her own hand put it there: after a flight to an answer, no pin
// until she moves the map. The sequences are `test/mapa.test.ts`'s (`alLlegar`);
// here, read out of the file, that the map is wired to them — no suite can move the
// map. ⚠️ `10.5-i-b-ii` (the owner's ruling of 2026-11-04, night) keeps Google's
// point for her address as Google's 30-day copy — from the address screen's small
// map and her kitchen's refresh, never from this map, and never as her pin
// (`test/punto-google.test.ts`); what Google names is still never kept.
describe('an answer only moves the map; her pin is the middle she put there herself', () => {
  const map = code('ui/MapaPunto.tsx');

  it('`onPin` hears the middle only through the rule, each time the map settles — and null as a flight leaves', () => {
    expect(map.match(/onPin\(/g)).toHaveLength(2);
    expect(map).toMatch(/const suyo = pinDelCentro\(centro\.current, next, pin\);\s*if \(suyo !== pin\) onPin\(suyo\);/);
    expect(map).toMatch(
      /function volarA\(destino: Destino\) \{\s*tocado\.current = true;\s*centro\.current = haciaUnPunto\(centro\.current, destino\.punto, 'otro', Date\.now\(\)\);\s*onPin\(null\);/,
    );
  });

  it('an answer’s point reaches nothing but the map’s flight, marked as not hers', () => {
    expect(map.match(/\.punto\b/g)).toHaveLength(3);
    expect(map).toMatch(/map\.current\?\.animateToRegion\(regionAround\(destino\.punto, anchoPara\(destino\)\), VOLAR_MS\)/);
    // ⚠️ `10.4h`: and where the small map placed her address — the map opens there
    // only when she has no pin, the opening answer then never asked, and the centre
    // Google's (`centroAlAbrir` with no pin), so nothing is hers until she moves it.
    expect(map).toMatch(/const \[abreAhi\] = useState\(pin === null && abreEn !== null \? abreEn : null\);/);
    expect(map).toMatch(/abreAhi !== null \? regionAround\(abreAhi\.punto, anchoPara\(abreAhi\)\) : openingRegion\(pin\)/);
    expect(map).toMatch(/const tocado = useRef\(abreAhi !== null\);/);
    expect(map).toMatch(/const \[sinPin\] = useState\(pin === null && abreAhi === null\);/);
    expect(map).toMatch(/const centro = useRef<Centro>\(centroAlAbrir\(pin, first\)\);/);
    // Only her tap's point is sent on her behalf.
    expect(map.match(/'ella'/g)).toHaveLength(1);
    expect(map).toMatch(/haciaUnPunto\(centro\.current, point, 'ella', Date\.now\(\)\)/);
    expect(map).toMatch(/const point = event\.nativeEvent\.coordinate;/);
  });

  it('a pick, the opening answer and Buscar’s all go through that flight, and the opening one never after her finger', () => {
    expect(map).toMatch(/async function elegir\(sugerencia: Sugerencia\) \{[\s\S]*?volarA\(lugar\);\s*\}/);
    expect(map).toMatch(/if \(apertura !== null && listo && !tocado\.current\) volarA\(apertura\);/);
    expect(map).toMatch(/onTouchStart=\{\(\) => \{\s*tocado\.current = true;\s*\}\}/);
    expect(map).toMatch(/const buscada = useBuscar\(enviada\);/);
    expect(map).toMatch(/if \(buscada\.kind !== 'destino'\) return;[\s\S]*?volarA\(buscada\.destino\);/);
    expect(map.match(/volarA\(/g)).toHaveLength(4); // its definition and the three above
  });

  it('on the map a pick only moves it: her five boxes are the form’s, never touched here', () => {
    expect(map).not.toMatch(/lugar\.direccion|onCambio|direccion\s*=/);
  });

  // ⚠️ `10.4h`: *Ajusta el punto* hands up the pin it was handed — `null` while the
  // middle is not hers — and each route keeps a point only when it is one.
  it('*Listo* hands up the pin it was handed, and every route keeps nothing when the middle is not hers', () => {
    const screen = code('ui/PantallaPunto.tsx');
    expect(screen).toMatch(/<MapaPunto pin=\{pin\} direccion=\{direccion\} abreEn=\{abreEn\} onPin=\{setPin\}/);
    expect(screen).toMatch(/setProblem\(await onListo\(pin\)\);/);
    for (const route of ['app/(onboarding)/punto.tsx', 'app/(cocina)/direccion/punto.tsx']) {
      expect(code(route), route).toMatch(/if \(pin !== null && !samePin\(pin, propio\)\) cambiar\(\{ punto: puntoEn\(pin, (borrador|valor)\.address\) \}\);/);
    }
    expect(code('app/(cocina)/ubicacion.tsx')).toMatch(/if \(pin === null \|\| samePin\(pin, here\.pin\)\) \{\s*volverAMiCocina\(\);\s*return null;\s*\}/);
  });

  it('nothing in the data layer reads the search', () => {
    const api = sources(join(SRC, 'api')).map((path) => ({ path, text: readFileSync(path, 'utf8') }));
    expect(api.length).toBeGreaterThan(0);
    for (const file of api) expect(file.text, file.path).not.toMatch(/@\/lib\/(google|useGoogle)|@\/ui\/Buscador/);
  });

  it('the card names her address, and Google’s street only to warn — shown in the map and handed to nobody', () => {
    expect(map).toMatch(/const linea = lineaDeSuDireccion\(direccion\);/);
    expect(map).toMatch(/const bajoElPin = useCalleBajoElPin\(pin, suCalle\);/);
    expect(map).toMatch(/const aviso = pin !== null && suCalle !== null && otraCalle\(suCalle, bajoElPin\) \? bajoElPin : null;/);
    expect(map).toMatch(/\{ES\.mapa\.suDireccion\(linea\)\}/);
    expect(map).toMatch(/\{aviso !== null && suCalle !== null \? \(\s*<Text[^>]*>\s*\{ES\.mapa\.otraCalle\(aviso, suCalle\)\}/);
    const elsewhere = sources()
      .filter((path) => !/(ui[/\\]MapaPunto\.tsx|lib[/\\]useGoogle\.ts|lib[/\\]google\.ts|lib[/\\]googleEnNavegador\.web\.ts)$/.test(path))
      .filter((path) => /useCalleBajoElPin|calleEn\(|calleDeGeocoding/.test(readFileSync(path, 'utf8')));
    expect(elsewhere).toEqual([]);
  });

  // ⚠️ `addressForCoordinate` is Apple's geocoder on an iPhone whatever the map
  // (react-native-maps 1.27.2): Apple's answers may not be shown on Google's map.
  it('asks the phone’s own maps for nothing', () => {
    const askers = sources().filter((path) => /addressForCoordinate/.test(code(path.slice(SRC.length + 1))));
    expect(askers).toEqual([]);
  });
});

// ⚠️ `10.4g-i`, the owner's answer of 2026-11-03: *Busca tu dirección* above her
// five boxes, as Uber and Rappi do it — never under the street box, where Google
// would not know her colonia yet. Only a phone can show the list opening above the
// keyboard; here, read out of the files, what it asks, what a pick fills and what
// stays hers.
describe('the address form’s Busca tu dirección: above her five boxes, and a pick fills them', () => {
  const form = code('ui/Direccion.tsx');

  it('sits above the five boxes, drawn only on a build that carries this phone’s key', () => {
    expect(form).toMatch(/\{CLAVE !== null && \(\s*<BuscaTuDireccion[\s\S]*?\)\}\s*\{field\('street', ES\.address\.street\)\}/);
    expect(form.indexOf('<BuscaTuDireccion')).toBeLessThan(form.indexOf("field('street'"));
  });

  it('its hint asks for the colonia — measured, Google rarely lists hers without it', () => {
    expect(ES.buscaDireccion.hint).toBe('Busca tu calle, número y colonia');
    expect(form).toMatch(/hint=\{ES\.buscaDireccion\.hint\}/);
    expect(form).toMatch(/etiqueta=\{ES\.buscaDireccion\.etiqueta\}/);
  });

  it('asks what she typed alone, in its own session — the boxes under it are what a pick fills, not what it asks with', () => {
    expect(form).toMatch(/const sesion = useSesion\(\);\s*const sugerencias = useSugerencias\(abierta && editable \? texto : '', null, sesion\);/);
    expect(preguntaConSuDireccion('Durango 220 Roma Norte', null)).toBe(preguntaDe('Durango 220 Roma Norte'));
  });

  it('a pick’s details, in that session, end it — and fill her five boxes, which stay hers', () => {
    expect(form).toMatch(/const lugar = await detallar\(sugerencia, sesion\.token\(\), value\);\s*sesion\.cerrar\(\);/);
    expect(form.match(/onChange\(lugar\.direccion, lugar\)/g)).toHaveLength(1);
    // Every box still takes her own typing.
    expect(form).toMatch(/onChangeText=\{\(text\) => onChange\(\{ \.\.\.value, \[key\]: text \}\)\}/);
    // Google's point goes nowhere: the form has no map.
    expect(form).not.toMatch(/\.punto\b|onPin/);
  });

  it('says why when the details never come, and asks her to check the boxes after a pick', () => {
    expect(form).toMatch(/setEligiendo\(\{ kind: lugar === null \? 'falla' : 'sin-senal' \}\);\s*return;/);
    expect(form).toMatch(/\{elegida && !abierta && \(\s*<Text[^>]*>\{ES\.buscaDireccion\.revisa\}<\/Text>/);
    expect(ES.buscaDireccion.revisa).toBe('Revisa que tu dirección esté bien. Puedes corregir cualquier dato.');
  });

  it('when hers never shows she fills the boxes: a tap in one closes the list; the keyboard’s key only closes the keys', () => {
    expect(form).toMatch(/onFocus=\{\(\) => setAbierta\(false\)\}/);
    expect(form).toMatch(/onBuscar=\{\(\) => undefined\}/);
    expect(ES.buscaDireccion.ninguna).toBe('No encontramos esa dirección. Escríbela de otra forma, o llénala abajo.');
    for (const linea of [ES.buscaDireccion.sinSenal, ES.buscaDireccion.falla]) expect(linea).toMatch(/Llena tu dirección abajo\.$/);
  });

  it('the form brings the box to its top as she touches it, so the rows open above the keyboard', () => {
    expect(form).toMatch(/const caja = useRef<TextInput>\(null\);\s*useArriba\(caja\);/);
    expect(form).toMatch(/<CajaDeBusqueda\s+caja=\{caja\}/);
    const formulario = code('ui/Formulario.tsx');
    expect(formulario).toMatch(/if \(arriba\.has\(input\)\) \{[\s\S]*?hastaArriba\(y, formTop, SIZE\.space\)/);
    expect(formulario).toMatch(/<ARRIBA\.Provider value=\{arriba\}>\{children\}<\/ARRIBA\.Provider>/);
    // The one screen that draws the form — the sign-up's and *Cambiar dirección*'s since
    // `10.4h` — draws it inside that scroll view.
    expect(code('ui/PantallaDireccion.tsx')).toMatch(/<Formulario[\s\S]*<Direccion[\s\S]*<\/Formulario>/);
    const drawers = sources().filter((path) => /<Direccion\b/.test(readFileSync(path, 'utf8')));
    expect(drawers.map((path) => path.slice(SRC.length + 1)).sort()).toEqual(['ui/CocinaNueva.tsx', 'ui/PantallaDireccion.tsx']);
    // A computer's sign-up (card wera-mx/pendientes#59) draws it inside the same one.
    expect(code('ui/CocinaNueva.tsx')).toMatch(/<Formulario[\s\S]*<Direccion[\s\S]*<\/Formulario>/);
  });
});

describe('Google’s map on both phones, and Google’s credit', () => {
  it('both maps are Google’s, on an iPhone too — its terms keep its search off any other map', () => {
    for (const file of ['ui/MapaPunto.tsx', 'ui/MapaFijo.tsx']) {
      expect(code(file), file).toMatch(/provider=\{PROVIDER_GOOGLE\}/);
      expect(code(file), file).toMatch(/mapType=\{TIPO_DE_MAPA\}/);
    }
    const maps = sources().filter((path) => /<MapView\b/.test(readFileSync(path, 'utf8')));
    expect(maps.map((path) => path.slice(SRC.length + 1)).sort()).toEqual(['ui/MapaFijo.tsx', 'ui/MapaPunto.tsx']);
  });

  it('the box is drawn only on a build that carries this phone’s key', () => {
    expect(code('ui/MapaPunto.tsx')).toMatch(/\{CLAVE !== null && \(\s*<CampoDeBusqueda/);
    expect(code('ui/Direccion.tsx')).toMatch(/\{CLAVE !== null && \(\s*<BuscaTuDireccion/);
    for (const hook of ['useSugerencias', 'useApertura', 'useBuscar']) {
      expect(code('lib/useGoogle.ts'), hook).toMatch(new RegExp(`export function ${hook}\\([\\s\\S]*?enabled: pregunta !== null && CLAVE !== null,`));
    }
  });

  it('carries Google’s words at the foot of each list’s own box, untranslated, on one line — over the map and in the form', () => {
    expect(ES.mapa.creditoGoogle).toBe('Google Maps');
    const box = code('ui/Buscador.tsx');
    expect(box).toMatch(/<\/ScrollView>\s*<CreditoDeGoogle \/>/);
    expect(box).toMatch(
      /export function SugerenciasEnElFormulario[\s\S]*?<Filas sugerencias=\{sugerencias\} onElegir=\{onElegir\} palabras=\{ES\.buscaDireccion\} \/>\s*<CreditoDeGoogle \/>/,
    );
    expect(box.match(/<CreditoDeGoogle \/>/g)).toHaveLength(2);
    expect(box).toMatch(/numberOfLines=\{1\}[\s\S]*?\{ES\.mapa\.creditoGoogle\}/);
    expect(box).toMatch(/fontSize: 12,/);
    expect(box).not.toMatch(/LocationIQ|OpenStreetMap|Linking/);
  });

  it('the keyboard’s Buscar key asks for what she typed, with her colonia and city', () => {
    expect(code('ui/Buscador.tsx')).toMatch(/onSubmitEditing=\{onBuscar\}/);
    expect(code('ui/Buscador.tsx')).toMatch(/returnKeyType="search"/);
    expect(code('ui/MapaPunto.tsx')).toMatch(/function buscar\(\) \{\s*const pregunta = preguntaConSuDireccion\(texto, direccion\);\s*if \(pregunta !== null\) setEnviada\(pregunta\);/);
    expect(code('ui/MapaPunto.tsx')).toMatch(/onBuscar=\{buscar\}/);
  });

  it('keeps the keyboard while she picks — a tap on a suggestion chooses it, over the map and in the form', () => {
    expect(code('ui/Buscador.tsx')).toMatch(/keyboardShouldPersistTaps="handled"/);
    // The form's list is in the form's own scroll view.
    expect(code('ui/Formulario.tsx')).toMatch(/<ScrollView\s+ref=\{view\}\s+keyboardShouldPersistTaps="handled"/);
  });
});

// ⚠️ ONE SESSION PER SEARCH: the suggestions of one search share a token and her
// pick's details end it — at most its first 12 requests billed (read 2026-11-02).
describe('one session per search', () => {
  const hooks = code('lib/useGoogle.ts');
  const map = code('ui/MapaPunto.tsx');

  it('a token made at the search’s first question, and dropped when it ends', () => {
    expect(hooks).toMatch(/token: \(\) => \(token\.current \?\?= newId\(\)\),/);
    expect(hooks).toMatch(/cerrar: \(\) => \{\s*token\.current = null;\s*\},/);
  });

  it('every suggestion carries it, and her pick’s details carry the same, then end it — on the map and in the form', () => {
    expect(hooks).toMatch(/queryFn: \(\{ signal \}\) => sugerir\(pregunta as string, sesion\.token\(\), signal\),/);
    expect(map).toMatch(/const lugar = await detallar\(sugerencia, sesion\.token\(\), direccion \?\? EMPTY_ADDRESS\);\s*sesion\.cerrar\(\);/);
    expect(code('ui/Direccion.tsx')).toMatch(/const lugar = await detallar\(sugerencia, sesion\.token\(\), value\);\s*sesion\.cerrar\(\);/);
    // One session each: a search on the map and one in the form never share a token.
    for (const file of ['ui/MapaPunto.tsx', 'ui/Direccion.tsx']) expect(code(file).match(/useSesion\(\)/g), file).toHaveLength(1);
    expect(hooks).toMatch(/'X-Goog-FieldMask': CAMPOS_DE_DETALLES/);
  });
});

// ============================================================================
// THE PHONE'S OWN GEOCODER — `10.4d`, the owner's ruling of 2026-11-01 — STAYS IN
// THE BUILD, ASKED BY NOTHING since `10.4g-i`: its answers were Apple's on an
// iPhone, which may not be shown on Google's map. Removing it is a native change,
// so it waits for a build that has another reason. These lines still hold it to
// the ruling that made it — no location permission, no position — read out of the
// files, because no suite can compile the native code.
// ============================================================================
describe('the phone’s own geocoder is asked by nothing, and still asks for no permission', () => {
  const APP = fileURLToPath(new URL('..', import.meta.url));
  const MOD = join(APP, 'modules', 'geocodificador');
  const kotlin = readFileSync(join(MOD, 'android/src/main/java/mx/wera/cocina/geocodificador/GeocodificadorModule.kt'), 'utf8');
  const swift = readFileSync(join(MOD, 'ios/GeocodificadorModule.swift'), 'utf8');
  const manifest = readFileSync(join(MOD, 'android/src/main/AndroidManifest.xml'), 'utf8');
  const appJson = JSON.parse(readFileSync(join(APP, 'app.json'), 'utf8')) as {
    expo: { android: { blockedPermissions: string[] }; ios: { infoPlist: Record<string, unknown> }; plugins: unknown[] };
  };
  const pkg = JSON.parse(readFileSync(join(APP, 'package.json'), 'utf8')) as { dependencies: Record<string, string> };
  const strip = (text: string) => text.replace(/^\s*\/\/.*$/gm, '').replace(/<!--[\s\S]*?-->/g, '');

  it('nothing in the app asks it', () => {
    const askers = sources().filter((path) => /Geocodificador|requireOptionalNativeModule/.test(code(path.slice(SRC.length + 1))));
    // Card 175: the printer's file asks for a module of the app's own too, and for that one alone.
    expect(askers.map((path) => path.slice(SRC.length + 1))).toEqual(['lib/impresora.ts']);
    expect(code('lib/impresora.ts')).not.toMatch(/Geocodificador/);
  });

  it('it is still the one module, under its one name', () => {
    expect(kotlin).toMatch(/Name\("Geocodificador"\)/);
    expect(swift).toMatch(/Name\("Geocodificador"\)/);
    const config = JSON.parse(readFileSync(join(MOD, 'expo-module.config.json'), 'utf8'));
    expect(config).toEqual({
      platforms: ['apple', 'android'],
      apple: { modules: ['GeocodificadorModule'] },
      android: { modules: ['mx.wera.cocina.geocodificador.GeocodificadorModule'] },
    });
  });

  it('Android: no permission, no position', () => {
    expect(strip(manifest)).not.toMatch(/uses-permission/);
    expect(strip(kotlin)).not.toMatch(/LocationManager|FusedLocation|getLastLocation|requestLocationUpdates|ACCESS_(FINE|COARSE)_LOCATION|requestPermissions/);
  });

  it('iPhone: no permission, no position', () => {
    expect(strip(swift)).not.toMatch(/CLLocationManager|requestWhenInUseAuthorization|requestAlwaysAuthorization|startUpdatingLocation/);
  });

  // ⚠️ `10.5d-i` (the owner's ruling of 2026-12-02): `expo-location` is in the build — its plugin writes the one
  // when-in-use sentence (`identity.test.ts`) — so `10.5d-iii`'s one reading at her counter ships by update. Until
  // then nothing asks: no file imports it, and the geocoder above still asks for no permission.
  it('`10.5d-i`: the location module is in the build and asked by nothing — no import, no hand-written sentence, never the background', () => {
    expect(Object.keys(pkg.dependencies)).toContain('expo-location');
    expect(JSON.stringify(appJson.expo.plugins)).toMatch(/expo-location/);
    const askers = sources().filter((path) => /expo-location/.test(code(path.slice(SRC.length + 1))));
    expect(askers).toEqual([]);
    expect(Object.keys(appJson.expo.ios.infoPlist).filter((key) => /Location/i.test(key))).toEqual([]);
    expect(appJson.expo.android.blockedPermissions).toContain('android.permission.ACCESS_BACKGROUND_LOCATION');
  });
});
