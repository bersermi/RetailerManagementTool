// ============================================================================
// HER MENU — A CONTRACT WITH POSTGRES. Card 75 of the board, on `0109`'s `kitchen_menu` and
// `set_kitchen_menu`: one text, as she sends it on WhatsApp, kept as written. What each line is —
// a section, a dish, a price — is `@/vecinos/menu`'s, Itacate's own reading of it.
//
// ⚠️ EVERY MEMBER READS IT; THE OWNER OR A MANAGER WRITES IT — whoever may change her page. An
// empty text removes it. ⚠️ SAVING THE SAME WORDS AGAIN MOVES ITS DATE: that is how she says it
// still holds. ⚠️ OFFERED WHILE WERA'S SWITCH `menu` IS ON (`seOfrece`): off, a save is refused
// (`TD024`) and no neighbour is shown one.
// The names are read OUT OF THIS FILE by `docs/checks/75-menu-contract.sh`; `test/menu.test.ts`
// holds the limit to `0109`'s TEXT.
// ============================================================================

import type { LoQueUsa } from '@/api/servicios';

/** `0109`'s read — any member. */
export const KITCHEN_MENU = 'kitchen_menu';
/** `0109`'s write — the owner or a manager. */
export const SET_KITCHEN_MENU = 'set_kitchen_menu';

/** How many letters the database takes, trimmed. */
export const TEXTO_MAXIMO = 4000;

export interface MenuArgs {
  readonly p_workspace_id: string;
}

export interface SetMenuArgs {
  readonly p_workspace_id: string;
  readonly p_body: string;
}

export function menuArgs(kitchenId: string): MenuArgs {
  return { p_workspace_id: kitchenId };
}

export function setMenuArgs(kitchenId: string, texto: string): SetMenuArgs {
  return { p_workspace_id: kitchenId, p_body: texto.trim() };
}

/** What both answer, by the database's names — ⚠️ the contract check reads each key. */
export interface MenuRow {
  readonly body: string | null;
  /** The day she saved it, in her kitchen's zone: `2026-01-12`. */
  readonly updated_on: string | null;
}

/** Her menu as this app holds it. */
export interface Menu {
  readonly texto: string;
  readonly dia: string;
}

/** The answer read: her menu, `null` for none, `undefined` for one this build cannot read. */
export function menuFrom(data: unknown): Menu | null | undefined {
  if (typeof data !== 'object' || data === null) return undefined;
  const { body, updated_on: dia } = data as Partial<MenuRow>;
  if (body === null && dia === null) return null;
  if (typeof body !== 'string' || typeof dia !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(dia)) return undefined;
  return { texto: body, dia };
}

/** Letters as the database counts them — an emoji is one, not two. */
export function letrasDe(texto: string): number {
  return [...texto.trim()].length;
}

/** Whether the database would take it. */
export function cabe(texto: string): boolean {
  return letrasDe(texto) <= TEXTO_MAXIMO;
}

/** Whether Wera offers menus now. Unread, no. */
export function seOfrece(loQueUsa: LoQueUsa | undefined): boolean {
  return loQueUsa !== undefined && loQueUsa.ofrecidos.includes('menu');
}

/** The prefix her menu is cached under. */
export const MENU_KEY = ['cocina', 'menu'] as const;

/** Cached under the login and the kitchen, Cocina's rule. */
export function menuKey(userId: string | null, kitchenId: string | null): readonly unknown[] {
  return [...MENU_KEY, userId ?? '', kitchenId ?? ''];
}
