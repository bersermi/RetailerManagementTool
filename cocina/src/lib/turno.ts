// ============================================================================
// WHO IS AT THE KITCHEN'S OWN DEVICE, BOUND TO IT. Card wera-mx/pendientes#151; what has a right answer is
// `@/api/turno`. Kept beside the queue, and written before what she does in it.
// ⚠️ WHO IS INSIDE IS HELD IN MEMORY ALONE: the app closed is the device locked.
// ============================================================================

import { useSyncExternalStore } from 'react';

import { closeTurn, myPowers, openTurn, ponerTurno } from '@/api/calls';
import type { Envio } from '@/api/cola';
import type { Poderes } from '@/api/poderes';
import { SIN_TURNOS, escribirTurnos, leerTurnos, mudados, nuncaEntra, porCerrar, seBloquea, sinSobras, type Entrada, type Quien, type Turno, type Turnos } from '@/api/turno';
import { almacenDeCola } from '@/lib/almacenDeCola';
import { queued } from '@/lib/connectivityMonitor';
import { newId } from '@/lib/ids';
import { ponerDeQuienEs } from '@/lib/persona';

let estado: Turnos | null = null;
let dentro: string | null = null;
let toco = 0;
const lectores = new Set<() => void>();

const avisar = () => lectores.forEach((lector) => lector());

function actual(): Turnos {
  estado ??= leerTurnos(almacenDeCola(), new Date());
  return estado;
}

function escribir(siguiente: Turnos): void {
  if (siguiente === estado) return;
  estado = siguiente;
  escribirTurnos(almacenDeCola(), siguiente);
  avisar();
}

const cambiar = (id: string, con: Partial<Turno>): void => escribir({ ...actual(), turnos: actual().turnos.map((t) => (t.id === id ? { ...t, ...con } : t)) });

/** A computer reads it after the app has started, with the queue. */
export function releerTurnos(): void {
  estado = null;
  avisar();
}

/** Whoever is inside now, or `null`. */
export const turnoAhora = (): Turno | null => (dentro === null ? null : (actual().turnos.find((t) => t.id === dentro) ?? null));

/** Whether what waits here was done by somebody else than whoever is inside. ⚠️ With nobody inside, or not known whose, it is another's. */
export function esDeOtra(suTurno: string | null | undefined): boolean {
  const ahora = turnoAhora();
  if (suTurno === null || suTurno === undefined) return ahora !== null;
  return ahora === null || (suTurno !== ahora.id && actual().turnos.find((t) => t.id === suTurno)?.persona !== ahora.persona);
}

function suscribir(lector: () => void): () => void {
  lectores.add(lector);
  return () => {
    lectores.delete(lector);
  };
}
const nada = () => null;
const ninguno = () => SIN_TURNOS;

/** Whoever is inside this kitchen's device, for a screen. */
export function useTurno(cocina: string | null): Turno | null {
  const turno = useSyncExternalStore(suscribir, turnoAhora, nada);
  return turno !== null && turno.cocina === cocina ? turno : null;
}

/** Who may enter, as last read here. */
export function useGente(cocina: string | null): readonly Quien[] {
  const { gente } = useSyncExternalStore(suscribir, actual, ninguno);
  return gente !== null && gente.cocina === cocina ? gente.personas : NADIE;
}
const NADIE: readonly Quien[] = [];

export function guardarGente(gente: Turnos['gente']): void {
  if (JSON.stringify(gente) !== JSON.stringify(actual().gente)) escribir({ ...actual(), gente });
}

/** Somebody touched the device. */
export const tocado = (): void => {
  toco = Date.now();
};
export const yaPaso = (): boolean => dentro !== null && seBloquea(toco, Date.now());

function entrar(turno: Turno): void {
  salir();
  dentro = turno.id;
  tocado();
  // ⚠️ First: what is drawn anew reads what she had left, not the last one's.
  ponerDeQuienEs(turno.persona);
  escribir({ ...actual(), turnos: [...actual().turnos, turno] });
}

type Quienes = { readonly usuario: string; readonly cocina: string; readonly quien: Quien };
const nuevo = ({ usuario, cocina, quien }: Quienes): Omit<Turno, 'llego' | 'como'> => ({ id: newId(), usuario, cocina, persona: quien.id, nombre: quien.nombre, en: new Date().toISOString(), cerro: null });

/**
 * With her PIN, which the database checks. Throws what the link throws.
 * ⚠️ WHAT SHE MAY DO IS READ BEFORE SHE IS INSIDE (`guardar` keeps it): read after, the screen was drawn for the device's own posts, with
 * what the tables owe, until the answer came. Not read, she is not in, and the question offers what it offers with no signal.
 */
export async function entrarConPin(de: Quienes, pin: string, guardar: (turno: Turno, poderes: Poderes) => void): Promise<Entrada> {
  // ⚠️ Another id each time: a turn whose answer was lost would let the next PIN in, right or wrong.
  const turno: Turno = { ...nuevo(de), llego: true, como: 'pin' };
  const entrada = await openTurn(turno, pin);
  if (!entrada.si) return entrada;
  try {
    guardar(turno, await myPowers(de.cocina, turno.id));
  } catch (thrown) {
    void closeTurn(turno).catch(() => undefined);
    throw thrown;
  }
  entrar(turno);
  return entrada;
}

/** With no signal, by her name alone. */
export function entrarSinRevisar(de: Quienes): void {
  entrar({ ...nuevo(de), llego: false, como: 'sin_revisar' });
}

/** The device asks who it is again. */
export function salir(): void {
  if (dentro === null) return;
  const id = dentro;
  dentro = null;
  cambiar(id, { cerro: new Date().toISOString() });
  avisar();
  queued();
}

const abriendo = new Map<string, Promise<void>>();

/** The turn goes before what was done in it. Answers the one to sign with, or `null` when the database will never have it. */
async function queLlegue(id: string): Promise<string | null> {
  const turno = actual().turnos.find((t) => t.id === id);
  if (turno === undefined) return null;
  if (turno.llego) return id;
  let va = abriendo.get(id);
  if (va === undefined) {
    va = openTurn(turno, null)
      .then(() => cambiar(id, { llego: true }))
      .finally(() => abriendo.delete(id));
    abriendo.set(id, va);
  }
  try {
    await va;
    return id;
  } catch (thrown) {
    if (nuncaEntra(thrown)) return null;
    throw thrown;
  }
}
export const turnoDeEnvio = queLlegue;

// What is asked of the database outside the queue carries whoever is inside now.
ponerTurno(async () => {
  const turno = turnoAhora();
  return turno === null ? null : queLlegue(turno.id);
});

/** After a drain: the turns that ended are closed, and those nobody needs are forgotten. */
export async function cerrarLosQueAcabaron(envios: () => readonly Envio[], usuario: string): Promise<void> {
  for (const turno of porCerrar(actual(), envios(), usuario)) {
    try {
      await closeTurn(turno);
    } catch {
      // Closed later; after sixteen hours it gives nothing by itself.
      return;
    }
    escribir({ ...actual(), turnos: actual().turnos.filter((t) => t.id !== turno.id) });
  }
  escribir(sinSobras(actual(), envios(), usuario));
}

/** The device was opened again under another login: what it had unsent keeps its people. */
export function mudarTurnos(envios: readonly Envio[], usuario: string, cocina: string): ReadonlyMap<string, string> {
  const { estado: siguiente, por } = mudados(actual(), envios, usuario, cocina, newId);
  escribir(siguiente);
  return por;
}

let bloqueado = false;
export function ponerBloqueado(si: boolean): void {
  if (bloqueado === si) return;
  bloqueado = si;
  avisar();
}
/** Whether the device is asking who it is: a sheet is put away meanwhile (`@/ui/Encima`). */
export const useBloqueado = (): boolean => useSyncExternalStore(suscribir, () => bloqueado, () => false);
