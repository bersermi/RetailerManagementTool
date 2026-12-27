// ============================================================================
// MANY DISHES CHANGED AT ONCE, AND TAKEN BACK. Pure, on `@/api/platillos`; `test/cambiosDeMenu.test.ts` pins it.
//
// ⚠️ A CHANGE IS ONE FIELD OF ONE DISH, WITH WHAT IT WAS AND WHAT IT BECOMES. `save_dishes` takes a dish whole, so it is
// put over the menu read the moment before: what somebody else changed in the same dish meanwhile goes back as she left it.
// ⚠️ SAVING AND *DESHACER* ARE ONE RULE (`aplicar`): a field that still says `de` becomes `a`. One that says something
// else was changed by somebody, and it is never written over: it is named (`chocan`).
// ⚠️ *DESHACER* IS KEPT ON THIS COMPUTER HALF A DAY (`dejarDeshacer`), the last save's alone; it is not a history. Orders taken keep their price.
// ============================================================================

import { divRoundHalfUpAwayFromZero } from '@tienda/money';

import { parsePesos, pesosText } from '@/api/listing';
import { LIMITES, type Guardado, type Platillo, type Platillos } from '@/api/platillos';
import { guardarAMedias, leerAMedias } from '@/lib/aMedias';
import { deviceStore } from '@/lib/store';

export type Campo = 'precio' | 'parte' | 'activo';
export type Valor = number | string | boolean | null;

export interface Cambio {
  readonly platillo: string;
  /** The size whose price it is, or `null` for the dish's own. */
  readonly tamano: string | null;
  readonly campo: Campo;
  readonly de: Valor;
  readonly a: Valor;
}

export interface Choque {
  readonly cambio: Cambio;
  readonly nombre: string;
  /** What it says now; `undefined` when the dish, or its size, is no longer there. */
  readonly hay: Valor | undefined;
}

/** What that field says on her menu; `undefined` when there is no such field any more. */
export function valorDe(p: Platillo | undefined, tamano: string | null, campo: Campo): Valor | undefined {
  if (p === undefined) return undefined;
  if (campo === 'parte') return p.categoria;
  if (campo === 'activo') return p.activo;
  if (tamano !== null) return p.tamanos.find((t) => t.id === tamano)?.precio;
  return p.precio ?? undefined;
}

function con(p: Platillo, { tamano, campo, a }: Cambio): Platillo {
  if (campo === 'parte') return { ...p, categoria: a as string | null };
  if (campo === 'activo') return { ...p, activo: a as boolean };
  if (tamano === null) return { ...p, precio: a as number };
  return { ...p, tamanos: p.tamanos.map((t) => (t.id === tamano ? { ...t, precio: a as number } : t)) };
}

export interface Aplicado {
  readonly guardado: Guardado;
  /** What this save changes: what *Deshacer* takes back. */
  readonly hechos: readonly Cambio[];
  readonly chocan: readonly Choque[];
}

/** The changes put over the menu as it is now. A field that already says `a` is left alone. */
export function aplicar(cambios: readonly Cambio[], ahora: Platillos): Aplicado {
  const quedan = new Map<string, Platillo>();
  const hechos: Cambio[] = [];
  const chocan: Choque[] = [];
  for (const cambio of cambios) {
    const p = quedan.get(cambio.platillo) ?? ahora.platillos.find((uno) => uno.id === cambio.platillo);
    const hay = valorDe(p, cambio.tamano, cambio.campo);
    if (p !== undefined && hay === cambio.a) continue;
    const sinParte = cambio.campo === 'parte' && cambio.a !== null && !ahora.categorias.some((c) => c.id === cambio.a);
    if (p === undefined || hay !== cambio.de || sinParte) {
      chocan.push({ cambio, nombre: p?.nombre ?? '', hay });
      continue;
    }
    quedan.set(p.id, con(p, cambio));
    hechos.push(cambio);
  }
  return { guardado: { platillos: [...quedan.values()] }, hechos, chocan };
}

export function alReves(cambios: readonly Cambio[]): Cambio[] {
  return cambios.map((c) => ({ ...c, de: c.a, a: c.de })).reverse();
}

export function cuantosPlatillos(cambios: readonly Pick<Cambio, 'platillo'>[]): number {
  return new Set(cambios.map((c) => c.platillo)).size;
}

// ---- the table: what she wrote over it, not saved yet ----

/** One row: a dish, or one of its sizes. */
export interface FilaDeMenu {
  readonly clave: string;
  readonly platillo: Platillo;
  readonly tamano: Platillo['tamanos'][number] | null;
  /** The first of its dish: the one that carries its name, its part and *Se vende*. */
  readonly primera: boolean;
  readonly precio: number;
}

export function claveDe(platillo: string, tamano: string | null, campo: Campo): string {
  return `${platillo}|${tamano ?? ''}|${campo}`;
}

export function filasDe(platillos: readonly Platillo[]): FilaDeMenu[] {
  return platillos.flatMap((platillo): FilaDeMenu[] =>
    platillo.precio !== null
      ? [{ clave: platillo.id, platillo, tamano: null, primera: true, precio: platillo.precio }]
      : platillo.tamanos.map((tamano, i) => ({ clave: `${platillo.id}|${tamano.id}`, platillo, tamano, primera: i === 0, precio: tamano.precio })),
  );
}

/** One field written over: what it said when she first touched it, and what she wants. A price is kept as she types it. */
export interface Escrito {
  readonly platillo: string;
  readonly tamano: string | null;
  readonly campo: Campo;
  readonly de: Valor;
  readonly a: string | boolean | null;
}
export type Escritos = Readonly<Record<string, Escrito>>;

/** Written, or put back as it was: then it is no change. */
export function escribir(escritos: Escritos, uno: Escrito): Escritos {
  const clave = claveDe(uno.platillo, uno.tamano, uno.campo);
  const { [clave]: antes, ...otros } = escritos;
  const de = antes === undefined ? uno.de : antes.de;
  const igual = uno.campo === 'precio' ? parsePesos(uno.a as string) === de : uno.a === de;
  return igual ? otros : { ...otros, [clave]: { ...uno, de } };
}

function precioBueno(escrito: string): number | null {
  const centavos = parsePesos(escrito);
  return centavos === null || centavos <= 0 || centavos > LIMITES.precioCentavos ? null : centavos;
}

export interface PorGuardar {
  readonly cambios: readonly Cambio[];
  /** The keys of the prices that are not one: nothing is saved until they are. */
  readonly malos: ReadonlySet<string>;
}

export function porGuardar(escritos: Escritos): PorGuardar {
  const cambios: Cambio[] = [];
  const malos = new Set<string>();
  for (const [clave, uno] of Object.entries(escritos)) {
    const a = uno.campo === 'precio' ? precioBueno(uno.a as string) : uno.a;
    if (uno.campo === 'precio' && a === null) malos.add(clave);
    else cambios.push({ ...uno, a });
  }
  return { cambios, malos };
}

/** She was told what somebody else left there: saving again is hers, knowingly. What is no longer there is let go. */
export function trasElChoque(escritos: Escritos, chocan: readonly Choque[]): Escritos {
  let sale = escritos;
  for (const { cambio, hay } of chocan) {
    const clave = claveDe(cambio.platillo, cambio.tamano, cambio.campo);
    const { [clave]: suyo, ...otros } = sale;
    if (suyo !== undefined) sale = hay === undefined || hay === cambio.de ? otros : { ...otros, [clave]: { ...suyo, de: hay } };
  }
  return sale;
}

// ---- the same change to many ----

export type Sentido = 'subir' | 'bajar';
export type Medida = 'porciento' | 'pesos';

const PESO = 100;
/** Wera Tienda's rule (`app/src/api/priceTable.ts`): from here a price ends in whole pesos; under it, in halves. */
const ENTEROS_DESDE = 20 * PESO;

function redondo(centavos: number): number {
  const paso = centavos < ENTEROS_DESDE ? PESO / 2 : PESO;
  return Math.min(LIMITES.precioCentavos, Math.max(PESO / 2, divRoundHalfUpAwayFromZero(centavos, paso) * paso));
}

/** ⚠️ FROM THE PRICE HER MENU HAS and not from the box, so asking twice is asking once. It writes the boxes and saves nothing. */
export function moverPrecios(escritos: Escritos, filas: readonly FilaDeMenu[], sentido: Sentido, medida: Medida, typed: string): Escritos {
  const cuanto = parsePesos(typed);
  if (cuanto === null || cuanto === 0) return escritos;
  let sale = escritos;
  for (const { platillo, tamano, precio } of filas) {
    const mueve = medida === 'porciento' ? divRoundHalfUpAwayFromZero(precio * cuanto, 100 * PESO) : cuanto;
    const nuevo = redondo(sentido === 'subir' ? precio + mueve : precio - mueve);
    sale = escribir(sale, { platillo: platillo.id, tamano: tamano?.id ?? null, campo: 'precio', de: precio, a: pesosText(nuevo) });
  }
  return sale;
}

export function ponerATodos(escritos: Escritos, platillos: readonly Platillo[], campo: 'parte' | 'activo', a: string | boolean | null): Escritos {
  return platillos.reduce(
    (sale, p) => escribir(sale, { platillo: p.id, tamano: null, campo, de: valorDe(p, null, campo) as Valor, a }),
    escritos,
  );
}

// ---- what *Deshacer* keeps ----

const cual = (kitchenId: string): string => `menu.${kitchenId}`;

/** ⚠️ In this computer's store and not the tab's: closing the window does not lose the way back. `null` forgets it. */
export function dejarDeshacer(kitchenId: string, hechos: readonly Cambio[] | null, ahora: Date, store = deviceStore()): void {
  guardarAMedias(cual(kitchenId), hechos, ahora, store);
}

const CAMPOS: readonly unknown[] = ['precio', 'parte', 'activo'];

export function loQueSeDeshace(kitchenId: string, ahora: Date, store = deviceStore()): { readonly hechos: readonly Cambio[]; readonly en: Date } | null {
  const dejado = leerAMedias(cual(kitchenId), ahora, store);
  if (dejado === null || !Array.isArray(dejado.que) || dejado.que.length === 0) return null;
  const bueno = (x: unknown): x is Cambio => typeof x === 'object' && x !== null && CAMPOS.includes((x as Cambio).campo) && typeof (x as Cambio).platillo === 'string';
  return dejado.que.every(bueno) ? { hechos: dejado.que, en: dejado.en } : null;
}

/** What she wrote and did not save, as this tab kept it. */
export function escritosDe(que: unknown): Escritos {
  if (typeof que !== 'object' || que === null || Array.isArray(que)) return {};
  const suyos = Object.entries(que as Record<string, Partial<Escrito> | null>).filter(([clave, uno]) => {
    if (typeof uno?.platillo !== 'string' || !CAMPOS.includes(uno.campo) || uno.a === undefined) return false;
    return clave === claveDe(uno.platillo, uno.tamano ?? null, uno.campo as Campo) && (uno.campo !== 'precio' || typeof uno.a === 'string');
  });
  return Object.fromEntries(suyos) as Escritos;
}

const plano = (texto: string): string => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

/** Those whose name, or a size's, holds what she typed, with or without accents. */
export function filtrados(platillos: readonly Platillo[], busca: string): readonly Platillo[] {
  const que = plano(busca);
  return que === '' ? platillos : platillos.filter((p) => plano([p.nombre, ...p.tamanos.map((t) => t.nombre)].join(' ')).includes(que));
}
