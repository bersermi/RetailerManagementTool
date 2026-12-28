import type { MermaEnCola } from '@/api/cola';
import type { Insumo, Insumos, Unidad } from '@/api/insumos';
import { parseCount } from '@/api/listing';
import { PIEZAS_MAXIMO, type Merma, type MermaNueva, type PaginaDeMerma, type Porque } from '@/api/merma';
import type { Platillo, Platillos } from '@/api/platillos';
import { A_LA_VISTA, llano } from '@/lib/compras';
import { cantidadTexto, cuantoDice, enSuLista } from '@/lib/insumos';
import { momentOf } from '@/lib/ventana';
import { ES } from '@/strings';

// ============================================================================
// *MERMA*, PURE: what she is writing, and what was thrown away before. Card 185 of the board, on `0142` (`@/api/merma`).
// `test/merma.test.ts` pins it.
//
// ⚠️ WHAT IS THE USUAL IS ALREADY CHOSEN: one of a dish, left over; a supply, gone bad. So it is the thing, and *Guardar*.
// ============================================================================

/** What was thrown away: one of her dishes, or one of her supplies. */
export type Tirado = { readonly platillo: Platillo } | { readonly insumo: Insumo };

export interface MermaEscrita {
  /** How much, or how many of a dish. */
  readonly cuanto: string;
  readonly unidad: Unidad | null;
  readonly tamano: string | null;
  readonly porque: Porque;
}
export const loDeSiempre = (que: Tirado): MermaEscrita =>
  'platillo' in que ? { cuanto: '1', unidad: null, tamano: que.platillo.tamanos.length === 1 ? que.platillo.tamanos[0].id : null, porque: 'sobro' } : { cuanto: '', unidad: que.insumo.unidad, tamano: null, porque: 'echado_a_perder' };

/** What to tap: those like what she writes, or the first of each. `mas`: how many are not shown. */
export function paraTirar(insumos: Insumos, menu: Platillos | undefined, escrito: string): { readonly platillos: readonly Platillo[]; readonly insumos: readonly Insumo[]; readonly mas: number } {
  const busca = llano(escrito);
  const platillos = (menu?.platillos ?? []).filter((p) => p.activo && llano(p.nombre).includes(busca));
  const suyos = enSuLista(insumos).filter((i) => llano(i.nombre).includes(busca));
  return { platillos: platillos.slice(0, A_LA_VISTA), insumos: suyos.slice(0, A_LA_VISTA), mas: Math.max(0, platillos.length - A_LA_VISTA) + Math.max(0, suyos.length - A_LA_VISTA) };
}

/** What *Guardar* sends, or what is not right, in words. */
export function mermaDe(que: Tirado, m: MermaEscrita, lugar: string, id: string): { readonly merma: MermaNueva } | { readonly falta: string } {
  if ('platillo' in que) {
    const { platillo: p } = que;
    const tamano = p.tamanos.find((t) => t.id === m.tamano);
    if (p.tamanos.length > 0 && tamano === undefined) return { falta: ES.tirado.faltaTamano };
    const cuantos = parseCount(m.cuanto);
    if (cuantos === null || cuantos < 1 || cuantos > PIEZAS_MAXIMO) return { falta: ES.tirado.faltaCuantos };
    return { merma: { id, lugar, insumo: null, platillo: p.id, tamano: tamano?.id ?? null, nombre: tamano === undefined ? p.nombre : `${p.nombre} ${tamano.nombre}`, cantidad: cuantos, unidad: null, porque: m.porque } };
  }
  const base = { id, lugar, insumo: que.insumo.id, platillo: null, tamano: null, nombre: que.insumo.nombre, porque: m.porque };
  if (m.cuanto.trim() === '') return { merma: { ...base, cantidad: null, unidad: null } };
  const cuanto = cuantoDice(m.cuanto, m.unidad);
  if (cuanto === null || cuanto === 0) return { falta: ES.tirado.faltaCuanto };
  if (m.unidad === null) return { falta: ES.tirado.faltaUnidad };
  return { merma: { ...base, cantidad: cuanto, unidad: m.unidad } };
}

// ---- what was thrown away ----

/** As `useInfiniteQuery` keeps them. */
export interface MermaLeida {
  readonly pages: readonly PaginaDeMerma[];
  readonly pageParams: readonly unknown[];
}
/** `espera`: on this phone alone, not sent yet. */
export type MermaVista = Merma & { readonly espera?: MermaEnCola };

export function mermaConCola(paginas: readonly PaginaDeMerma[] | undefined, envios: readonly MermaEnCola[]): readonly MermaVista[] | undefined {
  const leidas = paginas?.flatMap((p) => p.merma);
  if (leidas === undefined && envios.length === 0) return undefined;
  const esperan = envios
    .filter((e) => leidas?.some((m) => m.id === e.merma.id) !== true)
    .map((e): MermaVista => ({ ...e.merma, en: new Date(e.en), quien: null, desconto: false, quitada: null, sePuedeQuitar: true, espera: e }))
    .reverse();
  return [...esperan, ...(leidas ?? [])];
}

/** One the database answered: in its own place, or the first if it was not there. */
export function conMerma(leidas: MermaLeida, m: Merma): MermaLeida {
  const estaba = leidas.pages.some((p) => p.merma.some((x) => x.id === m.id));
  return { ...leidas, pages: leidas.pages.map((p, n) => ({ ...p, merma: estaba ? p.merma.map((x) => (x.id === m.id ? m : x)) : n === 0 ? [m, ...p.merma] : p.merma })) };
}

/** *2 × Torta grande* or *Masa · 1.5 kg*. */
export function queSeTiro(m: MermaNueva): string {
  if (m.platillo !== null) return ES.tirado.veces(m.cantidad ?? 1, m.nombre);
  return m.cantidad === null || m.unidad === null ? m.nombre : `${m.nombre} · ${cantidadTexto(m.cantidad, m.unidad)}`;
}

/** Its line in the list: what, why, when and who. */
export function mermaTexto(m: MermaVista, ahora: Date): { readonly titulo: string; readonly detalle: string } {
  const cuando = m.espera !== undefined ? ES.tirado.porEnviar : m.quitada !== null ? ES.tirado.quitada : momentOf(m.en, ahora);
  return { titulo: queSeTiro(m), detalle: [ES.tirado.porques[m.porque], cuando, m.quien].filter((x) => x !== null).join(' · ') };
}
