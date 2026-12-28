// ============================================================================
// WHO IS AT THE KITCHEN'S OWN DEVICE, AS A CONTRACT WITH POSTGRES. Card wera-mx/pendientes#151, on `0120`
// (`open_turn`, `close_turn`) and `0121` (what a turn may do). One device, one login, several people: each
// enters with her PIN, and what she does from then on carries her turn. The database signs with it.
//
// ⚠️ THE TURN'S ID IS MADE HERE, so what is done with no signal is signed too: it is sent first, with its
// id, and what the database had already signed in it is completed then (`0120`'s `sign_completed`).
//
// ⚠️ A PIN IS CHECKED BY THE DATABASE AND NOWHERE ELSE. With no signal she enters by her name alone
// (`sin_revisar`): the ordinary of her post, never what a manager may. Nothing here keeps a PIN.
//
// ⚠️ A TURN IS CLOSED ONCE NOTHING OF IT IS LEFT TO SEND: closed, it no longer gives what her PIN gave,
// and a refund still on its way would be refused. Pure: `@/lib/turno` keeps it and sends it.
// ============================================================================

import { fallaDe } from '@/api/apartados';
import type { Envio } from '@/api/cola';
import type { Equipo } from '@/api/personas';
import { readKey, writeKey, type DeviceStore } from '@/lib/store';

export const OPEN_TURN = 'open_turn';
export const CLOSE_TURN = 'close_turn';

export const TURNOS_KEY = 'cocina.turnos';

/** How long with nobody touching it until it asks who it is. */
export const SE_BLOQUEA_MS = 120_000;

export interface Turno {
  readonly id: string;
  /** The device's login it was opened under, and the kitchen. */
  readonly usuario: string;
  readonly cocina: string;
  readonly persona: string;
  readonly nombre: string;
  readonly en: string;
  /** Whether the database has it. */
  readonly llego: boolean;
  /** `aparato`: she had entered with her PIN before this device was opened again. */
  readonly como: 'pin' | 'aparato' | 'sin_revisar';
  readonly cerro: string | null;
}

/** Who may be chosen, kept on the device so it can ask with no signal. */
export interface Quien {
  readonly id: string;
  readonly nombre: string;
}

export interface Turnos {
  readonly turnos: readonly Turno[];
  readonly gente: { readonly cocina: string; readonly personas: readonly Quien[] } | null;
}
export const SIN_TURNOS: Turnos = { turnos: [], gente: null };

/** ⚠️ Nobody with a PIN, or the team off: nobody is asked, and the device works under its own name. */
export function quienesEntran(equipo: Equipo): readonly Quien[] {
  if (!equipo.seOfrece) return [];
  return equipo.personas.filter((p) => p.conPin).map(({ id, nombre }) => ({ id, nombre })).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

export function seBloquea(toco: number, ahora: number): boolean {
  // A clock set back would keep it open for ever.
  return ahora < toco || SE_BLOQUEA_MS <= ahora - toco;
}

// ---- what is sent ----

export interface OpenTurnArgs {
  readonly p_workspace_id: string;
  readonly p_turn: Readonly<Record<string, string>>;
}
export function abrirTurnoArgs(t: Turno, pin: string | null): OpenTurnArgs {
  return { p_workspace_id: t.cocina, p_turn: { id: t.id, person_id: t.persona, at: t.en, ...(pin === null ? { checked: t.como === 'aparato' ? 'aparato' : 'sin_revisar' } : { pin }) } };
}

export interface CloseTurnArgs {
  readonly p_workspace_id: string;
  readonly p_turn_id: string;
  readonly p_at: string;
}
export function cerrarTurnoArgs(t: Turno, ahora: Date): CloseTurnArgs {
  return { p_workspace_id: t.cocina, p_turn_id: t.id, p_at: t.cerro ?? ahora.toISOString() };
}

// ---- what is answered ----

export type Entrada = { readonly si: true } | { readonly si: false; readonly porQue: 'pin' | 'cerrado' | 'sin_pin' | 'otra_sucursal'; readonly quedan: number | null };

export function entradaFrom(data: unknown): Entrada | undefined {
  if (typeof data !== 'object' || data === null) return undefined;
  const r = data as { entered?: unknown; why?: unknown; tries_left?: unknown };
  if (r.entered === true) return { si: true };
  if (r.entered !== false) return undefined;
  return { si: false, porQue: r.why === 'cerrado' || r.why === 'sin_pin' || r.why === 'otra_sucursal' ? r.why : 'pin', quedan: typeof r.tries_left === 'number' ? r.tries_left : null };
}

/** The database read the turn and will never take it: what was done in it is signed by the device. ⚠️ Never a dead link, nor a device just closed. */
export function nuncaEntra(error: unknown): boolean {
  const falla = fallaDe(error);
  if (falla === 'sinSenal' || falla === 'sesion') return false;
  const code = typeof error === 'object' && error !== null ? (error as { code?: unknown }).code : undefined;
  return code === '22023' || code === '22P02';
}

/** Nobody answered about her PIN: no signal, too slow, or the server itself down. She may go in by her name; a kitchen does not stop for it. */
export function nadieContesto(error: unknown): boolean {
  if (fallaDe(error) === 'sesion') return false;
  const code = typeof error === 'object' && error !== null ? (error as { code?: unknown }).code : undefined;
  // supabase-js puts an empty code on a dead link.
  return typeof code !== 'string' || code === '' || /^(PGRST00|08|53|57)/.test(code);
}

// ---- kept on the device ----

const texto = (v: unknown): v is string => typeof v === 'string' && v !== '';
const momento = (v: unknown): v is string => texto(v) && !Number.isNaN(new Date(v).getTime());

function turnoOf(v: unknown): Turno | null {
  if (typeof v !== 'object' || v === null) return null;
  const t = v as Record<string, unknown>;
  if (!texto(t.id) || !texto(t.usuario) || !texto(t.cocina) || !texto(t.persona) || !texto(t.nombre) || !momento(t.en)) return null;
  const como = t.como === 'pin' || t.como === 'aparato' ? t.como : 'sin_revisar';
  return { id: t.id, usuario: t.usuario, cocina: t.cocina, persona: t.persona, nombre: t.nombre, en: t.en, llego: t.llego === true, como, cerro: momento(t.cerro) ? t.cerro : null };
}

/** ⚠️ Read when the app opens, so none is open: whoever was there enters again. */
export function leerTurnos(store: DeviceStore | undefined, ahora: Date): Turnos {
  const raw = readKey(store, TURNOS_KEY);
  if (raw === null) return SIN_TURNOS;
  try {
    const leido = JSON.parse(raw) as { turnos?: unknown; gente?: { cocina?: unknown; personas?: unknown } | null };
    const turnos = (Array.isArray(leido.turnos) ? leido.turnos : []).map(turnoOf).filter((t): t is Turno => t !== null);
    const g = leido.gente;
    const personas = (Array.isArray(g?.personas) ? (g.personas as unknown[]) : []).filter((p): p is Quien => texto((p as Quien | null)?.id) && texto((p as Quien | null)?.nombre));
    return { turnos: turnos.map((t) => ({ ...t, cerro: t.cerro ?? ahora.toISOString() })), gente: texto(g?.cocina) ? { cocina: g.cocina, personas } : null };
  } catch {
    return SIN_TURNOS;
  }
}

export function escribirTurnos(store: DeviceStore | undefined, estado: Turnos): void {
  writeKey(store, TURNOS_KEY, JSON.stringify(estado));
}

/** ⚠️ What waits for a person counts too: a refund waiting for its PIN goes under the turn it was asked in. */
export const tieneAlgo = (t: Turno, envios: readonly Envio[]): boolean => envios.some((e) => e.turno === t.id);

/** Closed, with nothing left to send, and known to the database under this login: it is told. */
export const porCerrar = (estado: Turnos, envios: readonly Envio[], usuario: string): readonly Turno[] =>
  estado.turnos.filter((t) => t.cerro !== null && t.llego && t.usuario === usuario && !tieneAlgo(t, envios));

/** Closed with nothing done in it, or of an earlier opening of this device: nobody will ask for it. */
export function sinSobras(estado: Turnos, envios: readonly Envio[], usuario: string): Turnos {
  const turnos = estado.turnos.filter((t) => t.cerro === null || tieneAlgo(t, envios) || (t.llego && t.usuario === usuario));
  return turnos.length === estado.turnos.length ? estado : { ...estado, turnos };
}

/**
 * The device opened again is another login (`0139`), and a turn signs under its own alone: each turn with
 * something unsent is another one, the same person's. Answers which took whose place.
 */
export function mudados(estado: Turnos, envios: readonly Envio[], usuario: string, cocina: string, nuevoId: () => string): { readonly estado: Turnos; readonly por: ReadonlyMap<string, string> } {
  const por = new Map<string, string>();
  const turnos = estado.turnos.map((t) => {
    if (t.usuario === usuario || t.cocina !== cocina || !tieneAlgo(t, envios)) return t;
    const id = nuevoId();
    por.set(t.id, id);
    return { ...t, id, usuario, llego: false, como: t.como === 'pin' ? ('aparato' as const) : t.como, cerro: t.cerro ?? t.en };
  });
  return { estado: por.size === 0 ? estado : { ...estado, turnos }, por };
}
