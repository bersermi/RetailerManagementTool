import { parsePesos, pesosText } from '@/api/listing';
import { LIMITES, type Grupo, type Guardado, type Platillos } from '@/api/platillos';
import { formatMXN } from '@/format/mxn';
import { ES } from '@/strings';

// ============================================================================
// WHAT A NEIGHBOUR CHOOSES WITH A DISH, PURE: one list (*Guisado*: mole, tinga, rajas) as she writes
// it, used again in as many dishes as she ticks. Card 130 of the board, on `@/api/platillos`'s
// groups. `test/opciones.test.ts` pins it.
//
// ⚠️ ONE LIST, MANY DISHES: a change here is a change in all of them, so how many is said BEFORE it.
// ⚠️ AN OPTION THAT COSTS NOTHING MORE SHOWS NO PRICE — never `$0`.
// ============================================================================

export interface OpcionEscrita {
  readonly id: string;
  readonly nombre: string;
  readonly extra: string;
}

/** *Las que quiera* is `null`. */
export type Cuantas = number | null;

export interface Lista {
  readonly id: string;
  readonly version: number | undefined;
  readonly nombre: string;
  readonly opciones: readonly OpcionEscrita[];
  readonly obligatoria: boolean;
  readonly cuantas: Cuantas;
  /** *Puede elegir menos*; it only means something when she must choose and the count is 2 or more. */
  readonly menos: boolean;
  /** The least a saved list asks for, kept while she touches none of this. */
  readonly minimo: number;
  readonly orden: number;
}

/** `elegir`: one of them, always. `extras`: as many as wanted, or none. */
export type Clase = 'elegir' | 'extras';

export function listaNueva(menu: Platillos, clase: Clase, ids: readonly [string, string, string]): Lista {
  const orden = Math.min(9999, menu.grupos.reduce((mayor, g) => Math.max(mayor, g.orden + 1), 0));
  const opciones = [ids[1], ids[2]].map((id) => ({ id, nombre: '', extra: '' }));
  return clase === 'elegir'
    ? { id: ids[0], version: undefined, nombre: '', opciones, obligatoria: true, cuantas: 1, menos: false, minimo: 1, orden }
    : { id: ids[0], version: undefined, nombre: ES.opciones.extras, opciones, obligatoria: false, cuantas: null, menos: false, minimo: 0, orden };
}

export function listaDe(g: Grupo): Lista {
  return {
    id: g.id,
    version: g.version,
    nombre: g.nombre,
    opciones: g.opciones.map((o) => ({ id: o.id, nombre: o.nombre, extra: o.extra === 0 ? '' : pesosText(o.extra) })),
    obligatoria: g.minimo > 0,
    cuantas: g.maximo,
    menos: g.minimo > 0 && g.minimo !== g.maximo,
    minimo: g.minimo,
    orden: g.orden,
  };
}

/** How many she may let them choose: up to four, *Las que quiera*, and whatever the list already says. */
export function cuantasSePuede(l: Lista): readonly Cuantas[] {
  const numeros = new Set([1, 2, 3, 4]);
  if (l.cuantas !== null) numeros.add(l.cuantas);
  return [...[...numeros].sort((a, b) => a - b), null];
}

/** The least and the most a neighbour chooses. ⚠️ The most is never under the least. */
export function limites(l: Lista): { readonly minimo: number; readonly maximo: number | null } {
  if (!l.obligatoria) return { minimo: 0, maximo: l.cuantas };
  if (l.cuantas === null) return { minimo: Math.max(1, l.minimo), maximo: null };
  if (!l.menos) return { minimo: l.cuantas, maximo: l.cuantas };
  // What a saved list asked for stays while it is still less than the most; otherwise, one.
  return { minimo: l.minimo > 0 && l.minimo < l.cuantas ? l.minimo : 1, maximo: l.cuantas };
}

const letras = (texto: string): string => texto.replace(/\s+/g, ' ').trim();
const largo = (texto: string): number => [...letras(texto)].length;
const escritas = (l: Lista): readonly OpcionEscrita[] => l.opciones.filter((o) => letras(o.nombre) !== '' || letras(o.extra) !== '');

function extraMalo(escrito: string): boolean {
  const limpio = letras(escrito);
  if (limpio === '') return false;
  const centavos = parsePesos(limpio);
  return centavos === null || centavos < 0 || centavos > LIMITES.precioCentavos;
}

/** The first thing missing; `null` when it may be saved. A row left empty is no option, and is not asked about. */
export function revisarLista(l: Lista): string | null {
  const T = ES.opciones.falta;
  if (letras(l.nombre) === '') return T.nombre;
  if (largo(l.nombre) > LIMITES.grupo) return ES.platillos.falta.largo(LIMITES.grupo);
  const suyas = escritas(l);
  if (suyas.length === 0) return T.opciones;
  for (const o of suyas) {
    if (letras(o.nombre) === '') return T.opcion;
    if (largo(o.nombre) > LIMITES.opcion) return ES.platillos.falta.largo(LIMITES.opcion);
    if (extraMalo(o.extra)) return T.extra(letras(o.nombre));
  }
  if (limites(l).minimo > suyas.length) return T.pocas(limites(l).minimo);
  return null;
}

/** What *Guardar* sends, from a list `revisarLista` let through. */
export function listaGuardada(l: Lista): Guardado {
  return {
    grupos: [
      {
        id: l.id,
        ...(l.version === undefined ? {} : { version: l.version }),
        nombre: letras(l.nombre),
        ...limites(l),
        orden: l.orden,
        opciones: escritas(l).map((o) => ({ id: o.id, nombre: letras(o.nombre), extra: letras(o.extra) === '' ? 0 : (parsePesos(o.extra) as number), noHay: null })),
      },
    ],
  };
}

export function cambioLista(antes: Lista, ahora: Lista): boolean {
  const lo = (l: Lista) => JSON.stringify({ n: l.nombre, o: escritas(l), l: limites(l) });
  return lo(antes) !== lo(ahora);
}

/** How many of her dishes ask for it. */
export function enCuantos(menu: Platillos, id: string): number {
  return menu.platillos.filter((p) => p.grupos.includes(id)).length;
}

/** *Mole, Tinga, Aguacate +$15*. */
export function opcionesTexto(g: Pick<Grupo, 'opciones'>): string {
  return g.opciones.map((o) => (o.extra === 0 ? o.nombre : `${o.nombre} +${formatMXN(o.extra)}`)).join(', ');
}

/** *Elige una* · *Elige hasta 3, si quiere*: what the list asks, in words. */
export function reglaTexto(g: Pick<Grupo, 'minimo' | 'maximo'>): string {
  const T = ES.opciones.regla;
  if (g.minimo === 0) return g.maximo === null ? T.lasQueQuiera : g.maximo === 1 ? T.siQuiereUna : T.siQuiereHasta(g.maximo);
  if (g.maximo === g.minimo) return T.elige(g.minimo);
  return g.maximo === null ? T.alMenos(g.minimo) : T.entre(g.minimo, g.maximo);
}

/** Another phone changed the list while she was writing: her words stay, and *Guardar* again is hers knowingly. */
export function listaTrasOtroTelefono(l: Lista, menu: Platillos): { readonly lista: Lista; readonly aviso: string } {
  const ahora = menu.grupos.find((g) => g.id === l.id);
  if (ahora === undefined) return { lista: { ...l, version: undefined }, aviso: ES.opciones.laQuitaron };
  return { lista: { ...l, version: ahora.version, orden: ahora.orden }, aviso: ES.opciones.laCambiaron(ahora.nombre, opcionesTexto(ahora)) };
}
