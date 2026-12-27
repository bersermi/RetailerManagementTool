// Card wera-mx/pendientes#58: Google's map in a browser. What Google draws and answers is its
// own; here, the arithmetic between a region and a zoom, and the script's answer read as HTTP's.
import { describe, expect, it } from 'vitest';

import { calleDeGeocoding, destinoDeGeocoding } from '@/lib/google';
import { comoPorHttp } from '@/lib/googleEnNavegador.web';
import { CLOSE_METRES, acercamientoPara, closeEnough, regionAround, type Region } from '@/lib/mapa';

const PUERTA = { latitude: 19.4512, longitude: -99.1583 };

/** What a map of this size shows at a zoom, as Google counts it. */
function vista(zoom: number, ancho: number, alto: number): Region {
  const cos = Math.cos((PUERTA.latitude * Math.PI) / 180);
  const porPixel = (156_543.03392 * cos) / 2 ** zoom;
  return { ...PUERTA, latitudeDelta: (alto * porPixel) / 111_320, longitudeDelta: (ancho * porPixel) / (111_320 * cos) };
}

describe('a region as a browser’s zoom', () => {
  it('shows all of it, and close enough to place her pin, whatever the window’s shape', () => {
    for (const [ancho, alto] of [[1100, 400], [700, 700], [360, 640]]) {
      const v = vista(acercamientoPara(regionAround(PUERTA, CLOSE_METRES), ancho, alto), ancho, alto);
      expect(v.latitudeDelta).toBeGreaterThanOrEqual(regionAround(PUERTA, CLOSE_METRES).latitudeDelta * 0.999);
      expect(v.longitudeDelta).toBeGreaterThanOrEqual(regionAround(PUERTA, CLOSE_METRES).longitudeDelta * 0.999);
      expect(closeEnough(v)).toBe(true);
    }
  });
});

describe('the script’s answers, read by the phones’ functions', () => {
  const body = comoPorHttp([
    {
      types: ['street_address'],
      address_components: [{ long_name: 'Sabino', short_name: 'Sabino', types: ['route'] }],
      geometry: {
        location: { toJSON: () => ({ lat: 19.45, lng: -99.15 }) },
        viewport: { toJSON: () => ({ south: 19.449, west: -99.151, north: 19.451, east: -99.149 }) },
      },
    },
  ]);

  it('a door is a flight, and names its street', () => {
    const r = destinoDeGeocoding(200, body);
    expect(r.kind === 'destino' && r.destino.punto).toEqual({ latitude: 19.45, longitude: -99.15 });
    expect(r.kind === 'destino' && r.destino.conNumero && r.destino.anchoMetros > 200).toBe(true);
    expect(calleDeGeocoding(200, body)).toBe('Sabino');
  });

  it('nothing found is nothing, and a refusal a failure', () => {
    expect(destinoDeGeocoding(200, comoPorHttp([]))).toEqual({ kind: 'ninguna' });
    expect(destinoDeGeocoding(200, { status: 'REQUEST_DENIED' })).toEqual({ kind: 'falla' });
  });
});
