// ============================================================================
// A DELIVERY NOTE AS A TABLE (card wera-mx/pendientes#67): what each row of Comprar shows and puts in the
// basket when she copies the paper with a keyboard. The computer's table draws it and decides nothing.
//
// ⚠️ THE BASKET IS THE SAME ONE the phone's pad fills, line by line and at the same cost per base unit: a row
// is the pad's boxes side by side, with `@/cart/paquete`'s rules for a caja. What she has typed is kept as
// typed (`Borrador`) only so that `2.` can become `2.5`; the basket holds the figure at every key.
//
// ⚠️ AN EMPTY COST IS LAST TIME'S COST, which is what the box shows again when she leaves it. Where there is
// no last time the row asks for it, and the note is not recorded without it.
// ============================================================================

import { priceCentavos, type CatalogEntry, type Pack, type UnitFactors } from '@/api/catalog';
import type { ShopDocument } from '@/api/documents';
import { enCaja, soloCifras } from '@/api/priceTable';
import { parsePesos } from '@/api/catalogWrite';
import { sinComas } from '@/format/escrita';
import { DECIMALES_COSTO, MAX_ENTEROS, cantidadDe, costoDe, decimalesDe } from '@/cart/bascula';
import type { Loaded } from '@/cart/cart';
import {
  MAX_PAQUETES,
  baseDeLlegada,
  contenidoBase,
  costoAlCambiar,
  costoDePaquete,
  costoPorBase,
  lineaDe,
  modoInicial,
  paqueteDe,
  paquetesDe,
  traeInicial,
  type LineaEnPaquetes,
  type Llegada,
  type Modo,
} from '@/cart/paquete';
import { qtyShown, shownUnitOf } from '@/cart/quantity';

/** What her boxes say for one product; a `null` cost is one she has not touched. */
export interface Borrador {
  readonly modo: Modo;
  readonly cantidad: string;
  readonly trae: string;
  readonly costo: string | null;
}
export type Borradores = Readonly<Record<string, Borrador>>;

/** What the row is read from: the basket's line, and what the shop and this device remember. */
export interface DeDonde {
  readonly entry: CatalogEntry;
  /** Base units in the basket, `0` for none, and the cost typed for them. */
  readonly base: number;
  readonly stored: string | undefined;
  /** What this supplier charged last time, per base unit. */
  readonly anterior: string | null;
  readonly llegada: Llegada | undefined;
  readonly factors: UnitFactors;
}

export interface Renglon {
  readonly borrador: Borrador;
  readonly pack: Pack | null;
  readonly unidad: string;
  readonly costo: string;
  readonly qtyBase: number | null;
  readonly perBase: string | null;
  /** For one caja where she counts cajas, else for the unit it is sold in; centavos. */
  readonly costoUno: number | null;
  readonly anteriorUno: number | null;
  /** What it comes to per unit sold, centavos. */
  readonly porUnidad: number | null;
  readonly linea: LineaEnPaquetes | null;
}

function costoEscrito(perBase: string | null, modo: Modo, trae: string, { entry, factors }: DeDonde): number | null {
  if (perBase === null) return null;
  if (modo === 'suelto') {
    const factor = factors[entry.priceUnit];
    return factor === undefined ? null : priceCentavos(perBase, factor);
  }
  const pesos = costoDePaquete(perBase, trae, shownUnitOf(entry), factors);
  return pesos === null ? null : parsePesos(pesos);
}

/** The boxes as the basket has them, before she types. */
export function borradorDe({ entry, base, stored, llegada, factors }: DeDonde): Borrador {
  const enCajas = lineaDe(llegada, base, stored);
  const modo = base > 0 ? (enCajas === null ? 'suelto' : 'paquete') : modoInicial(entry, llegada);
  return {
    modo,
    cantidad: enCajas !== null ? enCajas.cuantos : base > 0 ? (qtyShown(base, shownUnitOf(entry), factors) ?? '') : '',
    trae: traeInicial(entry, llegada),
    costo: enCajas === null ? null : enCajas.costo,
  };
}

/** One row: what its boxes say and what they come to. */
export function renglonDe(de: DeDonde, tecleado: Borrador | undefined): Renglon {
  const { entry, factors, anterior, stored, base } = de;
  const borrador = tecleado ?? borradorDe(de);
  const { modo, trae } = borrador;
  const pack = paqueteDe(entry);
  const unidad = shownUnitOf(entry);
  const porCaja = modo === 'paquete' && pack !== null;
  const perBase =
    borrador.costo === null || borrador.costo === ''
      ? borrador.costo === null && base > 0 && stored !== undefined
        ? stored
        : anterior
      : porCaja
        ? costoPorBase(borrador.costo, trae, unidad, factors)
        : costoDe(borrador.costo, entry.priceUnit, factors);
  const qtyBase = porCaja ? baseDeLlegada(borrador.cantidad, trae, unidad, factors) : cantidadDe(borrador.cantidad, unidad, factors);
  const costoUno = costoEscrito(perBase, porCaja ? 'paquete' : 'suelto', trae, de);
  const costo = borrador.costo ?? (costoUno === null ? '' : enCaja(costoUno));
  return {
    borrador,
    pack,
    unidad,
    costo,
    qtyBase,
    perBase,
    costoUno,
    anteriorUno: costoEscrito(anterior, porCaja ? 'paquete' : 'suelto', trae, de),
    porUnidad: costoEscrito(perBase, 'suelto', trae, de),
    linea: porCaja && qtyBase !== null && perBase !== null ? { cuantos: borrador.cantidad, costo, base: qtyBase, perBase } : null,
  };
}

/** What a box keeps of what is typed: no more decimals or digits than it can hold. */
export function cifraDe(texto: string, decimales: number, enteros: number): string {
  const cifras = soloCifras(texto);
  // ⚠️ A cost keeps its comma while she types: *1,25* may still become *1,250*. `costoLeido`, once she leaves the box.
  const leida = decimales === DECIMALES_COSTO ? sinComas(cifras, decimales) : null;
  const muchas = leida !== null && leida.split('.')[0].length > enteros;
  if (cifras.includes(',') && decimales === DECIMALES_COSTO && !muchas) return cifras.slice(0, enteros + decimales + 2);
  const puntos = /^[1-9]\d{0,2}(?:,\d{3})+(?:\.|$)/.test(cifras) && (decimales === 0 || muchas || cifras.includes('.')) ? cifras.replace(/,/g, '') : cifras.replace(/,/g, '.');
  const [entero = '', ...resto] = puntos.split('.');
  const corto = entero.slice(0, enteros);
  return resto.length === 0 || decimales === 0 ? corto : `${corto === '' ? '0' : corto}.${resto.join('').slice(0, decimales)}`;
}

/** The cost as it was read, once she leaves its box: *65,50* becomes *65.5*. What is no price stays as she typed it. */
export function costoLeido(borrador: Borrador): Borrador {
  const centavos = borrador.costo?.includes(',') ? parsePesos(borrador.costo.replace(/,$/, '')) : null;
  return centavos === null ? borrador : { ...borrador, costo: enCaja(centavos) };
}

export type CampoDeNota = 'cantidad' | 'trae' | 'costo';

/** One box typed in. */
export function conTexto(antes: Borrador, campo: CampoDeNota, texto: string, unidad: string): Borrador {
  if (campo === 'costo') return { ...antes, costo: cifraDe(texto, DECIMALES_COSTO, MAX_ENTEROS.costo) };
  const enCajas = campo === 'cantidad' && antes.modo === 'paquete';
  return { ...antes, [campo]: cifraDe(texto, enCajas ? 0 : decimalesDe(unidad), enCajas ? MAX_PAQUETES : MAX_ENTEROS.cantidad) };
}

/** *Caja* to *kg* and back, as the pad does it: two cajas become 26 kg, and kilos become no count of cajas. */
export function conModo(renglon: Renglon, a: Modo, factors: UnitFactors): Borrador {
  const { borrador, qtyBase, unidad } = renglon;
  if (borrador.modo === a) return borrador;
  return {
    ...borrador,
    modo: a,
    cantidad: a === 'suelto' && qtyBase !== null ? (qtyShown(qtyBase, unidad, factors) ?? '') : '',
    costo: borrador.costo === null || borrador.costo === '' ? null : costoAlCambiar(borrador.costo, a, borrador.trae),
  };
}

/** How many she says came, for the word beside the box. */
export function cuantosDe({ borrador }: Renglon): number {
  return paquetesDe(borrador.cantidad) ?? 1;
}

/**
 * The rows: what this supplier brings, and whatever else is already on the note. A search looks in the whole
 * catalog; `todos` is the whole catalog with no search.
 */
export function filasDeNota(
  ordered: readonly CatalogEntry[],
  encontrados: readonly CatalogEntry[] | null,
  bought: Readonly<Record<string, string>>,
  enNota: ReadonlySet<string>,
  todos: boolean,
): readonly CatalogEntry[] {
  if (encontrados !== null) return encontrados;
  if (todos) return ordered;
  return ordered.filter((entry) => bought[entry.id] !== undefined || enNota.has(entry.id));
}

/** This supplier's newest delivery among those read, or `null`. */
export function ultimaDe(documents: readonly ShopDocument[], providerId: string | null): ShopDocument | null {
  if (providerId === null) return null;
  const suyas = documents.filter((one) => one.kind === 'purchase' && one.providerId === providerId);
  return suyas.reduce<ShopDocument | null>((mejor, one) => (mejor === null || one.at > mejor.at ? one : mejor), null);
}

/**
 * *Igual que la última vez*: that delivery's products, amounts and costs, as a new note. ⚠️ It corrects nothing,
 * so it carries no document; a product no longer in the catalog stays out.
 */
export function igualQue(ultima: ShopDocument, prefill: Loaded, entries: readonly CatalogEntry[]): Loaded {
  const hay = new Set(entries.map((entry) => entry.id));
  return { ...prefill, lines: prefill.lines.filter((line) => hay.has(line.variantId)), providerId: ultima.providerId, corrects: null, wasteDay: 0 };
}

/**
 * A line of last time's, back in cajas: the ledger keeps kilos, and she counts what the truck brings. `null` when
 * they do not come out whole, or she counted this product loose the last time.
 */
export function enCajas(entry: CatalogEntry, base: number, perBase: string, llegada: Llegada | undefined, factors: UnitFactors): { readonly trae: string; readonly linea: LineaEnPaquetes } | null {
  if (modoInicial(entry, llegada) === 'suelto') return null;
  const trae = traeInicial(entry, llegada);
  const una = contenidoBase(trae, shownUnitOf(entry), factors);
  if (una === null || base % una !== 0) return null;
  const cuantos = String(base / una);
  const costo = costoDePaquete(perBase, trae, shownUnitOf(entry), factors);
  const centavos = costo === null ? null : parsePesos(costo);
  return centavos === null || paquetesDe(cuantos) === null ? null : { trae, linea: { cuantos, costo: enCaja(centavos), base, perBase } };
}

export interface Subio {
  readonly entry: CatalogEntry;
  /** Per unit sold, centavos. */
  readonly antes: number;
  readonly ahora: number;
}

/** What this note says costs more than last time, the biggest rise first. */
export function subieron(
  lineas: readonly { readonly entry: CatalogEntry; readonly perBase: string | undefined; readonly anterior: string | null }[],
  factors: UnitFactors,
): readonly Subio[] {
  const out: Subio[] = [];
  for (const { entry, perBase, anterior } of lineas) {
    const factor = factors[entry.priceUnit];
    if (perBase === undefined || anterior === null || factor === undefined) continue;
    const ahora = priceCentavos(perBase, factor);
    const antes = priceCentavos(anterior, factor);
    if (ahora !== null && antes !== null && ahora > antes) out.push({ entry, antes, ahora });
  }
  return out.sort((a, b) => b.ahora / b.antes - a.ahora / a.antes);
}
