// ============================================================================
// THE MENU OF A WIDE WINDOW, AS DATA — the tab bar's four rooms and Inicio's rows, in the
// order and with the words the phone already has. Pure: `test/menu.test.ts` reads it.
//
// ⚠️ HOW IT GROWS (the owner's ruling of 2026-12-25): something new enters at the BOTTOM,
// and what was there keeps its place and its name. So it is one list in one order, and a
// room her role does not open is left out without moving the ones above it.
// ============================================================================

import type { Href } from 'expo-router';

import type { Role } from '@/api/members';
import { INICIO_DOORS, cerradaAlEmpleado } from '@/navigation/inicio';
import { TABS, type GlyphName } from '@/navigation/tabs';

export interface FilaDeMenu {
  readonly key: string;
  readonly label: string;
  readonly icon: GlyphName;
  readonly route: Href & string;
}

/** The rows below the four tabs, in the menu's order. A new one goes last. */
export const MAS_DEL_MENU = ['productos', 'proveedores', 'numeros', 'documentos'] as const;

function deInicio(key: string): FilaDeMenu {
  const door = INICIO_DOORS.find((one) => one.key === key);
  if (door === undefined || door.route === null) throw new Error(`menu: no door ${key}`);
  return { key, label: door.label, icon: door.icon, route: door.route as Href & string };
}

/** The menu for a role. ⚠️ `null` is a role not read yet: the whole menu, as Inicio does not wait either. */
export function menuDe(role: Role | null): readonly FilaDeMenu[] {
  const pestanas = TABS.map((tab): FilaDeMenu => ({
    key: tab.route,
    label: tab.label,
    icon: tab.icon,
    route: (tab.route === 'index' ? '/' : `/${tab.route}`) as Href & string,
  }));
  return [...pestanas, ...MAS_DEL_MENU.map(deInicio)].filter((fila) => !cerradaAlEmpleado(role, fila.route));
}

/** *Ajustes* stands apart, at the menu's foot, where no new row can push it. */
export const AL_PIE: FilaDeMenu = deInicio('ajustes');

/** Is this door of Inicio a row of the menu too? */
export function enElMenu(key: string): boolean {
  return key === AL_PIE.key || (MAS_DEL_MENU as readonly string[]).includes(key);
}

/** What each row's inner screens are, so the menu still says where she is. */
const DENTRO: Readonly<Record<string, readonly string[]>> = {
  '/productos': ['/producto', '/ficha', '/precios', '/costos', '/catalogo'],
  '/proveedores': ['/proveedor'],
  '/numeros': ['/semana'],
};

/** Is she in this row's room? */
export function estaEn(fila: FilaDeMenu, pathname: string): boolean {
  if (pathname === fila.route) return true;
  if (fila.route === '/') return false;
  return [fila.route, ...(DENTRO[fila.route] ?? [])].some((room) => pathname === room || pathname.startsWith(`${room}/`));
}

/** The screens with no menu beside them: they are walked from start to end. */
export function sinMenu(pathname: string): boolean {
  return pathname === '/recorrido' || pathname.startsWith('/auth/');
}

/** A tab's address: the menu goes back to it, and opens anything else over the tabs. */
export function esPestana(pathname: string): boolean {
  return TABS.some((tab) => pathname === (tab.route === 'index' ? '/' : `/${tab.route}`));
}
