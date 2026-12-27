import type { CompraEnCola } from '@/api/cola';
import { PROVEEDOR_MAXIMO, RENGLONES_MAXIMO, sinMontos, type Compra, type CompraNueva, type PaginaDeCompras, type Proveedor, type RenglonDeCompra } from '@/api/compras';
import { NOMBRE_MAXIMO, UNIDADES, type Insumo, type Insumos, type Unidad } from '@/api/insumos';
import { parseCount, parsePesos } from '@/api/listing';
import { formatMXN } from '@/format/mxn';
import { guardarAMedias, leerAMedias } from '@/lib/aMedias';
import { cantidadTexto, cuantoDice, enSuLista, enUnidad, loQueFalta } from '@/lib/insumos';
import type { DeviceStore } from '@/lib/store';
import { momentOf } from '@/lib/ventana';
import { ES } from '@/strings';

// ============================================================================
// *COMPRAS*, PURE: what she is writing, what it comes to, and what was bought before. Card 185 of the board, on `0141`
// (`@/api/compras`). `test/compras.test.ts` pins it.
//
// ⚠️ ONLY WHAT WAS BOUGHT IS ASKED FOR. How much, for how much, from whom and the ticket's total are each hers to leave out, and
// what she leaves out is never guessed.
// ============================================================================

// ----------------------------------------------------------------------------
// What she is writing
// ----------------------------------------------------------------------------

export interface RenglonEscrito {
  readonly id: string;
  readonly insumo: string | null;
  readonly nombre: string;
  /** How much of it; with `bultos`, how much each of them brings. */
  readonly cuanto: string;
  readonly unidad: Unidad | null;
  /** How her list measures it; `null`: it does not. */
  readonly medida: Unidad | null;
  /** `null`: not in boxes or bags. */
  readonly bultos: string | null;
  readonly pagado: string;
}
export interface Borrador {
  readonly renglones: readonly RenglonEscrito[];
  readonly proveedor: string;
  readonly total: string;
  /** `null`: she did not ask to write it. */
  readonly iva: string | null;
}
export const EN_BLANCO: Borrador = { renglones: [], proveedor: '', total: '', iva: null };

export const renglonNuevo = (id: string, i: Pick<Insumo, 'id' | 'nombre' | 'unidad'> | string): RenglonEscrito =>
  typeof i === 'string' ? { id, insumo: null, nombre: i, cuanto: '', unidad: null, medida: null, bultos: null, pagado: '' } : { id, insumo: i.id, nombre: i.nombre, cuanto: '', unidad: i.unidad, medida: i.unidad === 'pza' ? null : i.unidad, bultos: null, pagado: '' };

/** What it may be bought in: as she measures it, or by the piece; of what she does not measure, any. */
export const medidasPara = (r: Pick<RenglonEscrito, 'medida'>): readonly Unidad[] => UNIDADES.filter((u) => r.medida === null || u === 'pza' || enUnidad(1, u, r.medida) !== null);

export const llano = (x: string): string => x.trim().replace(/\s+/g, ' ').normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es');

/** How many of her list are offered at once; the rest, by writing part of the name. */
export const A_LA_VISTA = 12;

/**
 * What to tap: with nothing written, what is missing and then the rest of her list; written, those like it. ⚠️ Those already in
 * the purchase stay among what is missing, marked: a chip that went away would move the others under her finger. `suelto`: it is
 * not on her list, and is bought all the same.
 */
export function paraComprar(insumos: Insumos, lugar: string | null, renglones: readonly RenglonEscrito[], escrito: string): { readonly falta: readonly Insumo[]; readonly otros: readonly Insumo[]; readonly mas: number; readonly suelto: string | null } {
  const busca = llano(escrito);
  const { noHay, poco } = loQueFalta(insumos, lugar);
  const falta = [...noHay, ...poco];
  const suyos = enSuLista(insumos);
  const parecidos = suyos.filter((i) => (busca === '' ? !falta.includes(i) : llano(i.nombre).includes(busca)));
  const nombre = escrito.trim().replace(/\s+/g, ' ');
  const yaEsta = suyos.some((i) => llano(i.nombre) === busca) || renglones.some((r) => llano(r.nombre) === busca);
  return { falta: busca === '' ? falta : [], otros: parecidos.slice(0, A_LA_VISTA), mas: Math.max(0, parecidos.length - A_LA_VISTA), suelto: busca === '' || yaEsta ? null : nombre };
}

/** What she wrote of one, or why it cannot be sent. */
function renglonDe(r: RenglonEscrito): RenglonDeCompra | { readonly falta: string } {
  const base = { id: r.id, insumo: r.insumo, nombre: r.nombre };
  const pagado = r.pagado.trim() === '' ? null : parsePesos(r.pagado);
  if (r.pagado.trim() !== '' && (pagado === null || pagado > MONTO_MAXIMO)) return { falta: ES.compras.faltaPrecio(r.nombre) };
  const sinBultos = r.bultos === null || r.bultos.trim() === '';
  if (r.cuanto.trim() === '') return sinBultos ? { ...base, cantidad: null, unidad: null, bultos: null, pagado } : { falta: ES.compras.faltaCadaUno(r.nombre) };
  const cuanto = cuantoDice(r.cuanto, r.unidad);
  if (cuanto === null || cuanto === 0) return { falta: ES.compras.faltaCuanto(r.nombre) };
  if (r.unidad === null) return { falta: ES.compras.faltaUnidad(r.nombre) };
  const bultos = sinBultos ? null : parseCount(r.bultos);
  if (!sinBultos && bultos === null) return { falta: ES.compras.faltanBultos(r.nombre) };
  const cantidad = Math.round(cuanto * (bultos ?? 1) * 1000) / 1000;
  if (cantidad >= 1_000_000) return { falta: ES.compras.faltaCuanto(r.nombre) };
  return { ...base, cantidad, unidad: r.unidad, bultos, pagado };
}
const MONTO_MAXIMO = 999_999_999;

/** What she has paid so far, and whether that is all of it: every one priced. */
export function sumaDe(renglones: readonly RenglonEscrito[]): { readonly suma: number; readonly completa: boolean } {
  const pagados = renglones.map((r) => (r.pagado.trim() === '' ? null : parsePesos(r.pagado)));
  return { suma: pagados.reduce<number>((s, p) => s + (p ?? 0), 0), completa: renglones.length > 0 && pagados.every((p) => p !== null) };
}

/** What *Guardar* sends, or the first thing that is not right, in words. */
export function compraDe(b: Borrador, lugar: string, id: string): { readonly compra: CompraNueva } | { readonly falta: string } {
  if (b.renglones.length === 0) return { falta: ES.compras.faltaQue };
  if (b.renglones.length > RENGLONES_MAXIMO) return { falta: ES.compras.sonMuchos(RENGLONES_MAXIMO) };
  const renglones: RenglonDeCompra[] = [];
  for (const r of b.renglones) {
    if (r.nombre.length > NOMBRE_MAXIMO) return { falta: ES.insumos.muyLargo(`${r.nombre.slice(0, 20)}…`) };
    const uno = renglonDe(r);
    if ('falta' in uno) return uno;
    renglones.push(uno);
  }
  const proveedor = b.proveedor.trim().replace(/\s+/g, ' ');
  if (proveedor.length > PROVEEDOR_MAXIMO) return { falta: ES.insumos.muyLargo(`${proveedor.slice(0, 20)}…`) };
  // ⚠️ `0141` refuses it too: a supplier is a name, and nothing here keeps a phone.
  if (llevaTelefono(proveedor)) return { falta: ES.compras.sinTelefono };
  const { suma } = sumaDe(b.renglones);
  const total = b.total.trim() === '' ? null : parsePesos(b.total);
  if (b.total.trim() !== '' && (total === null || total > MONTO_MAXIMO)) return { falta: ES.compras.faltaTotal };
  if (total !== null && total < suma) return { falta: ES.compras.totalMenor(formatMXN(suma)) };
  const conIva = b.iva !== null && b.iva.trim() !== '';
  const iva = conIva ? parsePesos(b.iva) : null;
  if (conIva && iva === null) return { falta: ES.compras.faltaIva };
  if (iva !== null && iva > (total ?? suma)) return { falta: ES.compras.ivaMayor };
  return { compra: { id, lugar, proveedor: proveedor === '' ? null : proveedor, renglones, total, iva } };
}

export const llevaTelefono = (nombre: string): boolean => /\d{7}/.test(nombre.replace(/[\s().+-]/g, ''));

/** Those she has bought from, like what she is writing; all of them while she writes nothing. */
export function proveedoresPara(todos: readonly Proveedor[], escrito: string): readonly Proveedor[] {
  const busca = llano(escrito);
  return todos.filter((p) => llano(p.nombre).includes(busca)).slice(0, A_LA_VISTA);
}

// ---- left half written ----

const clave = (cual: string): string => `compra:${cual}`;
const EN_BLANCO_TEXTO = JSON.stringify(EN_BLANCO);

export const guardarBorrador = (cual: string, b: Borrador, ahora = new Date(), store?: DeviceStore): void => guardarAMedias(clave(cual), JSON.stringify(b) === EN_BLANCO_TEXTO ? null : b, ahora, store);
export const borradorDe = (cual: string, ahora = new Date(), store?: DeviceStore): Borrador => borradorOf(leerAMedias(clave(cual), ahora, store)?.que) ?? EN_BLANCO;

/** Anything that is not whole is nothing. */
function borradorOf(v: unknown): Borrador | null {
  const b = (v ?? {}) as Partial<Record<keyof Borrador, unknown>>;
  if (!Array.isArray(b.renglones) || typeof b.proveedor !== 'string' || typeof b.total !== 'string') return null;
  const renglones = b.renglones.flatMap((x: unknown): RenglonEscrito[] => {
    const r = (x ?? {}) as Partial<Record<keyof RenglonEscrito, unknown>>;
    if (typeof r.id !== 'string' || typeof r.nombre !== 'string' || typeof r.cuanto !== 'string' || typeof r.pagado !== 'string') return [];
    return [
      {
        id: r.id,
        insumo: typeof r.insumo === 'string' ? r.insumo : null,
        nombre: r.nombre,
        cuanto: r.cuanto,
        unidad: UNIDADES.find((u) => u === r.unidad) ?? null,
        medida: UNIDADES.find((u) => u === r.medida) ?? null,
        bultos: typeof r.bultos === 'string' ? r.bultos : null,
        pagado: r.pagado,
      },
    ];
  });
  return renglones.length === b.renglones.length ? { renglones, proveedor: b.proveedor, total: b.total, iva: typeof b.iva === 'string' ? b.iva : null } : null;
}

// ----------------------------------------------------------------------------
// What was bought
// ----------------------------------------------------------------------------

/** As `useInfiniteQuery` keeps them. */
export interface ComprasLeidas {
  readonly pages: readonly PaginaDeCompras[];
  readonly pageParams: readonly unknown[];
}
/** `espera`: on this phone alone, not sent yet. */
export type CompraVista = Compra & { readonly espera?: CompraEnCola };

/** `deOtra`: whether one that waits was written by somebody else on this device. ⚠️ Then its amounts are for who sees everybody's alone. */
export function comprasConCola(paginas: readonly PaginaDeCompras[] | undefined, envios: readonly CompraEnCola[], deOtra: (e: CompraEnCola) => boolean = () => false): readonly CompraVista[] | undefined {
  const leidas = paginas?.flatMap((p) => p.compras);
  if (leidas === undefined && envios.length === 0) return undefined;
  const esperan = envios
    .filter((e) => leidas?.some((c) => c.id === e.compra.id) !== true)
    .map((e): CompraVista => {
      const c: CompraVista = { ...e.compra, total: totalDe(e.compra), en: new Date(e.en), quien: null, montos: true, quitada: null, sePuedeQuitar: true, espera: e };
      return deOtra(e) && paginas?.[0]?.montos !== true ? sinMontos(c) : c;
    })
    .reverse();
  return [...esperan, ...(leidas ?? [])];
}

/** As `0141` says it: what she wrote, or what they add up to if each is priced. */
function totalDe(c: CompraNueva): number | null {
  if (c.total !== null) return c.total;
  return c.renglones.every((r) => r.pagado !== null) ? c.renglones.reduce((s, r) => s + (r.pagado ?? 0), 0) : null;
}

/** One the database answered: in its own place, or the first if it was not there. */
export function conCompra(leidas: ComprasLeidas, c: Compra): ComprasLeidas {
  const estaba = leidas.pages.some((p) => p.compras.some((x) => x.id === c.id));
  return { ...leidas, pages: leidas.pages.map((p, n) => ({ ...p, compras: estaba ? p.compras.map((x) => (x.id === c.id ? c : x)) : n === 0 ? [c, ...p.compras] : p.compras })) };
}

/** *Queso, Refresco y 3 más*. */
export function queSeCompro(c: Pick<Compra, 'renglones'>): string {
  const dos = c.renglones.slice(0, 2).map((r) => r.nombre).join(', ');
  return c.renglones.length > 2 ? ES.insumos.yMas(dos, c.renglones.length - 2) : dos;
}

/** Its line in the list: where, how much, what, when and who. */
export function compraTexto(c: CompraVista, ahora: Date): { readonly titulo: string; readonly monto: string | null; readonly detalle: string } {
  const cuando = c.espera !== undefined ? ES.compras.porEnviar : c.quitada !== null ? ES.compras.quitada : momentOf(c.en, ahora);
  return {
    titulo: c.proveedor ?? queSeCompro(c),
    monto: c.montos && c.total !== null ? formatMXN(c.total) : null,
    detalle: [c.proveedor === null ? null : queSeCompro(c), cuando, c.quien].filter((x) => x !== null).join(' · '),
  };
}

/** *24 piezas, en 2 paquetes*. */
export function cuantoSeCompro(r: RenglonDeCompra): string | null {
  if (r.cantidad === null || r.unidad === null) return null;
  const cuanto = cantidadTexto(r.cantidad, r.unidad);
  return r.bultos === null ? cuanto : ES.compras.enBultos(cuanto, r.bultos);
}
