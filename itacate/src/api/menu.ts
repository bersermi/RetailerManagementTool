// ============================================================================
// ONE KITCHEN'S MENU — A CONTRACT WITH POSTGRES. Card 75 of the board, on `0109`'s `menu_of`: the
// text its owner wrote and the day she last saved it, read when that kitchen's page opens and
// never in the door, which answers every kitchen at once.
//
// ⚠️ NO MENU AND NO ANSWER ARE NOT THE SAME: `null` in the text is a kitchen with none (or Wera's
// switch off, which reads alike); an answer it cannot read throws, and her page draws no menu
// either way — it is never what a neighbour came for. What each line is, is `@/lib/menu`'s.
// The names are read OUT OF THIS FILE by `docs/checks/75-menu-contract.sh`.
// ============================================================================

/** `0109`'s read, one kitchen's — anyone signed in. */
export const MENU_OF = 'menu_of';

export interface MenuOfArgs {
  readonly p_workspace_id: string;
}

export function menuOfArgs(kitchenId: string): MenuOfArgs {
  return { p_workspace_id: kitchenId };
}

/** The answer, by the database's names — ⚠️ the contract check reads each key. */
export interface MenuRow {
  readonly body: string | null;
  /** The day she saved it, in her kitchen's zone: `2026-01-12`. */
  readonly updated_on: string | null;
}

/** A menu as this app holds it. */
export interface Menu {
  readonly texto: string;
  readonly dia: string;
}

/** The answer read: a menu, `null` for none, `undefined` for one this build cannot read. */
export function menuFrom(data: unknown): Menu | null | undefined {
  if (typeof data !== 'object' || data === null) return undefined;
  const { body, updated_on: dia } = data as Partial<MenuRow>;
  if (body === null && dia === null) return null;
  if (typeof body !== 'string' || typeof dia !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(dia)) return undefined;
  return { texto: body, dia };
}

/** The prefix menus are cached under. */
export const MENU_KEY = ['itacate', 'menu'] as const;

/** Cached under the login and the kitchen, Itacate's rule. */
export function menuKey(userId: string | null, kitchenId: string | null): readonly unknown[] {
  return [...MENU_KEY, userId ?? '', kitchenId ?? ''];
}
