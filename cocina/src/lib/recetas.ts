import type { Insumo, Insumos, Unidad } from '@/api/insumos';
import type { DeQue, LoQueLleva, Receta, RecetaNueva, Recetas } from '@/api/recetas';
import type { Platillo, Platillos } from '@/api/platillos';
import { cantidadTexto, cuantoDice, enSuLista, enUnidad } from '@/lib/insumos';
import { ES } from '@/strings';

// ============================================================================
// *QUÉ LLEVA*, PURE: what of a dish can take supplies, how each reads, and what she is writing. Card 206 of the board, on
// `0137` (`@/api/recetas`). `test/recetas.test.ts` pins it.
//
// ⚠️ A SALE ADDS THEM: the dish's, always; its size's and its options', over it. So each is written apart, once.
// ============================================================================

/** One thing that takes supplies. */
export interface Parte {
  readonly de: DeQue;
  readonly id: string;
  readonly nombre: string;
  /** The list of options it is one of. */
  readonly grupo: string | null;
  /** Of an option: in how many dishes it is asked, this one included. */
  readonly enCuantos: number;
}

/** The dish first, then its sizes, then the options of each list it asks for, in the order of her menu. */
export function partesDe(p: Platillo, menu: Platillos): readonly Parte[] {
  const grupos = p.grupos.flatMap((id) => menu.grupos.filter((g) => g.id === id));
  const solo = p.tamanos.length === 0 && grupos.length === 0;
  return [
    { de: 'platillo', id: p.id, nombre: solo ? p.nombre : ES.recetas.siempre, grupo: null, enCuantos: 1 },
    ...p.tamanos.map((t): Parte => ({ de: 'tamano', id: t.id, nombre: ES.recetas.ademas(t.nombre), grupo: null, enCuantos: 1 })),
    ...grupos.flatMap((g) =>
      g.opciones.map((o): Parte => ({ de: 'opcion', id: o.id, nombre: o.nombre, grupo: g.nombre, enCuantos: menu.platillos.filter((x) => x.grupos.includes(g.id)).length })),
    ),
  ];
}

export const recetaDe = (recetas: Recetas, id: string): readonly LoQueLleva[] => recetas.recetas.find((r: Receta) => r.id === id)?.lleva ?? [];

const suyo = (insumos: Insumos, id: string): Insumo | undefined => insumos.insumos.find((i) => i.id === id);

/** *Tortillas 3 piezas, Aceite y 2 más*, or `null`: nothing written. */
export function llevaTexto(lleva: readonly LoQueLleva[], insumos: Insumos): string | null {
  const cuales = lleva.flatMap((l) => {
    const i = suyo(insumos, l.insumo);
    if (i === undefined) return [];
    return [l.cantidad === null || l.unidad === null || l.otraMedida ? i.nombre : `${i.nombre} ${cantidadTexto(l.cantidad, l.unidad)}`];
  });
  if (cuales.length === 0) return null;
  return cuales.length > 3 ? ES.insumos.yMas(cuales.slice(0, 2).join(', '), cuales.length - 2) : cuales.join(', ');
}

/** Whether something of it has to be written again: she measures that supply otherwise now. */
export const porEscribir = (lleva: readonly LoQueLleva[]): boolean => lleva.some((l) => l.otraMedida);

/** The line under *Qué lleva* in the dish: how many supplies it takes in all, whatever its size or options. */
export function resumenDe(p: Platillo, menu: Platillos, recetas: Recetas): string {
  const suyas = partesDe(p, menu).flatMap((parte) => recetaDe(recetas, parte.id));
  if (porEscribir(suyas)) return ES.recetas.otraVez;
  const cuantos = new Set(suyas.map((l) => l.insumo)).size;
  return cuantos === 0 ? ES.recetas.nada : ES.recetas.cuantos(cuantos);
}

// ----------------------------------------------------------------------------
// What she is writing
// ----------------------------------------------------------------------------

export interface Renglon {
  readonly insumo: string;
  readonly escrito: string;
  readonly unidad: Unidad | null;
}

/** ⚠️ In a dish it is by the gram what she buys by the kilo. */
const DE_POCO: Readonly<Record<Unidad, Unidad>> = { kg: 'g', g: 'g', l: 'ml', ml: 'ml', pza: 'pza' };

export const renglonDe = (i: Insumo): Renglon => ({ insumo: i.id, escrito: '', unidad: i.porCantidad && i.unidad !== null ? DE_POCO[i.unidad] : null });

/** What it takes now, to change. Written in a measure that is no longer the supply's, how much is asked again. */
export function escritoDe(lleva: readonly LoQueLleva[], insumos: Insumos): readonly Renglon[] {
  return lleva.flatMap((l) => {
    const i = suyo(insumos, l.insumo);
    if (i === undefined) return [];
    return [l.cantidad === null || l.otraMedida ? renglonDe(i) : { insumo: l.insumo, escrito: String(l.cantidad), unidad: l.unidad }];
  });
}

/** Whether how much of it is asked: she keeps it by quantity. */
export const sePideCuanto = (i: Insumo): boolean => i.porCantidad && i.unidad !== null;

/** What *Guardar* sends, or the first thing that is not a quantity, in words. ⚠️ Left empty, the supply is only named. */
export function recetaGuardada(parte: Pick<Parte, 'de' | 'id'>, renglones: readonly Renglon[], insumos: Insumos): { readonly receta: RecetaNueva } | { readonly falta: string } {
  const lleva: RecetaNueva['lleva'][number][] = [];
  for (const r of renglones) {
    const i = suyo(insumos, r.insumo);
    if (i === undefined) continue;
    const pide = sePideCuanto(i) && i.unidad !== null;
    if (!pide || r.escrito.trim() === '') {
      // Not by quantity now, but it was: what was written of it is kept for when she turns it on again.
      const guardada = !pide && r.escrito.trim() !== '' && r.unidad !== null && i.unidad !== null && enUnidad(1, r.unidad, i.unidad) !== null ? cuantoDice(r.escrito, r.unidad) : null;
      lleva.push({ insumo: r.insumo, cantidad: guardada, unidad: guardada === null ? null : r.unidad });
      continue;
    }
    const unidad = r.unidad !== null && enUnidad(1, r.unidad, i.unidad as Unidad) !== null ? r.unidad : (i.unidad as Unidad);
    const cuanto = cuantoDice(r.escrito, unidad);
    if (cuanto === null || cuanto === 0) return { falta: ES.recetas.faltaCuanto(i.nombre) };
    lleva.push({ insumo: r.insumo, cantidad: cuanto, unidad });
  }
  return { receta: { de: parte.de, id: parte.id, lleva } };
}

const llano = (x: string): string => x.trim().replace(/\s+/g, ' ').normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es');

/** How many are offered at once; the rest, by writing part of the name. */
export const A_LA_VISTA = 24;

/** Those she may add: on her list, not in it yet, and like what she wrote. `nuevo`: it is on no list, and can be added to hers. */
export function paraElegir(insumos: Insumos, renglones: readonly Renglon[], escrito: string): { readonly cuales: readonly Insumo[]; readonly faltan: number; readonly nuevo: string | null } {
  const busca = llano(escrito);
  const suyos = enSuLista(insumos);
  const parecidos = suyos.filter((i) => llano(i.nombre).includes(busca) && !renglones.some((r) => r.insumo === i.id));
  const nuevo = busca === '' || suyos.some((i) => llano(i.nombre) === busca) ? null : escrito.trim().replace(/\s+/g, ' ');
  return { cuales: parecidos.slice(0, A_LA_VISTA), faltan: Math.max(0, parecidos.length - A_LA_VISTA), nuevo };
}
