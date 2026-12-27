// ============================================================================
// WHAT SHE CHARGES TO DELIVER, PURE. Card 213 of the board, on `0138`: how she charges, what each neighbourhood or each
// distance costs, the least she delivers and from how much it is free, as she types them (`Borrador`) and as they are kept.
//
// ⚠️ EMPTY IS NOT ZERO: an area with no amount is one whose fee is said in each order; *0* is one she takes for nothing.
// ⚠️ CHANGING HOW SHE CHARGES LOSES NOTHING: her neighbourhoods and her distances are both kept, and the way in use picks.
// `test/domicilio.test.ts` holds it.
// ============================================================================

import { parsePesos, pesosText } from '@/api/listing';
import { ES } from '@/strings';

/** Easiest first: what one who is starting taps without writing anything else. */
export const COMOS = ['gratis', 'fijo', 'colonia', 'distancia', 'cotizar'] as const;
export type Como = (typeof COMOS)[number];

/** The database's limits (`0138`). */
export const COLONIA_HASTA = 60;
export const ZONAS_HASTA = 200;
const TECHO_CENTAVOS = 9_999_999;

/** A neighbourhood by its name, or a distance up to so many kilometres. Money in centavos; `null`, said in each order. */
export type Zona = { readonly id: string; readonly costo: number | null } & ({ readonly colonia: string } | { readonly hasta: string });

export interface Domicilio {
  readonly lugarId: string;
  /** What it was when she read it: saving over somebody else's change is told, never done. */
  readonly version: string;
  /** `null`: she has not said. */
  readonly como: Como | null;
  readonly costo: number | null;
  readonly minimo: number | null;
  readonly gratisDesde: number | null;
  readonly zonas: readonly Zona[];
}

/** One line as she types it: `que` is the neighbourhood, or the kilometres. */
export interface Renglon {
  readonly id: string;
  readonly que: string;
  readonly costo: string;
}

export interface Borrador {
  readonly como: Como | null;
  readonly costo: string;
  readonly minimo: string;
  readonly gratisDesde: string;
  readonly colonias: readonly Renglon[];
  readonly distancias: readonly Renglon[];
}

const escrito = (centavos: number | null): string => (centavos === null ? '' : pesosText(centavos));

export function borradorDe(d: Domicilio): Borrador {
  return {
    como: d.como,
    costo: escrito(d.costo),
    minimo: escrito(d.minimo),
    gratisDesde: escrito(d.gratisDesde),
    colonias: d.zonas.flatMap((z) => ('colonia' in z ? [{ id: z.id, que: z.colonia, costo: escrito(z.costo) }] : [])),
    distancias: d.zonas.flatMap((z) => ('hasta' in z ? [{ id: z.id, que: z.hasta, costo: escrito(z.costo) }] : [])),
  };
}

const letras = (t: string): string => t.replace(/\s+/g, ' ').trim();
const igual = (t: string): string => letras(t).toLowerCase();
const vacio = (r: Renglon): boolean => letras(r.que) === '' && letras(r.costo) === '';

/** The line she is on when she has not written one: by neighbourhood or distance, there is always one to write in. */
export function conRenglon(b: Borrador, id: string): Borrador {
  if (b.como === 'colonia' && b.colonias.length === 0) return { ...b, colonias: [{ id, que: '', costo: '' }] };
  if (b.como === 'distancia' && b.distancias.length === 0) return { ...b, distancias: [{ id, que: '', costo: '' }] };
  return b;
}

/** Did she change anything? An empty line she never wrote in is nothing. */
export function cambio(a: Borrador, b: Borrador): boolean {
  const dicho = (x: Borrador) => JSON.stringify({ ...x, colonias: x.colonias.filter((r) => !vacio(r)), distancias: x.distancias.filter((r) => !vacio(r)) });
  return dicho(a) !== dicho(b);
}

/** Kilometres as they are kept: *3*, *2.5*; `null` for what is not a distance. A comma is a point here. */
export function kilometros(t: string): string | null {
  const m = /^(\d{1,3})(?:[.,](\d))?$/.exec(t.replace(/\s|km/gi, ''));
  if (m === null) return null;
  const n = Number(`${m[1]}.${m[2] ?? '0'}`);
  return n === 0 ? null : String(n);
}

/** An amount: `undefined` when it is not one, `null` when she left it empty. */
function monto(t: string, desde: 0 | 1): number | null | undefined {
  if (letras(t) === '') return null;
  const c = parsePesos(t);
  return c === null || c < desde || TECHO_CENTAVOS < c ? undefined : c;
}

type Revisado = { readonly falta: string } | { readonly domicilio: Domicilio };

/** What *Guardar* sends, or the first thing to fix, by its name. ⚠️ Only the way she uses is asked for whole; what she left half written in the other is not kept. */
export function revisar(b: Borrador, antes: Pick<Domicilio, 'lugarId' | 'version'>): Revisado {
  const t = ES.domicilio.falta;
  if (b.como === null) return { falta: t.como };
  const enUso = b.como;
  const costo = monto(b.costo, 0);
  if (enUso === 'fijo' && costo === null) return { falta: t.costo };
  if (enUso === 'fijo' && costo === undefined) return { falta: t.costoRaro };

  const zonas: Zona[] = [];
  const vistas = new Set<string>();
  for (const r of b.colonias.filter((x) => !vacio(x))) {
    const nombre = letras(r.que);
    const suyo = monto(r.costo, 0);
    const falta = nombre === '' ? t.colonia : COLONIA_HASTA < [...nombre].length ? t.larga(COLONIA_HASTA) : vistas.has(igual(nombre)) ? t.repetida(nombre) : suyo === undefined ? t.costoRaroDe(nombre) : null;
    if (falta !== null) {
      if (enUso === 'colonia') return { falta };
      continue;
    }
    vistas.add(igual(nombre));
    zonas.push({ id: r.id, colonia: nombre, costo: suyo ?? null });
  }
  const colonias = zonas.length;
  const lejos: { id: string; hasta: string; costo: number | null }[] = [];
  for (const r of b.distancias.filter((x) => !vacio(x))) {
    const km = kilometros(r.que);
    const suyo = monto(r.costo, 0);
    const falta = letras(r.que) === '' ? t.distancia : km === null ? t.distanciaRara : lejos.some((x) => x.hasta === km) ? t.distanciaRepetida(km) : suyo === undefined ? t.costoRaroDe(ES.domicilio.hasta(km)) : null;
    if (falta !== null || km === null) {
      if (enUso === 'distancia') return { falta: falta ?? t.distanciaRara };
      continue;
    }
    lejos.push({ id: r.id, hasta: km, costo: suyo ?? null });
  }
  // Nearest first, however she wrote them: who takes the order reads down until it fits.
  lejos.sort((x, y) => Number(x.hasta) - Number(y.hasta));
  if (enUso === 'colonia' && colonias === 0) return { falta: t.colonias };
  if (enUso === 'distancia' && lejos.length === 0) return { falta: t.distancias };
  if (ZONAS_HASTA < colonias + lejos.length) return { falta: t.muchas(ZONAS_HASTA) };

  const minimo = monto(b.minimo, 1);
  if (minimo === undefined) return { falta: t.minimo };
  const gratisDesde = monto(b.gratisDesde, 1);
  if (gratisDesde === undefined && ofreceGratis(enUso)) return { falta: t.gratisDesde };
  return { domicilio: { lugarId: antes.lugarId, version: antes.version, como: enUso, costo: costo ?? null, minimo, gratisDesde: gratisDesde ?? null, zonas: [...zonas, ...lejos] } };
}

/** *Free from* says something only where she charges an amount she knows. */
export function ofreceGratis(como: Como | null): boolean {
  return como === 'fijo' || como === 'colonia' || como === 'distancia';
}
