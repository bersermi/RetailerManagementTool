// ============================================================================
// WHERE ITACATE REACHES: WERA COCINA'S SEARCH ZONE. Plan task `10.5-iv-a-i`, the
// owner's ruling of 2026-11-04, night: Itacate's pilot region is Wera Cocina's
// search zone — Mexico City and the State of Mexico until `10.5b-vi-g`, ALL OF
// MEXICO since (his word of 2026-12-08: *"Unlock my app to work anywhere in
// Mexico"*).
//
// ⚠️ WERA COCINA'S BOXES, COPIED (`cocina/src/lib/google.ts`'s `ZONA_DE_BUSQUEDA`
// and `ZONA_PREFERIDA`): a kitchen can only be registered inside the first, so a
// neighbour outside it has no kitchen near her — *Wera aún no llega a tu zona*; the
// second is where Geocoding leans, as Wera Cocina's does. A change to either changes
// both files: `test/gemelos.test.ts` reads Wera Cocina's constants out of its file
// and holds these to them.
//
// ⚠️ A BOX ON INEGI'S EXTREMES OF THE COUNTRY, so it also takes in the edges of the
// countries around — a neighbour in San Diego reads *no hay cocinas cerca*, not *aún
// no llega*.
// ============================================================================

import type { Punto } from '@/api/cocinas';

/**
 * ⚠️ WHERE A KITCHEN MAY BE: ALL OF MEXICO — `10.5b-vi-g`, as
 * `min_lon,min_lat,max_lon,max_lat`: INEGI's extreme coordinates of the country
 * (N 32°43'06", S 14°32'27", E 86°42'36", W 118°27'24"), a hundredth of a degree
 * wider each way.
 */
export const ZONA_DE_BUSQUEDA = '-118.47,14.53,-86.70,32.73';

/** The zone as two corners: south-west and north-east. */
export const RECTANGULO = (() => {
  const [oeste, sur, este, norte] = ZONA_DE_BUSQUEDA.split(',').map(Number);
  return { low: { latitude: sur, longitude: oeste }, high: { latitude: norte, longitude: este } } as const;
})();

/**
 * ⚠️ WHERE GEOCODING LEANS: MEXICO CITY AND THE STATE OF MEXICO — the zone until
 * `10.5b-vi-g` (INEGI's extremes of the State of Mexico, a hundredth wider), kept as
 * a preference: measured on 2026-12-08, leaning on it changed none of 18 Mexico City
 * and State of Mexico answers, where no lean moved three.
 */
export const ZONA_PREFERIDA = '-100.62,18.36,-98.59,20.29';

/** The preferred zone as two corners. */
export const RECTANGULO_PREFERIDO = (() => {
  const [oeste, sur, este, norte] = ZONA_PREFERIDA.split(',').map(Number);
  return { low: { latitude: sur, longitude: oeste }, high: { latitude: norte, longitude: este } } as const;
})();

/**
 * Postal codes of Mexico City (01–16) and the State of Mexico (50–57): their first two
 * digits are the state's (Correos de México).
 */
export const CP_DE_LA_ZONA_PREFERIDA = /^(0[1-9]|1[0-6]|5[0-7])\d{3}$/;

/** Is this point inside the zone? */
export function enLaZona({ latitude, longitude }: Punto): boolean {
  return (
    latitude >= RECTANGULO.low.latitude &&
    latitude <= RECTANGULO.high.latitude &&
    longitude >= RECTANGULO.low.longitude &&
    longitude <= RECTANGULO.high.longitude
  );
}
