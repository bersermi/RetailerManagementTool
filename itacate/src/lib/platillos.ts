// ============================================================================
// WHAT A KITCHEN'S DISHES SAY ON HER PAGE. Card 132 of the board, on `@/api/platillos`: the words of a
// price, of a group of options and of when a dish is served, her sections, and what a search finds.
// It draws nothing and decides nothing the database already did (`noHay` is its word).
//
// ⚠️ TO READ, NOT TO CHOOSE: nothing here is reserved, so a group says what will be asked, and no dish
// is hidden because of the hour: *De lunes a viernes, de 8:00 a 12:00* is said, never worked out against
// a phone's clock in another zone. Wera Cocina's copy is `cocina/src/vecinos/platillos.ts`.
// ============================================================================

import type { GrupoDelMenu, MenuDePlatillos, OpcionDelMenu, PlatilloDelMenu } from '@/api/platillos';
import { formatMXN } from '@/format/mxn';
import { ES } from '@/strings';

export interface SeccionDePlatillos {
  readonly id: string;
  /** `null`: no title is drawn. */
  readonly titulo: string | null;
  readonly platillos: readonly PlatilloDelMenu[];
}

/** How many dishes her page shows before *Ver todo el menú*. */
export const PLATILLOS_A_LA_VISTA = 6;
/** From how many dishes the whole menu has a search box. */
export const CON_BUSCADOR = 10;

/**
 * Her menu by categories, in her order; dishes with no category come first, untitled, so they are never read as part
 * of another's. ⚠️ ONE CATEGORY AND NOTHING ELSE HAS NO TITLE.
 */
export function seccionesDe(menu: MenuDePlatillos): readonly SeccionDePlatillos[] {
  const conocidas = new Set(menu.categorias.map((c) => c.id));
  const sueltos = menu.platillos.filter((p) => p.categoria === null || !conocidas.has(p.categoria));
  const secciones: SeccionDePlatillos[] = sueltos.length === 0 ? [] : [{ id: '', titulo: null, platillos: sueltos }];
  for (const c of menu.categorias) {
    const platillos = menu.platillos.filter((p) => p.categoria === c.id);
    if (platillos.length > 0) secciones.push({ id: c.id, titulo: c.nombre, platillos });
  }
  return secciones.length === 1 ? [{ ...secciones[0], titulo: null }] : secciones;
}

/** What her page shows first: her first sections, up to `cuantos` dishes; `hayMas` opens the rest. */
export function primerosDe(
  secciones: readonly SeccionDePlatillos[],
  cuantos = PLATILLOS_A_LA_VISTA,
): { readonly secciones: readonly SeccionDePlatillos[]; readonly hayMas: boolean } {
  const primeras: SeccionDePlatillos[] = [];
  let quedan = cuantos;
  for (const seccion of secciones) {
    if (quedan === 0) break;
    const platillos = seccion.platillos.slice(0, quedan);
    primeras.push({ ...seccion, platillos });
    quedan -= platillos.length;
  }
  return { secciones: primeras, hayMas: secciones.reduce((n, s) => n + s.platillos.length, 0) > cuantos };
}

/** Her price in words: one, or *Desde $45* when its sizes cost different — of those there are today, if any. */
export function precioTexto(p: PlatilloDelMenu): string {
  if (p.precio !== null) return formatMXN(p.precio);
  const hay = p.tamanos.filter((t) => !t.noHay);
  const precios = (hay.length > 0 ? hay : p.tamanos).map((t) => t.precio);
  const menor = Math.min(...precios);
  return precios.every((x) => x === menor) ? formatMXN(menor) : ES.pagina.menuDesde(formatMXN(menor));
}

/** *+ $15.50*, or `null` for an option that adds nothing. */
export function extraTexto(o: OpcionDelMenu): string | null {
  return o.extra === 0 ? null : ES.pagina.menuExtra(formatMXN(o.extra));
}

/** What a group asks for: *Elige 1*, *Elige hasta 3*, *Elige de 1 a 2*. */
export function eligeTexto(g: GrupoDelMenu): string {
  const { minimo, maximo } = g;
  if (minimo === 0) return maximo === null ? ES.pagina.menuOpcional : ES.pagina.menuHasta(maximo);
  if (maximo === null) return ES.pagina.menuOMas(minimo);
  return maximo === minimo ? ES.pagina.menuElige(minimo) : ES.pagina.menuDeA(minimo, maximo);
}

function hora(minutos: number): string {
  return `${Math.floor(minutos / 60)}:${String(minutos % 60).padStart(2, '0')}`;
}

/** *de lunes a viernes*, *los sábados y domingos* — 1 Monday to 7 Sunday. */
function diasTexto(dias: readonly number[]): string {
  const orden = [...new Set(dias)].filter((d) => d >= 1 && d <= 7).sort((a, b) => a - b);
  const seguidos = orden.length >= 3 && orden[orden.length - 1] - orden[0] === orden.length - 1;
  if (seguidos) return ES.pagina.menuDeDiaADia(ES.cerca.elDia[orden[0] - 1], ES.cerca.elDia[orden[orden.length - 1] - 1]);
  return ES.cerca.los(orden.map((d) => ES.cerca.losDias[d - 1]));
}

/** When she serves it, or `null` for always: *De lunes a viernes, de 8:00 a 12:00*. */
export function cuandoSeSirve(p: PlatilloDelMenu): string | null {
  const partes: string[] = [];
  if (p.dias !== null && p.dias.length > 0) partes.push(diasTexto(p.dias));
  if (p.desde !== null && p.hasta !== null) partes.push(ES.pagina.menuHorario(hora(p.desde), hora(p.hasta)));
  const texto = partes.join(', ');
  return texto === '' ? null : texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** The groups a dish asks for, in its order; one the answer does not carry is passed over. */
export function gruposDe(menu: MenuDePlatillos, p: PlatilloDelMenu): readonly GrupoDelMenu[] {
  return p.grupos.flatMap((id) => menu.grupos.filter((g) => g.id === id && g.opciones.length > 0));
}

/** Whether a tap on its row has anything more to show. */
export function tieneMas(p: PlatilloDelMenu, grupos: readonly GrupoDelMenu[]): boolean {
  return p.foto !== null || p.tamanos.length > 0 || grupos.length > 0;
}

/** Letters alone, so *jamaica* finds *Jamáica* and *PINA* finds *Piña*. */
function llano(texto: string): string {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/**
 * Her menu cut to what she typed: every word of it somewhere in the dish's name, its words, its category, its sizes
 * or its options. Nothing typed is the whole menu.
 */
export function buscarEn(menu: MenuDePlatillos, busca: string): readonly SeccionDePlatillos[] {
  const secciones = seccionesDe(menu);
  const palabras = llano(busca).split(/\s+/).filter((w) => w !== '');
  if (palabras.length === 0) return secciones;
  const nombre = new Map(menu.categorias.map((c) => [c.id, c.nombre]));
  return secciones
    .map((s) => ({
      ...s,
      platillos: s.platillos.filter((p) => {
        const todo = llano(
          [
            p.nombre,
            p.descripcion ?? '',
            p.categoria === null ? '' : (nombre.get(p.categoria) ?? ''),
            ...p.tamanos.map((t) => t.nombre),
            ...gruposDe(menu, p).flatMap((g) => g.opciones.map((o) => o.nombre)),
          ].join(' '),
        );
        return palabras.every((w) => todo.includes(w));
      }),
    }))
    .filter((s) => s.platillos.length > 0);
}
