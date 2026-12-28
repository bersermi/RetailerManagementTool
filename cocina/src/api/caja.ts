// ============================================================================
// HER TILL — A CONTRACT WITH POSTGRES. Cards 156 and 157 of the board, on `0124`: opened with its float, money put in
// or taken out and why, what was counted, and what should have been there.
//
// ⚠️ WHAT SHOULD BE THERE IS THE DATABASE'S TO SAY, AND TO WHOM: to who may not see it (`aCiegas`) it sends neither the
// amount, nor the difference, nor the cash charged. They read here as `null`, and no screen adds them up in their place.
// ⚠️ MONEY TRAVELS AS TEXT AND IS HELD IN CENTAVOS, never as a float.
// ⚠️ WERA'S SWITCH `caja` OFF stops one being opened, never one already open being counted.
//
// ⚠️ THIS FILE IMPORTS NOTHING, so `docs/checks/156-till-contract.sh` runs it as it is.
// ============================================================================

/** `0124`'s read: a day's tills, and today those still open: any member. */
export const MY_TILLS = 'my_tills';
/** `0124`'s three: the same id again answers the same and writes nothing. */
export const OPEN_TILL = 'open_till';
export const MOVE_TILL = 'move_till';
export const COUNT_TILL = 'count_till';
/** `0147`'s two: two tills that were one drawer, read as one, and each as it was again. Whoever may see what should be there. */
export const JOIN_TILLS = 'join_tills';
export const SPLIT_TILLS = 'split_tills';

/** Money put in, or taken out. */
export type QueMueve = 'entrada' | 'retiro';

export interface Movimiento {
  readonly id: string;
  readonly que: QueMueve;
  readonly monto: number;
  readonly porque: string;
  readonly en: Date;
  readonly quien: string | null;
}

/** One count: along the day, or the one that closes it. */
export interface Conteo {
  readonly id: string;
  readonly cierra: boolean;
  readonly contado: number;
  readonly nota: string | null;
  readonly en: Date;
  readonly quien: string | null;
  /** What should have been there and how far off it was, or `null` where the database did not say. */
  readonly debia: number | null;
  readonly diferencia: number | null;
  /** Of that, what reached the database after the count: a phone with no signal. */
  readonly tarde: number | null;
  /** It closed one that was joined with this, and is a count more of this one. */
  readonly cerroLaOtra: boolean;
}

/** One joined with this till (`0147`): the same drawer, opened twice. */
export interface CajaJunta {
  /** The joining's, which is what is taken back. */
  readonly id: string;
  readonly caja: string;
  readonly nombre: string;
  readonly abiertaEn: Date;
  readonly abrio: string | null;
  /** What it said it started with. */
  readonly fondo: number;
  readonly en: Date;
  readonly quien: string | null;
  readonly seSepara: boolean;
}

export interface Caja {
  readonly id: string;
  readonly lugar: string;
  readonly nombre: string;
  readonly abiertaEn: Date;
  readonly cerradaEn: Date | null;
  /** `null` for who neither works it nor may see it. */
  readonly fondo: number | null;
  readonly abrio: string | null;
  readonly movimientos: readonly Movimiento[];
  readonly conteos: readonly Conteo[];
  /** What should be there now. */
  readonly debe: number | null;
  readonly juntas: readonly CajaJunta[];
}

/** ⚠️ A till this phone kept from a build before `0147` was read by that build, and has none: `juntas` is read through here and nowhere else. */
export const juntasDe = (c: Caja): readonly CajaJunta[] => (c.juntas as readonly CajaJunta[] | undefined) ?? [];

export interface Cajas {
  readonly dia: string;
  readonly seOfrece: boolean;
  readonly aCiegas: boolean;
  /** The one opened first, first. */
  readonly cajas: readonly Caja[];
  /** Cash charged that day with no till open, or `null` where the database did not say. */
  readonly sinCaja: number | null;
  /** `0146`: the same, of each place; `null` where the database did not say. */
  readonly sinCajaPorLugar: Readonly<Record<string, number>> | null;
}

// ---- what is asked ----

export interface MyTillsArgs {
  readonly p_workspace_id: string;
}
export const myTillsArgs = (kitchenId: string): MyTillsArgs => ({ p_workspace_id: kitchenId });

export interface CajaNueva {
  readonly id: string;
  readonly lugar: string;
  /** `null`: the database's own, *Caja*. */
  readonly nombre: string | null;
  readonly fondo: number;
}
export interface OpenTillArgs {
  readonly p_workspace_id: string;
  readonly p_till: { readonly id: string; readonly location_id: string; readonly name?: string; readonly float: string; readonly at: string; readonly fresh?: true };
}
/** `recien`: sent as she taps, so one of that name already open there is the one to use (`why: abierta`); one that waited has its own cash. */
export function openTillArgs(kitchenId: string, c: CajaNueva, cuando: Date, recien = false): OpenTillArgs {
  return { p_workspace_id: kitchenId, p_till: { id: c.id, location_id: c.lugar, ...(c.nombre === null ? null : { name: c.nombre }), float: pesos(c.fondo), at: cuando.toISOString(), ...(recien ? { fresh: true as const } : null) } };
}

export interface MovimientoNuevo {
  readonly id: string;
  readonly que: QueMueve;
  readonly monto: number;
  readonly porque: string;
}
export interface MoveTillArgs {
  readonly p_workspace_id: string;
  readonly p_till_id: string;
  readonly p_movement: { readonly id: string; readonly kind: QueMueve; readonly amount: string; readonly reason: string; readonly at: string };
}
export function moveTillArgs(kitchenId: string, caja: string, m: MovimientoNuevo, cuando: Date): MoveTillArgs {
  return { p_workspace_id: kitchenId, p_till_id: caja, p_movement: { id: m.id, kind: m.que, amount: pesos(m.monto), reason: m.porque, at: cuando.toISOString() } };
}

export interface ConteoNuevo {
  readonly id: string;
  readonly contado: number;
  readonly cierra: boolean;
  readonly nota: string | null;
}
export interface CountTillArgs {
  readonly p_workspace_id: string;
  readonly p_till_id: string;
  readonly p_count: { readonly id: string; readonly counted: string; readonly closes: boolean; readonly note: string | null; readonly at: string };
}
export function countTillArgs(kitchenId: string, caja: string, c: ConteoNuevo, cuando: Date): CountTillArgs {
  return { p_workspace_id: kitchenId, p_till_id: caja, p_count: { id: c.id, counted: pesos(c.contado), closes: c.cierra, note: c.nota, at: cuando.toISOString() } };
}

export interface JoinTillsArgs {
  readonly p_workspace_id: string;
  readonly p_join: { readonly id: string; readonly till_id: string; readonly other_id: string; readonly float: string; readonly preview?: true };
}
/** `fondo`: what the drawer started with. `soloVer`: what it would leave, and nothing is written. */
export function joinTillsArgs(kitchenId: string, j: { readonly id: string; readonly una: string; readonly otra: string; readonly fondo: number }, soloVer = false): JoinTillsArgs {
  return { p_workspace_id: kitchenId, p_join: { id: j.id, till_id: j.una, other_id: j.otra, float: pesos(j.fondo), ...(soloVer ? { preview: true as const } : null) } };
}
export interface SplitTillsArgs {
  readonly p_workspace_id: string;
  readonly p_join_id: string;
}
export const splitTillsArgs = (kitchenId: string, junta: string): SplitTillsArgs => ({ p_workspace_id: kitchenId, p_join_id: junta });

/** The most the database takes in one amount: 99,999.99. */
export const LO_MAS = 9_999_999;

const pesos = (centavos: number): string => `${Math.trunc(centavos / 100)}.${String(centavos % 100).padStart(2, '0')}`;

// ---- what is answered ----

class NoSeLee extends Error {}
function exige(bien: boolean): asserts bien {
  if (!bien) throw new NoSeLee();
}
function objeto(v: unknown): Record<string, unknown> {
  exige(typeof v === 'object' && v !== null && !Array.isArray(v));
  return v as Record<string, unknown>;
}
function lista(v: unknown): readonly unknown[] {
  exige(Array.isArray(v));
  return v;
}
function texto(v: unknown): string {
  exige(typeof v === 'string' && v !== '');
  return v;
}
function siono(v: unknown): boolean {
  exige(typeof v === 'boolean');
  return v;
}
function momento(v: unknown): Date {
  const at = new Date(texto(v));
  exige(!Number.isNaN(at.getTime()));
  return at;
}
/** An amount, which may be below nothing. */
function dinero(v: unknown): number {
  const partes = typeof v === 'string' ? /^(-?)(\d+)\.(\d{2})$/.exec(v) : null;
  exige(partes !== null);
  const monto = Number(partes[2]) * 100 + Number(partes[3]);
  return partes[1] === '-' && monto !== 0 ? -monto : monto;
}
/** What is not said is `null`: never zero, which would say it squares. */
const siLoDice = (v: unknown): number | null => (v === undefined || v === null ? null : dinero(v));
const dicho = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null);

function caja(v: unknown): Caja {
  const t = objeto(v);
  return {
    id: texto(t.id),
    lugar: texto(t.location_id),
    nombre: texto(t.name),
    abiertaEn: momento(t.opened_at),
    cerradaEn: t.closed_at === null ? null : momento(t.closed_at),
    fondo: siLoDice(t.float),
    abrio: dicho(t.opened_by),
    // ⚠️ Neither key for who neither works it nor may see it.
    movimientos: (t.movements === undefined ? [] : lista(t.movements)).map((w) => {
      const m = objeto(w);
      exige(m.kind === 'entrada' || m.kind === 'retiro');
      return { id: texto(m.id), que: m.kind, monto: dinero(m.amount), porque: texto(m.reason), en: momento(m.at), quien: dicho(m.by) };
    }),
    conteos: (t.counts === undefined ? [] : lista(t.counts)).map((w) => {
      const c = objeto(w);
      return {
        id: texto(c.id),
        cierra: siono(c.closes),
        contado: dinero(c.counted),
        nota: dicho(c.note),
        en: momento(c.at),
        quien: dicho(c.by),
        debia: siLoDice(c.expected),
        diferencia: siLoDice(c.difference),
        tarde: siLoDice(c.late),
        cerroLaOtra: c.closed_other === true,
      };
    }),
    debe: siLoDice(t.expected),
    // ⚠️ No key before `0147`.
    juntas: (t.joined === undefined ? [] : lista(t.joined)).map((w) => {
      const j = objeto(w);
      return {
        id: texto(j.id),
        caja: texto(j.till_id),
        nombre: texto(j.name),
        abiertaEn: momento(j.opened_at),
        abrio: dicho(j.opened_by),
        fondo: dinero(j.float),
        en: momento(j.at),
        quien: dicho(j.by),
        seSepara: siono(j.apart),
      };
    }),
  };
}

function leido<T>(lee: () => T): T | undefined {
  try {
    return lee();
  } catch (e) {
    if (e instanceof NoSeLee) return undefined;
    throw e;
  }
}

/** `my_tills`' answer, or `undefined`: never half of it, never an amount guessed. */
export function cajasFrom(v: unknown): Cajas | undefined {
  return leido(() => {
    const o = objeto(v);
    exige(typeof o.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.day));
    return { dia: o.day, seOfrece: siono(o.offered), aCiegas: siono(o.blind), cajas: lista(o.tills).map(caja), sinCaja: siLoDice(o.outside), sinCajaPorLugar: o.outside_by_place === undefined ? null : Object.fromEntries(Object.entries(objeto(o.outside_by_place)).map(([lugar, x]) => [lugar, dinero(x)])) };
  });
}

/** What one of the three answers: whether it was written, and the till as kept. ⚠️ Not written, somebody had closed it. */
export interface CajaGuardada {
  readonly hecho: boolean;
  readonly caja: Caja;
}
export function cajaGuardadaFrom(v: unknown): CajaGuardada | undefined {
  return leido(() => {
    const o = objeto(v);
    return { hecho: siono(o.opened ?? o.moved ?? o.counted), caja: caja(o.till) };
  });
}

/** Why two were not joined: another phone did it first, or took apart what this one had just joined (`separadas`), one was closed before the other was opened, or it was closed days ago. */
export type NoSeJuntan = 'ya' | 'separadas' | 'no_a_la_vez' | 'hace_mucho';
/** What `join_tills` answers: joined, what it would leave (`soloVer`), or why not. */
export type Juntadas =
  | { readonly k: 'juntas'; readonly caja: Caja }
  | { readonly k: 'ver'; readonly antes: readonly Caja[]; readonly caja: Caja; readonly dosConteos: boolean }
  | { readonly k: 'no'; readonly porque: NoSeJuntan | null };
export function juntadasFrom(v: unknown): Juntadas | undefined {
  return leido((): Juntadas => {
    const o = objeto(v);
    if (siono(o.joined)) return { k: 'juntas', caja: caja(o.till) };
    if (o.why === 'solo_ver') return { k: 'ver', antes: lista(o.before).map(caja), caja: caja(o.till), dosConteos: siono(o.two_counts) };
    return { k: 'no', porque: o.why === 'ya' || o.why === 'separadas' || o.why === 'no_a_la_vez' || o.why === 'hace_mucho' ? o.why : null };
  });
}

/** What `split_tills` answers: the two as they were, or the one, and it was not taken apart. */
export interface Separadas {
  readonly hecho: boolean;
  readonly cajas: readonly Caja[];
}
export function separadasFrom(v: unknown): Separadas | undefined {
  return leido(() => {
    const o = objeto(v);
    return { hecho: siono(o.split), cajas: lista(o.tills).map(caja) };
  });
}

// ---- what waits on the phone, read back ----

function entero(v: unknown): number {
  exige(typeof v === 'number' && Number.isInteger(v) && v >= 0);
  return v;
}
export const cajaNuevaOf = (v: unknown): CajaNueva | null =>
  leido(() => {
    const c = objeto(v);
    return { id: texto(c.id), lugar: texto(c.lugar), nombre: dicho(c.nombre), fondo: entero(c.fondo) };
  }) ?? null;
export const movimientoNuevoOf = (v: unknown): MovimientoNuevo | null =>
  leido((): MovimientoNuevo => {
    const m = objeto(v);
    exige(m.que === 'entrada' || m.que === 'retiro');
    return { id: texto(m.id), que: m.que, monto: entero(m.monto), porque: texto(m.porque) };
  }) ?? null;
export const conteoNuevoOf = (v: unknown): ConteoNuevo | null =>
  leido(() => {
    const c = objeto(v);
    return { id: texto(c.id), contado: entero(c.contado), cierra: siono(c.cierra), nota: dicho(c.nota) };
  }) ?? null;

// ---- what was charged, and the tills closed (`0126`) ----

/** `0126`'s read: whoever may see what should be in a till. */
export const KITCHEN_SALES = 'kitchen_sales';

export interface SalesArgs {
  readonly p_workspace_id: string;
  readonly p_from: string;
  readonly p_to: string;
  /** `0146`. */
  readonly p_location_id?: string;
}
/** ⚠️ Of every place, it names none: a database from before `0146` has no such argument. */
export const salesArgs = (kitchenId: string, desde: string, hasta: string, lugar: string | null): SalesArgs => ({
  p_workspace_id: kitchenId,
  p_from: desde,
  p_to: hasta,
  ...(lugar === null ? null : { p_location_id: lugar }),
});

/** What one person charged, of one origin and in one way. Centavos; the tips apart, and what was given back beside it. */
export interface Venta {
  readonly quien: string | null;
  /** An order's channel, or `wera` for an *apartado*; the database's word. */
  readonly canal: string;
  readonly metodo: string;
  readonly cobros: number;
  readonly cobrado: number;
  readonly propinas: number;
  readonly devuelto: number;
  readonly propinasDevueltas: number;
}

/** What one place charged, what was given back off. Centavos; the tips apart. */
export interface VentaDeLugar {
  readonly lugar: string;
  readonly cobros: number;
  readonly cobrado: number;
  readonly propinas: number;
}

export interface Ventas {
  /** ⚠️ `null` to a manager the owner does not let see the numbers: she reads the tills alone. */
  readonly ventas: readonly Venta[] | null;
  /** `0146`: the most first. */
  readonly lugares: readonly VentaDeLugar[];
  /** Those closed in those days, the latest first. */
  readonly cajas: readonly Caja[];
}

export function ventasFrom(v: unknown): Ventas | undefined {
  return leido(() => {
    const o = objeto(v);
    return {
      ventas: o.sales === null ? null : lista(o.sales).map((w) => {
        const s = objeto(w);
        return {
          quien: dicho(s.by),
          canal: texto(s.channel),
          metodo: texto(s.method),
          cobros: entero(s.payments),
          cobrado: dinero(s.charged),
          propinas: dinero(s.tips),
          devuelto: dinero(s.refunded),
          propinasDevueltas: dinero(s.refunded_tips),
        };
      }),
      lugares: (o.places == null ? [] : lista(o.places)).map(objeto).map((p) => ({ lugar: texto(p.location_id), cobros: entero(p.payments), cobrado: dinero(p.charged), propinas: dinero(p.tips) })),
      cajas: lista(o.tills).map(caja),
    };
  });
}

/** `0130`'s read, with `kitchen_sales`' arguments: whoever may see the numbers. */
export const KITCHEN_SALES_DETAIL = 'kitchen_sales_detail';

/** When, how many and what, those days. ⚠️ Its days and its hours each come to what `kitchen_sales` says. */
export interface DetalleDeVentas {
  /** Orders and *apartados* charged: paid in parts, one. */
  readonly ventas: number;
  /** Centavos, what was given back off; the tips apart. Only the days with something. */
  readonly dias: readonly { readonly dia: string; readonly cobrado: number; readonly propinas: number; readonly ventas: number }[];
  /** The kitchen's hour, 0 to 23. */
  readonly horas: readonly { readonly hora: number; readonly cobrado: number; readonly ventas: number }[];
  /** Those days' orders she charged for delivering, and how much. ⚠️ What was asked for, paid or not; `null`, none or not said. */
  readonly envios?: { readonly pedidos: number; readonly monto: number } | null;
  /** The most sold first, in pieces; `id` is `null` for what is not in her menu. */
  readonly platillos: readonly { readonly id: string | null; readonly nombre: string; readonly cuantos: number }[];
}

export function detalleDeVentasFrom(v: unknown): DetalleDeVentas | undefined {
  return leido(() => {
    const o = objeto(v);
    // ⚠️ `0152`'s: absent from an answer older than it.
    const llevado = o.delivery === undefined || o.delivery === null ? null : objeto(o.delivery);
    return {
      ventas: entero(o.sales),
      envios: llevado === null || entero(llevado.orders) === 0 ? null : { pedidos: entero(llevado.orders), monto: dinero(llevado.fees) },
      dias: lista(o.days).map(objeto).map((d) => {
        exige(typeof d.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.day));
        return { dia: d.day, cobrado: dinero(d.charged), propinas: dinero(d.tips), ventas: entero(d.sales) };
      }),
      horas: lista(o.hours).map(objeto).map((h) => {
        const hora = entero(h.hour);
        exige(hora < 24);
        return { hora, cobrado: dinero(h.charged), ventas: entero(h.sales) };
      }),
      platillos: lista(o.dishes).map(objeto).map((p) => {
        const cuantos = typeof p.quantity === 'string' ? Number(p.quantity) : NaN;
        exige(Number.isFinite(cuantos) && cuantos > 0);
        return { id: dicho(p.dish_id), nombre: texto(p.name), cuantos };
      }),
    };
  });
}

/** ⚠️ Not under `CAJA_KEY`: read each time, as `ventasKey`. */
export const detalleDeVentasKey = (userId: string | null, kitchenId: string | null, desde: string, hasta: string, lugar: string | null) => ['cocina', 'detalle-de-ventas', userId, kitchenId, desde, hasta, lugar] as const;

export const TILL_SHEET = 'till_sheet';

export interface SheetArgs {
  readonly p_workspace_id: string;
  readonly p_till_id: string;
}
export const sheetArgs = (kitchenId: string, caja: string): SheetArgs => ({ p_workspace_id: kitchenId, p_till_id: caja });

/** What was charged in one way, or by one person: centavos, the tips apart, and what was given back (its tips in it). */
export interface Cobrado {
  readonly cobrado: number;
  readonly propinas: number;
  readonly devuelto: number;
}

/** A till's sheet (`0126`'s `till_sheet`), without what `my_tills` already says of it. */
export interface HojaDeCaja {
  readonly efectivo: Cobrado;
  /** By card, transfer or an app at that place while it was open. ⚠️ Never in the drawer. */
  readonly otras: readonly (Cobrado & { readonly metodo: string })[];
  /** Cash charged there meanwhile that went to no till. */
  readonly sinCaja: number;
  /** Another till was open there meanwhile, so what is not cash is of both. */
  readonly compartida: boolean;
  readonly personas: readonly (Cobrado & { readonly quien: string | null })[];
}

const cobrado = (o: Record<string, unknown>): Cobrado => ({ cobrado: dinero(o.charged), propinas: dinero(o.tips), devuelto: dinero(o.refunded) });

export function hojaDeCajaFrom(v: unknown): HojaDeCaja | undefined {
  return leido(() => {
    const o = objeto(v);
    return {
      efectivo: cobrado(objeto(o.cash)),
      otras: lista(o.others).map(objeto).map((m) => ({ metodo: texto(m.method), ...cobrado(m) })),
      sinCaja: dinero(o.outside),
      compartida: o.shared === true,
      personas: lista(o.people).map(objeto).map((p) => ({ quien: dicho(p.name), ...cobrado(p) })),
    };
  });
}
export const hojaDeCajaKey = (userId: string | null, kitchenId: string | null, caja: string) => ['cocina', 'hoja-de-caja', userId, kitchenId, caja] as const;

export const juntasKey = (userId: string | null, kitchenId: string | null, una: string, otra: string, fondo: number) => ['cocina', 'juntar-cajas', userId, kitchenId, una, otra, fondo] as const;

/** ⚠️ Not under `CAJA_KEY`, which the phone keeps: this names people. */
export const ventasKey = (userId: string | null, kitchenId: string | null, desde: string, hasta: string, lugar: string | null) => ['cocina', 'ventas', userId, kitchenId, desde, hasta, lugar] as const;

export const CAJA_KEY = ['cocina', 'caja'] as const;

/** As the database says them to whoever neither works a till nor may see what should be in it: which they are, and no money. */
export const soloCuales = (cajas: Cajas): Cajas => ({
  ...cajas,
  sinCaja: null,
  sinCajaPorLugar: null,
  cajas: cajas.cajas.map((c) => ({ ...c, fondo: null, abrio: null, movimientos: [], conteos: [], debe: null, juntas: [] })),
});

/** Card 151: what whoever ran the kitchen could see of them, put away when she leaves the kitchen's device. The next read says it again to who may. */
export function sinLoQueDebe(cajas: Cajas): Cajas {
  return {
    ...cajas,
    sinCaja: null,
    sinCajaPorLugar: null,
    cajas: cajas.cajas.map((c) => ({ ...c, debe: null, conteos: c.conteos.map((k) => ({ ...k, debia: null, diferencia: null, tarde: null })) })),
  };
}

export function cajaKey(userId: string | null, kitchenId: string | null): readonly unknown[] {
  return [...CAJA_KEY, userId ?? '', kitchenId ?? ''];
}
