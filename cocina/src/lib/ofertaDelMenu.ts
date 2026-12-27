import type { LineDraft, Listing } from '@/api/listing';
import type { DelMenu, PlatilloDeOferta } from '@/api/ofertaDelMenu';
import type { Platillo, Platillos } from '@/api/platillos';
import { plano } from '@/lib/cambiosDeMenu';

// ============================================================================
// WHICH DISH OF HER MENU AN OFFER IS, PURE. Card 208 of the board. `test/ofertaDelMenu.test.ts` pins it.
//
// ⚠️ SHE IS NOT ASKED WHEN IT IS PLAIN: one that is called as a dish of her menu is that dish, and the form says so. What she says
// herself, that it is another or that it is none, is never guessed over.
// ⚠️ NOTHING OF IT STOPS A PUBLICATION, nor opens the form of *Repetir*, but while which they were is on its way.
// ============================================================================

/** The dish a line is, or `null`: a surprise, none she said, or none with that name. More than one with that name is none. */
export function delMenuDe(line: LineDraft, menu: Platillos): DelMenu | null {
  if (line.surprise || line.delMenu === null) return null;
  if (line.delMenu !== undefined) return menu.platillos.some((p) => p.id === line.delMenu?.platillo) ? line.delMenu : null;
  const nombre = plano(line.name);
  const suyos = nombre === '' ? [] : menu.platillos.filter((p) => plano(p.nombre) === nombre);
  return suyos.length === 1 ? { platillo: suyos[0]!.id, tamano: null } : null;
}

/** Her lines with it said, as they are sent. `menu` null: she keeps no supplies, and nothing is said. */
export const conSuPlatillo = (lines: readonly LineDraft[], menu: Platillos | null): readonly LineDraft[] =>
  lines.map((line) => ({ ...line, delMenu: menu === null ? undefined : (delMenuDe(line, menu) ?? (line.delMenu === null ? null : undefined)) }));

/** *Repetir*: each is the dish it was. One nobody said is found by its name, as a new one. */
export function conPlatilloRepetido(lines: readonly LineDraft[], listing: Listing, dichos: readonly PlatilloDeOferta[] | undefined): LineDraft[] {
  return lines.map((line, i) => {
    const antes = dichos?.find((d) => d.ofertaId === listing.id && d.linea === i + 1);
    return antes === undefined ? line : { ...line, delMenu: antes.dicho };
  });
}

/** As many as fit without scrolling. */
export const A_ELEGIR = 8;

/** Those she may mean: what she typed in any part of its name, each word on its own; with nothing typed, those that share a word with the offer's name first. */
export function paraElegir(menu: Platillos, escrito: string, nombre: string): readonly Platillo[] {
  const palabras = (x: string): readonly string[] => plano(x).split(' ').filter((p) => p !== '');
  const buscadas = palabras(escrito);
  const suyos = menu.platillos.filter((p) => p.activo && buscadas.every((b) => plano(p.nombre).includes(b)));
  if (buscadas.length > 0) return suyos.slice(0, A_ELEGIR);
  const del = palabras(nombre).filter((p) => p.length > 3);
  const comparte = (p: Platillo): boolean => palabras(p.nombre).some((x) => del.includes(x));
  return [...suyos.filter(comparte), ...suyos.filter((p) => !comparte(p))].slice(0, A_ELEGIR);
}
