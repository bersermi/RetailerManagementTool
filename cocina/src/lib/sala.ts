// ============================================================================
// THE TABLES OF THE DAY: which are free, who is at the others, since when and what they owe. Card 197
// of the board. Pure: `test/sala.test.ts` reads it, and `@/ui/SalaDelDia` draws it.
//
// ⚠️ EVERY TAP IS DRAWN BEFORE IT IS SENT (`salaCon`), with the rules of `0128`: with no signal the room
// is as she left it, and what the database will answer is what she already sees.
// ⚠️ TWO THAT SAT DOWN AT ONE TABLE ARE NEVER LOST: seated from two phones, they are joined, marked
// (`juntadaSola`), and she separates them.
// ⚠️ ONE GROUP is whoever sat first and those joined to them: one level, as the database keeps it.
// ============================================================================

import { mesaDicha, type Mesa, type Plano, type Zona } from '@/lib/plano';
import { ES } from '@/strings';

/** People at one table or more. Money in centavos, of their own orders. */
export interface Sentada {
  readonly id: string;
  readonly lugarId: string;
  readonly mesas: readonly string[];
  readonly personas: number | null;
  readonly desde: Date;
  /** Joined to these others. */
  readonly con: string | null;
  /** Nobody joined them: two phones sat people at one table. */
  readonly juntadaSola: boolean;
  readonly pedidos: number;
  readonly total: number;
  readonly debe: number;
  readonly porDevolver: number;
  readonly pidioEn: Date | null;
  /** Orders not delivered yet. */
  readonly esperan: number;
}

/** One tap. `sentada` is whose; `id` is the tap's own, so the same one sent twice is one. */
export type PasoDeMesa =
  | { readonly que: 'abrir'; readonly sentada: string; readonly lugarId: string; readonly mesas: readonly string[]; readonly personas: number | null }
  | { readonly que: 'mover'; readonly id: string; readonly sentada: string; readonly mesas: readonly string[] }
  | { readonly que: 'juntar'; readonly id: string; readonly sentada: string; readonly con: string }
  /** `mesas`: where they go, when their own table is taken by the others. */
  | { readonly que: 'separar'; readonly id: string; readonly sentada: string; readonly mesas: readonly string[] | null }
  | { readonly que: 'personas'; readonly id: string; readonly sentada: string; readonly personas: number | null }
  | { readonly que: 'liberar' | 'reabrir'; readonly id: string; readonly sentada: string };

/** The most people a sitting says (`0128`). */
export const PERSONAS_HASTA = 999;
/** Said with one tap; more are counted. */
export const DE_UN_TOQUE = 8;

const comparten = (a: readonly string[], b: readonly string[]) => a.some((m) => b.includes(m));
const raizDe = (todas: readonly Sentada[], s: Sentada): Sentada => (s.con === null ? s : (todas.find((o) => o.id === s.con) ?? s));

/** Who is at one of those tables and is not of `menos`' group: the first who sat down. */
function quienEsta(todas: readonly Sentada[], lugarId: string, mesas: readonly string[], menos?: Sentada): Sentada | undefined {
  const mia = menos === undefined ? null : raizDe(todas, menos).id;
  return todas
    .filter((s) => s.lugarId === lugarId && comparten(s.mesas, mesas))
    .map((s) => raizDe(todas, s))
    .filter((r) => r.id !== mia)
    .sort((a, b) => a.desde.getTime() - b.desde.getTime() || (a.id < b.id ? -1 : 1))[0];
}

/** The room with one tap more. ⚠️ What the database would not keep changes nothing here either. */
export function conPaso(todas: readonly Sentada[], paso: PasoDeMesa, en: Date): readonly Sentada[] {
  const mia = todas.find((s) => s.id === paso.sentada);
  if (paso.que === 'abrir') {
    if (mia !== undefined) return todas;
    const esta = quienEsta(todas, paso.lugarId, paso.mesas);
    const nueva: Sentada = {
      id: paso.sentada,
      lugarId: paso.lugarId,
      mesas: paso.mesas,
      personas: paso.personas,
      desde: en,
      con: esta?.id ?? null,
      juntadaSola: esta !== undefined,
      pedidos: 0,
      total: 0,
      debe: 0,
      porDevolver: 0,
      pidioEn: null,
      esperan: 0,
    };
    return [...todas, nueva];
  }
  // Reopened: it comes back with the answer, which says everything about it.
  if (mia === undefined || paso.que === 'reabrir') return todas;
  const cambia = (parte: Partial<Sentada>) => todas.map((s) => (s.id === mia.id ? { ...s, ...parte } : s));
  switch (paso.que) {
    case 'personas':
      return cambia({ personas: paso.personas });
    case 'mover':
      return quienEsta(todas, mia.lugarId, paso.mesas, mia) === undefined ? cambia({ mesas: paso.mesas }) : todas;
    case 'juntar': {
      const otra = todas.find((s) => s.id === paso.con);
      if (otra === undefined) return todas;
      const raiz = raizDe(todas, otra);
      if (raiz.id === raizDe(todas, mia).id) return todas;
      return todas.map((s) => (s.id === mia.id || s.con === mia.id ? { ...s, con: raiz.id, juntadaSola: false } : s));
    }
    case 'separar':
      if (mia.con === null || (paso.mesas !== null && quienEsta(todas, mia.lugarId, paso.mesas, mia) !== undefined)) return todas;
      return cambia({ con: null, juntadaSola: false, mesas: paso.mesas ?? mia.mesas });
    case 'liberar':
      return todas.filter((s) => s.id !== mia.id && s.con !== mia.id);
  }
}

/** The room with everything that waits to be sent, in the order she tapped it. */
export function salaCon(sentadas: readonly Sentada[], pasos: readonly { readonly paso: PasoDeMesa; readonly en: Date }[]): readonly Sentada[] {
  return pasos.reduce((todas, { paso, en }) => conPaso(todas, paso, en), sentadas);
}

/** Those who are together: one bill to look at, one table to free. */
export interface Grupo {
  /** Whoever sat first: what is done to the group is done to them. */
  readonly raiz: Sentada;
  readonly otras: readonly Sentada[];
  readonly mesas: readonly string[];
  /** `null` when nobody said how many. */
  readonly personas: number | null;
  readonly pedidos: number;
  readonly debe: number;
  readonly porDevolver: number;
  readonly esperan: number;
}

export function gruposDe(sentadas: readonly Sentada[]): readonly Grupo[] {
  const raices = sentadas.filter((s) => raizDe(sentadas, s) === s);
  return raices.map((raiz) => {
    const otras = sentadas.filter((s) => s !== raiz && raizDe(sentadas, s) === raiz);
    const todas = [raiz, ...otras];
    const suma = (de: (s: Sentada) => number) => todas.reduce((n, s) => n + de(s), 0);
    return {
      raiz,
      otras,
      mesas: [...new Set(todas.flatMap((s) => s.mesas))],
      personas: todas.every((s) => s.personas === null) ? null : suma((s) => s.personas ?? 0),
      pedidos: suma((s) => s.pedidos),
      debe: suma((s) => s.debe),
      porDevolver: suma((s) => s.porDevolver),
      esperan: suma((s) => s.esperan),
    };
  });
}

export const grupoEn = (grupos: readonly Grupo[], mesaId: string): Grupo | undefined => grupos.find((g) => g.mesas.includes(mesaId));

/** Whether they can go back to their own table: not when the others are at it. */
export function puedeVolver(grupo: Grupo, s: Sentada): boolean {
  return ![grupo.raiz, ...grupo.otras].some((o) => o.id !== s.id && comparten(o.mesas, s.mesas));
}

export interface Resumen {
  readonly mesas: number;
  readonly ocupadas: number;
  readonly debe: number;
}

export function resumenDe(zonas: readonly Zona[], grupos: readonly Grupo[]): Resumen {
  const mesas = zonas.flatMap((z) => z.mesas).map((m) => m.id);
  const suyos = grupos.filter((g) => comparten(g.mesas, mesas));
  return { mesas: mesas.length, ocupadas: mesas.filter((m) => grupoEn(grupos, m) !== undefined).length, debe: suyos.reduce((n, g) => n + g.debe, 0) };
}

/** Those at a table that is no longer on the plan: ⚠️ never lost, they still owe. */
export function sinLugar(plano: Plano, grupos: readonly Grupo[]): readonly Grupo[] {
  const mesas = plano.zonas.flatMap((z) => z.mesas).map((m) => m.id);
  return grupos.filter((g) => g.raiz.lugarId === plano.lugarId && !comparten(g.mesas, mesas));
}

/** Their tables as the plan orders them; one taken off the plan is passed over. */
export function mesasDe(plano: Plano, ids: readonly string[]): readonly Mesa[] {
  return plano.zonas.flatMap((z) => z.mesas).filter((m) => ids.includes(m.id));
}

/** Whole minutes at the table; never below 0, whatever the phone's clock says. */
export const minutosEn = (desde: Date, ahora: Date): number => Math.max(0, Math.floor((ahora.getTime() - desde.getTime()) / 60_000));

/** *32 min*, *1 h 05*: what a square has room for. */
export function tiempoTexto(minutos: number): string {
  if (minutos < 1) return ES.sala.ahora;
  return minutos < 60 ? ES.sala.minutos(minutos) : ES.sala.horas(Math.floor(minutos / 60), String(minutos % 60).padStart(2, '0'));
}

/** *Mesa 4*, *Mesa 4 y Mesa 5*: their tables, as she calls them. */
export function nombresDe(mesas: readonly Mesa[]): string {
  const dichas = mesas.map((m) => mesaDicha(m.nombre));
  return dichas.length === 0 ? ES.sala.sinLugar : dichas.length === 1 ? dichas[0] : `${dichas.slice(0, -1).join(', ')}${ES.sala.y}${dichas[dichas.length - 1]}`;
}

/** What undoes a tap, or `null`. `antes` is the group as it was; ⚠️ made when she tapped, never read later. */
export function alReves(paso: PasoDeMesa, antes: readonly Sentada[], newId: () => string): PasoDeMesa | null {
  const era = antes.find((s) => s.id === paso.sentada);
  if (era === undefined) return null;
  switch (paso.que) {
    case 'mover':
      return { que: 'mover', id: newId(), sentada: era.id, mesas: era.mesas };
    case 'juntar':
      // Those who were with them went along, and separating them would leave the others behind.
      return antes.some((s) => s.con === era.id) ? null : { que: 'separar', id: newId(), sentada: era.id, mesas: null };
    case 'liberar':
      return { que: 'reabrir', id: newId(), sentada: era.id };
    case 'separar':
      // Gone to another table: joined again, they would sit at both.
      return era.con === null || paso.mesas !== null ? null : { que: 'juntar', id: newId(), sentada: era.id, con: era.con };
    default:
      return null;
  }
}
