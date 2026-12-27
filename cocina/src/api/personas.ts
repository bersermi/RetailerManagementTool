// ============================================================================
// THE PEOPLE OF HER KITCHEN, AS A CONTRACT WITH POSTGRES. Card 150 of the board, on `0120` (the
// people and their PIN) and `0121` (what each post may do). ⚠️ OFF FOR EVERYONE while Wera's switch
// `equipo` is off: `my_team` then says `offered: false` and nothing of this is drawn.
//
// ⚠️ NOT `@/api/equipo`, which is who has an ACCOUNT there (`workspace_member`). A person here may
// have none: a name, her posts and a PIN, for the device of the kitchen. Who has an account is one
// of these people too, and her name and level are her account's.
//
// ⚠️ A PIN IS WRITTEN AND NEVER READ: no answer carries one, so a forgotten one is replaced.
// Everything with a right answer is in here, and nothing that talks (`@/api/calls` does).
// ============================================================================

import { apiErrorKey, apiErrorMessage } from '@/api/errors';
import { rolFrom, type Rol } from '@/api/equipo';
import { ES } from '@/strings';

export const MY_TEAM = 'my_team';
export const SAVE_PERSON = 'save_person';
export const REMOVE_PERSON = 'remove_person';
export const SET_PERSON_PIN = 'set_person_pin';
export const MY_POWERS = 'my_powers';
export const SET_MANAGER_RULES = 'set_manager_rules';

/** The posts, in the order they are offered. */
export const PUESTOS = ['caja', 'mesas', 'cocina', 'reparto', 'compras', 'ofertas'] as const;
export type Puesto = (typeof PUESTOS)[number];

/** What the owner lets her manager do. */
export const REGLAS = ['promociones', 'numeros', 'equipo'] as const;
export type Regla = (typeof REGLAS)[number];
export type Reglas = Readonly<Record<Regla, boolean>>;

export interface Miembro {
  readonly id: string;
  readonly nombre: string;
  readonly nivel: Rol;
  readonly puestos: readonly Puesto[];
  /** She signs in with her own account: her name and level are not written here. */
  readonly conCuenta: boolean;
  /** Whose membership is ended to remove her: told to the owner alone. */
  readonly cuentaId: string | null;
  readonly yo: boolean;
  readonly conPin: boolean;
  /** Too many wrong ones: for a while, or until it is changed. */
  readonly cerrado: 'un_rato' | 'hasta_cambiarlo' | null;
}

export interface Equipo {
  readonly seOfrece: boolean;
  readonly personas: readonly Miembro[];
}

export const PERSONAS_KEY = ['cocina', 'personas'] as const;
export function personasKey(userId: string | null, kitchenId: string | null): readonly unknown[] {
  return [...PERSONAS_KEY, userId ?? '', kitchenId ?? ''];
}
export const REGLAS_KEY = ['cocina', 'reglas'] as const;
export function reglasKey(userId: string | null, kitchenId: string | null): readonly unknown[] {
  return [...REGLAS_KEY, userId ?? '', kitchenId ?? ''];
}

function objeto(data: unknown): Record<string, unknown> | null {
  return typeof data === 'object' && data !== null && !Array.isArray(data) ? (data as Record<string, unknown>) : null;
}

/** One person, or `null` for what this build cannot read. A post it does not know is left out. */
export function miembroFrom(data: unknown): Miembro | null {
  const m = objeto(data);
  if (m === null || typeof m.id !== 'string' || !Array.isArray(m.posts)) return null;
  const nivel = rolFrom(m.level) ?? 'staff';
  const nombre = typeof m.name === 'string' ? m.name.trim() : '';
  return {
    id: m.id,
    nombre: nombre === '' ? ES.equipo.roles[nivel] : nombre,
    nivel,
    puestos: PUESTOS.filter((p) => (m.posts as unknown[]).includes(p)),
    conCuenta: m.has_account === true,
    cuentaId: typeof m.user_id === 'string' ? m.user_id : null,
    yo: m.me === true,
    conPin: m.has_pin === true,
    cerrado: m.pin_closed === 'un_rato' || m.pin_closed === 'hasta_cambiarlo' ? m.pin_closed : null,
  };
}

/** `my_team`'s answer, or `undefined`: an answer not understood is not an empty team. */
export function teamFrom(data: unknown): Equipo | undefined {
  const e = objeto(data);
  if (e === null || typeof e.offered !== 'boolean' || !Array.isArray(e.people)) return undefined;
  const personas = e.people.map(miembroFrom);
  if (personas.some((p) => p === null)) return undefined;
  return { seOfrece: e.offered, personas: enOrden(personas as Miembro[]) };
}

const NIVELES: readonly Rol[] = ['owner', 'manager', 'staff'];

/** Herself first, then who runs the kitchen, then by name. */
function enOrden(personas: readonly Miembro[]): Miembro[] {
  return [...personas].sort((a, b) => {
    if (a.yo !== b.yo) return a.yo ? -1 : 1;
    const nivel = NIVELES.indexOf(a.nivel) - NIVELES.indexOf(b.nivel);
    return nivel !== 0 ? nivel : a.nombre.localeCompare(b.nombre, 'es');
  });
}

/** What the owner lets her manager do, out of `my_powers`. */
export function reglasFrom(data: unknown): Reglas | undefined {
  const e = objeto(data);
  if (e === null || !Array.isArray(e.manager)) return undefined;
  const si = e.manager as unknown[];
  return { promociones: si.includes('promociones'), numeros: si.includes('numeros'), equipo: si.includes('equipo') };
}

// ----------------------------------------------------------------------------
// How a person is said
// ----------------------------------------------------------------------------

/** The line under her name: what she is, and what she does. */
export function queHace(m: Miembro): string {
  const t = ES.personas;
  if (m.nivel !== 'staff') return m.yo ? ES.equipo.tu(ES.equipo.roles[m.nivel]) : ES.equipo.roles[m.nivel];
  if (m.puestos.length > 0) return m.puestos.map((p) => t.puestos[p].nombre).join(' · ');
  return t.sinPuesto;
}

/** What is wrong with her PIN, or `null`: she needs one only to enter on the kitchen's device. */
export function avisoDePin(m: Miembro): string | null {
  if (m.cerrado !== null) return ES.personas.pinCerrado[m.cerrado];
  // Who has her own account may never touch the shared device.
  return m.conPin || m.conCuenta ? null : ES.personas.sinPin;
}

// ----------------------------------------------------------------------------
// Who changes whom (`0120`'s `person_mine`, `0121`'s rule): the database decides, this draws no door
// that would be refused.
// ----------------------------------------------------------------------------

/** Whether she runs the team here: the owner, or her manager if the owner lets her. */
export function llevaElEquipo(rol: Rol | null | undefined, reglas: Reglas | undefined): boolean {
  return rol === 'owner' || (rol === 'manager' && reglas?.equipo === true);
}

/** Whether her row opens: a manager changes who is of the team, and herself. */
export function seCambia(m: Miembro, rol: Rol | null | undefined): boolean {
  return m.yo || (rol === 'owner' ? m.nivel !== 'owner' : m.nivel === 'staff');
}

export function seQuita(m: Miembro, rol: Rol | null | undefined): boolean {
  if (m.yo || m.nivel === 'owner') return false;
  return m.conCuenta ? rol === 'owner' && m.cuentaId !== null : seCambia(m, rol);
}

/** Whether anybody else works there, with an account or without. Not read, nobody yet: what waits for a second person fades in. */
export function trabajanVarios(equipo: Equipo | undefined): boolean {
  return equipo !== undefined && 1 < equipo.personas.length;
}

/** ⚠️ Someone cooking alone sees *Mi cocina* as it was: the team's row waits for a second person. */
export function hayEquipo(equipo: Equipo | undefined): boolean {
  return equipo?.seOfrece === true && trabajanVarios(equipo);
}

// ----------------------------------------------------------------------------
// Writing one
// ----------------------------------------------------------------------------

export interface BorradorDePersona {
  readonly id: string;
  readonly nombre: string;
  readonly encargada: boolean;
  readonly puestos: readonly Puesto[];
  /** What she types; empty leaves the one she has. */
  readonly pin: string;
}

export function borradorDePersona(m: Miembro | null, id: string): BorradorDePersona {
  return m === null
    ? { id, nombre: '', encargada: false, puestos: [], pin: '' }
    : { id: m.id, nombre: m.nombre, encargada: m.nivel === 'manager', puestos: m.puestos, pin: '' };
}

export function conPuesto(b: BorradorDePersona, puesto: Puesto, puesta: boolean): BorradorDePersona {
  return { ...b, puestos: PUESTOS.filter((p) => (p === puesto ? puesta : b.puestos.includes(p))) };
}

export function cambioPersona(a: BorradorDePersona, b: BorradorDePersona): boolean {
  return limpio(a.nombre) !== limpio(b.nombre) || a.encargada !== b.encargada || b.pin !== '' || a.puestos.join() !== b.puestos.join();
}

function limpio(nombre: string): string {
  return nombre.trim().replace(/\s+/g, ' ');
}

const mismo = (nombre: string) => limpio(nombre).toLocaleLowerCase('es');

export const NOMBRE_HASTA = 60;

/** What is missing before it can be saved, said; `null` when nothing is. */
export function revisarPersona(b: BorradorDePersona, m: Miembro | null, equipo: Equipo): string | null {
  const t = ES.personas;
  if (m === null || !m.conCuenta) {
    if (limpio(b.nombre) === '') return t.faltaNombre;
    // On the kitchen's device each one taps her name.
    if (equipo.personas.some((p) => p.id !== b.id && mismo(p.nombre) === mismo(b.nombre))) return t.repetido(limpio(b.nombre));
  }
  if (b.pin === '') return m === null ? t.faltaPin : null;
  return /^[0-9]{4,6}$/.test(b.pin) ? null : t.pinMal;
}

/** Only the digits of what was typed or pasted, six at most. */
export function soloDigitos(escrito: string): string {
  return escrito.replace(/[^0-9]/g, '').slice(0, 6);
}

/** Four digits nobody guesses first: not one repeated, nor four in a row. `azar` gives 0 to 1. */
export function pinSugerido(azar: () => number): string {
  for (let i = 0; i < 50; i += 1) {
    const pin = Array.from({ length: 4 }, () => Math.min(9, Math.floor(azar() * 10))).join('');
    if (!facil(pin)) return pin;
  }
  return '2749';
}

export function facil(pin: string): boolean {
  const saltos = [...pin].slice(1).map((d, i) => Number(d) - Number(pin[i]));
  return saltos.every((s) => s === 0) || saltos.every((s) => s === 1) || saltos.every((s) => s === -1);
}

/** What `save_person` is sent: of who has an account, only her posts. `null`: nothing of it changed. */
export function personaPayload(b: BorradorDePersona, m: Miembro | null): Record<string, unknown> | null {
  if (m !== null && !cambioPersona(borradorDePersona(m, m.id), { ...b, pin: '' })) return null;
  if (m !== null && m.conCuenta) return m.nivel === 'staff' ? { id: b.id, posts: b.puestos } : null;
  // A manager does any post's work, so hers are not kept from before.
  return { id: b.id, name: limpio(b.nombre), level: b.encargada ? 'manager' : 'staff', posts: b.encargada ? [] : b.puestos };
}

/** The list with her answered, drawn before it is read again. */
export function conMiembro(equipo: Equipo | undefined, m: Miembro): Equipo | undefined {
  return equipo === undefined ? undefined : { ...equipo, personas: enOrden([...equipo.personas.filter((p) => p.id !== m.id), m]) };
}

export function sinMiembro(equipo: Equipo | undefined, id: string): Equipo | undefined {
  return equipo === undefined ? undefined : { ...equipo, personas: equipo.personas.filter((p) => p.id !== id) };
}

/** A refusal, said. ⚠️ `42501` here is *not hers to change*, not a session that ended. */
export function personaErrorMessage(thrown: unknown): string {
  const { code, message } = (typeof thrown === 'object' && thrown !== null ? thrown : {}) as { code?: unknown; message?: unknown };
  if (code === 'TD024') return ES.personas.apagado;
  if (code === '42501' && typeof message === 'string' && !/permission denied|authenticated caller/.test(message)) return ES.personas.noPuedes;
  return apiErrorKey(thrown) === 'revisar' ? ES.personas.revisa : apiErrorMessage(thrown);
}
