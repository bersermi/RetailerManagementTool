import {
  LIMITE_MS,
  RECTANGULO_PREFERIDO,
  REGION,
  calleDeGeocoding,
  claveDe,
  destinoDeGeocoding,
  seInclina,
} from '@/lib/google';
import type { GeocodingDelNavegador } from '@/lib/googleEnNavegador';

// ============================================================================
// GOOGLE, ASKED FROM A BROWSER (card wera-mx/pendientes#58). ⚠️ A KEY OF ITS OWN,
// `EXPO_PUBLIC_GOOGLE_MAPS_WEB_KEY`, written into the page when it is made: every visitor can
// read it, so Google must accept it from Wera Cocina's address alone. The phones' keys are
// tied to their apps and answer no browser, and `app.config.ts` stays as it is: a line there
// would move the phones' runtime.
//
// ⚠️ WHAT ANSWERS A BROWSER, MEASURED 2026-12-27: Places (New) — the suggestions and her pick's
// details — over HTTP, as the phones ask it. Geocoding over HTTP refuses a key tied to an
// address, so an address and the street under a pin are asked of the map's own script
// (`Geocoder`), and its answers are read by the same functions as the phones'.
//
// ⚠️ WITH NO KEY, NO SIGNAL OR A KEY GOOGLE REFUSES, NO MAP: the screens say so and keep what
// she typed. The map is never needed to go on.
// ============================================================================

export const CLAVE_DEL_NAVEGADOR: unknown = process.env.EXPO_PUBLIC_GOOGLE_MAPS_WEB_KEY;

/** Google's script, as far as this app uses it. */
export interface Punto {
  readonly lat: number;
  readonly lng: number;
}
interface PuntoDeGoogle {
  toJSON(): Punto;
}
interface CajaDeGoogle {
  toJSON(): { readonly south: number; readonly west: number; readonly north: number; readonly east: number };
}
export interface MapaDeGoogle {
  addListener(evento: string, cb: (e: { readonly latLng?: PuntoDeGoogle | null }) => void): void;
  getBounds(): CajaDeGoogle | undefined;
  getCenter(): PuntoDeGoogle | undefined;
  getZoom(): number | undefined;
  panTo(punto: Punto): void;
  moveCamera(camara: { center: Punto; zoom: number }): void;
}
interface Hallazgo {
  readonly types?: readonly string[];
  readonly address_components?: readonly unknown[];
  readonly geometry: { readonly location: PuntoDeGoogle; readonly viewport?: CajaDeGoogle };
}
export interface Maps {
  Map: new (donde: HTMLElement, opciones: Record<string, unknown>) => MapaDeGoogle;
  Geocoder: new () => { geocode(pregunta: Record<string, unknown>): Promise<{ results: readonly Hallazgo[] }> };
}

type ConGoogle = Window & { google?: { maps?: Maps }; gm_authFailure?: () => void; alTenerElMapa?: () => void };

let pedida: Promise<Maps> | null = null;
let negada = false;
const alNegar = new Set<() => void>();

/** Told once if Google refuses the key — it says so only after the map is drawn. */
export function siGoogleSeNiega(cb: () => void): () => void {
  if (negada) cb();
  alNegar.add(cb);
  return () => alNegar.delete(cb);
}

/** The map's script, asked for once; a failure is asked again by the next screen. */
export function pedirMaps(): Promise<Maps> {
  const clave = claveDe(CLAVE_DEL_NAVEGADOR);
  if (clave === null || negada) return Promise.reject(new Error('sin mapa'));
  pedida ??= new Promise<Maps>((resolve, reject) => {
    const ventana = window as ConGoogle;
    const script = document.createElement('script');
    const rendirse = () => {
      clearTimeout(reloj);
      script.remove();
      pedida = null;
      reject(new Error('sin mapa'));
    };
    const reloj = setTimeout(rendirse, LIMITE_MS);
    ventana.gm_authFailure = () => {
      negada = true;
      for (const cb of alNegar) cb();
    };
    ventana.alTenerElMapa = () => {
      clearTimeout(reloj);
      const maps = ventana.google?.maps;
      if (maps === undefined) rendirse();
      else resolve(maps);
    };
    const params = new URLSearchParams({ key: clave, v: 'weekly', language: 'es', region: 'MX', loading: 'async', callback: 'alTenerElMapa' });
    script.src = `https://maps.googleapis.com/maps/api/js?${params.toString()}`;
    script.async = true;
    script.onerror = rendirse;
    document.head.append(script);
  });
  return pedida;
}

/** The script's answer in the shape Geocoding gives over HTTP, which `@/lib/google` reads. */
export function comoPorHttp(results: readonly Hallazgo[]) {
  return {
    status: results.length === 0 ? 'ZERO_RESULTS' : 'OK',
    results: results.map((r) => {
      const caja = r.geometry.viewport?.toJSON();
      return {
        types: r.types,
        address_components: r.address_components,
        geometry: {
          location: r.geometry.location.toJSON(),
          viewport:
            caja === undefined
              ? undefined
              : { southwest: { lat: caja.south, lng: caja.west }, northeast: { lat: caja.north, lng: caja.east } },
        },
      };
    }),
  };
}

/** One question to the script's Geocoder; `null` is no signal. */
async function preguntar(pregunta: Record<string, unknown>, signal?: AbortSignal): Promise<unknown> {
  let maps: Maps;
  try {
    maps = await pedirMaps();
  } catch {
    return negada ? { status: 'REQUEST_DENIED' } : null;
  }
  signal?.throwIfAborted();
  try {
    return comoPorHttp((await new maps.Geocoder().geocode({ ...pregunta, language: 'es' })).results);
  } catch (fallo) {
    return { status: (fallo as { code?: unknown }).code };
  }
}

export const DEL_NAVEGADOR: GeocodingDelNavegador | null = {
  async direccion(pregunta, signal) {
    const { low, high } = RECTANGULO_PREFERIDO;
    const inclinada = seInclina(pregunta)
      ? { bounds: { south: low.latitude, west: low.longitude, north: high.latitude, east: high.longitude } }
      : {};
    const body = await preguntar({ address: pregunta, region: REGION, componentRestrictions: { country: 'MX' }, ...inclinada }, signal);
    return body === null ? { kind: 'sin-senal' } : destinoDeGeocoding(200, body);
  },
  async calle(punto, signal) {
    return calleDeGeocoding(200, await preguntar({ location: { lat: punto.latitude, lng: punto.longitude } }, signal));
  },
};
