// ============================================================================
// MANY DISHES CHANGED AT ONCE, AND TAKEN BACK. Pure, on `@/api/platillos`; `test/cambiosDeMenu.test.ts` pins it.
//
// ⚠️ A CHANGE IS ONE FIELD OF ONE DISH, WITH WHAT IT WAS AND WHAT IT BECOMES. `save_dishes` takes a dish whole, so it is
// put over the menu read the moment before: what somebody else changed in the same dish meanwhile goes back as she left it.
// ⚠️ SAVING AND *DESHACER* ARE ONE RULE (`aplicar`): a field that still says `de` becomes `a`. One that says something
// else was changed by somebody, and it is never written over: it is named (`chocan`). A dish it added goes only if nobody touched it since.
// ⚠️ *DESHACER* IS KEPT ON THIS COMPUTER HALF A DAY (`dejarDeshacer`), the last save's alone; it is not a history. Orders taken keep their price.
// ============================================================================

import { divRoundHalfUpAwayFromZero } from '@tienda/money';

import { parsePesos, pesosText } from '@/api/listing';
import { LIMITES, type CategoriaAGuardar, type Guardado, type Platillo, type PlatilloAGuardar, type Platillos } from '@/api/platillos';
import { guardarAMedias, leerAMedias } from '@/lib/aMedias';
import { deviceStore } from '@/lib/store';

/** `tamano`: a size's name. */
export type Campo = 'precio' | 'parte' | 'activo' | 'nombre' | 'descripcion' | 'tamano';
export type Valor = number | string | boolean | null;

export interface Cambio {
  readonly platillo: string;
  /** The size whose price or name it is, or `null` for the dish's own. */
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
  if (campo === 'nombre') return p.nombre;
  if (campo === 'descripcion') return p.descripcion;
  if (campo === 'tamano') return p.tamanos.find((t) => t.id === tamano)?.nombre;
  if (tamano !== null) return p.tamanos.find((t) => t.id === tamano)?.precio;
  return p.precio ?? undefined;
}

function con(p: Platillo, { tamano, campo, a }: Cambio): Platillo {
  if (campo === 'parte') return { ...p, categoria: a as string | null };
  if (campo === 'activo') return { ...p, activo: a as boolean };
  if (campo === 'nombre') return { ...p, nombre: a as string };
  if (campo === 'descripcion') return { ...p, descripcion: a as string | null };
  if (campo === 'tamano') return { ...p, tamanos: p.tamanos.map((t) => (t.id === tamano ? { ...t, nombre: a as string } : t)) };
  if (tamano === null) return { ...p, precio: a as number };
  return { ...p, tamanos: p.tamanos.map((t) => (t.id === tamano ? { ...t, precio: a as number } : t)) };
}

/** Dishes and parts she adds in the same save, with the ids they will have. */
export interface Nuevos {
  readonly categorias: readonly CategoriaAGuardar[];
  readonly platillos: readonly PlatilloAGuardar[];
}
export const NADA_NUEVO: Nuevos = { categorias: [], platillos: [] };

export interface Aplicado {
  readonly guardado: Guardado;
  /** What this save changes: what *Deshacer* takes back. */
  readonly hechos: readonly Cambio[];
  readonly chocan: readonly Choque[];
}

/** The changes put over the menu as it is now. A field that already says `a` is left alone, and so is a new dish that is already in. */
export function aplicar(cambios: readonly Cambio[], ahora: Platillos, nuevos: Nuevos = NADA_NUEVO): Aplicado {
  const quedan = new Map<string, Platillo>();
  const hechos: Cambio[] = [];
  const chocan: Choque[] = [];
  const partes = new Set([...ahora.categorias, ...nuevos.categorias].map((c) => c.id));
  for (const cambio of cambios) {
    const p = quedan.get(cambio.platillo) ?? ahora.platillos.find((uno) => uno.id === cambio.platillo);
    const hay = valorDe(p, cambio.tamano, cambio.campo);
    if (p !== undefined && hay === cambio.a) continue;
    const sinParte = cambio.campo === 'parte' && cambio.a !== null && !partes.has(cambio.a as string);
    if (p === undefined || hay !== cambio.de || sinParte) {
      chocan.push({ cambio, nombre: p?.nombre ?? '', hay });
      continue;
    }
    quedan.set(p.id, con(p, cambio));
    hechos.push(cambio);
  }
  return {
    guardado: {
      categorias: nuevos.categorias.filter((c) => !ahora.categorias.some((ya) => ya.id === c.id)),
      platillos: [...quedan.values(), ...nuevos.platillos.filter((n) => !ahora.platillos.some((ya) => ya.id === n.id))],
    },
    hechos,
    chocan,
  };
}

export const vacio = ({ categorias = [], platillos = [], quitar }: Guardado): boolean =>
  categorias.length + platillos.length + (quitar?.platillos?.length ?? 0) + (quitar?.categorias?.length ?? 0) === 0;

/** One save, as *Deshacer* needs it. */
export interface Hecho {
  readonly cambios: readonly Cambio[];
  /** What it added, with the version it was left at. */
  readonly platillos: readonly { readonly id: string; readonly version: number }[];
  readonly categorias: readonly { readonly id: string; readonly version: number }[];
}

export function hechoDe(cambios: readonly Cambio[], nuevos: Nuevos, guardado: Platillos): Hecho {
  const con = (unos: readonly { readonly id: string }[], de: readonly { readonly id: string; readonly version: number }[]) =>
    unos.flatMap(({ id }) => de.filter((uno) => uno.id === id).map(({ version }) => ({ id, version })));
  return { cambios, platillos: con(nuevos.platillos, guardado.platillos), categorias: con(nuevos.categorias, guardado.categorias) };
}

export const cuantosDe = (hecho: Hecho): number => cuantosPlatillos(hecho.cambios) + hecho.platillos.length;

/** That save taken back: each field that still says what it left, and each thing it added that nobody has touched. `quedan`: the names of the rest. */
export function deshacerDe(hecho: Hecho, ahora: Platillos): { readonly guardado: Guardado; readonly quedan: readonly string[] } {
  const { guardado, chocan } = aplicar(alReves(hecho.cambios), ahora);
  const igual = (de: readonly { readonly id: string; readonly version: number }[]) => (uno: { readonly id: string; readonly version: number }) =>
    de.some((hoy) => hoy.id === uno.id && hoy.version === uno.version);
  const seVan = hecho.platillos.filter(igual(ahora.platillos)).map((p) => p.id);
  const tocados = ahora.platillos.filter((p) => !seVan.includes(p.id) && hecho.platillos.some((n) => n.id === p.id)).map((p) => p.nombre);
  const siguen = ahora.platillos.filter((p) => !seVan.includes(p.id)).map((p) => guardado.platillos?.find((g) => g.id === p.id) ?? p);
  const partes = hecho.categorias.filter(igual(ahora.categorias)).map((c) => c.id).filter((id) => !siguen.some((p) => p.categoria === id));
  return {
    guardado: { platillos: guardado.platillos, quitar: { platillos: seVan, categorias: partes } },
    quedan: [...new Set([...chocan.map((c) => c.nombre).filter((n) => n !== ''), ...tocados])],
  };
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

/**
 * What she typed in this table, in centavos. ⚠️ Its last comma with one or two figures after it is the centavos' (*75,50*), as in her Excel and
 * in Wera Tienda's table: `parsePesos` takes a comma for thousands, and would make it $7,550.
 */
export const pesosDe = (typed: string): number | null => parsePesos(/^[^.]*,\d{1,2}\s*$/.test(typed) ? typed.replace(/,(?=\d{1,2}\s*$)/, '.') : typed);

/** ⚠️ A price stays as she types it, though on the way it reads as the one there was (*45.5* of *45.55*): `enLimpio`, once she leaves the box. */
export function escribir(escritos: Escritos, uno: Escrito): Escritos {
  const clave = claveDe(uno.platillo, uno.tamano, uno.campo);
  const { [clave]: antes, ...otros } = escritos;
  const de = antes === undefined ? uno.de : antes.de;
  const igual = uno.campo === 'precio' ? uno.a === pesosText(de as number) : uno.a === de;
  return igual ? otros : { ...otros, [clave]: { ...uno, de } };
}

/** She left the box: a price that is the one there was is no change. */
export function enLimpio(escritos: Escritos, clave: string): Escritos {
  const { [clave]: uno, ...otros } = escritos;
  return uno?.campo === 'precio' && pesosDe(uno.a as string) === uno.de ? otros : escritos;
}

/** After a save: what was sent goes, and what she wrote meanwhile stays, over what was just saved. */
export function trasGuardar(escritos: Escritos, mandados: Escritos): Escritos {
  return Object.fromEntries(
    Object.entries(escritos).flatMap(([clave, uno]) => {
      const mandado = mandados[clave];
      if (mandado === undefined) return [[clave, uno]];
      if (mandado.a === uno.a) return [];
      return [[clave, { ...uno, de: uno.campo === 'precio' ? pesosDe(mandado.a as string) : (mandado.a as Valor) }]];
    }),
  );
}

function precioBueno(escrito: string): number | null {
  const centavos = pesosDe(escrito);
  return centavos === null || centavos <= 0 || centavos > LIMITES.precioCentavos ? null : centavos;
}

export interface PorGuardar {
  readonly cambios: readonly Cambio[];
  /** The keys of the prices that are not one: nothing is saved until they are. */
  readonly malos: ReadonlySet<string>;
}

/** ⚠️ With `menu`, a price whose row is gone (the dish taken off, or given sizes, on another device) holds nothing back: nobody could mend it. */
export function porGuardar(escritos: Escritos, menu?: Platillos): PorGuardar {
  const cambios: Cambio[] = [];
  const malos = new Set<string>();
  for (const [clave, uno] of Object.entries(escritos)) {
    const a = uno.campo === 'precio' ? precioBueno(uno.a as string) : uno.a;
    if (uno.campo === 'precio' && a === null) {
      if (menu === undefined || valorDe(menu.platillos.find((p) => p.id === uno.platillo), uno.tamano, 'precio') !== undefined) malos.add(clave);
    } else if (a !== uno.de) cambios.push({ ...uno, a });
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
  const cuanto = pesosDe(typed);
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
export function dejarDeshacer(kitchenId: string, hecho: Hecho | null, ahora: Date, store = deviceStore()): void {
  guardarAMedias(cual(kitchenId), hecho, ahora, store);
}

const CAMPOS: readonly unknown[] = ['precio', 'parte', 'activo', 'nombre', 'descripcion', 'tamano'];

export function loQueSeDeshace(kitchenId: string, ahora: Date, store = deviceStore()): { readonly hecho: Hecho; readonly en: Date } | null {
  const dejado = leerAMedias(cual(kitchenId), ahora, store);
  const que = dejado?.que as Partial<Hecho> | null | undefined;
  if (dejado === null || typeof que !== 'object' || que === null) return null;
  const { cambios, platillos, categorias } = que;
  if (!Array.isArray(cambios) || !Array.isArray(platillos) || !Array.isArray(categorias)) return null;
  const bueno = (x: Partial<Cambio> | null) => typeof x === 'object' && x !== null && CAMPOS.includes(x.campo) && typeof x.platillo === 'string';
  const conId = (x: { id?: unknown; version?: unknown } | null) => typeof x?.id === 'string' && typeof x.version === 'number';
  return cambios.every(bueno) && platillos.every(conId) && categorias.every(conId) ? { hecho: { cambios, platillos, categorias }, en: dejado.en } : null;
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

/** A name to compare: without accents, capitals or doubled spaces. */
export const plano = (texto: string): string => texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();

/** Those whose name, or a size's, holds what she typed, with or without accents. */
export function filtrados(platillos: readonly Platillo[], busca: string): readonly Platillo[] {
  const que = plano(busca);
  return que === '' ? platillos : platillos.filter((p) => plano([p.nombre, ...p.tamanos.map((t) => t.nombre)].join(' ')).includes(que));
}
