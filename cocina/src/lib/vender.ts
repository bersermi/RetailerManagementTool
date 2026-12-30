import { LO_MAS } from '@/api/caja';
import { pesosText } from '@/api/listing';
import { totalDeRenglon, type AppDeReparto, type EnvioNuevo, type MesaDePedido, type Metodo, type PagoNuevo, type PedidoNuevo, type RenglonNuevo } from '@/api/pedidos';
import type { Promo } from '@/api/promos';
import type { Grupo, Opcion, Platillo, Platillos, Tamano } from '@/api/platillos';
import type { DePedido } from '@/lib/dividir';
import { diaConMes } from '@/format/dia';
import { formatMXN } from '@/format/mxn';
import { hoyDe, porqueNoHay } from '@/lib/agotados';
import { SIN_DECIR, envioDe, type Domicilio, type EnvioDicho, type Llevar } from '@/lib/domicilio';
import { cuenta, lasQueQuedan, type PromoPuesta } from '@/lib/promos';
import { ES } from '@/strings';

// ============================================================================
// *VENDER*, PURE: what can be sold now, the order being made, and what is charged for it. Cards 140, 141 and 143
// of the board. `test/vender.test.ts` pins it.
//
// ⚠️ A LINE KEEPS THE NAME AND THE PRICE SHE SAW: her menu may change while she sells, the order does not.
// ⚠️ MONEY IS CENTAVOS, never a float.
// ============================================================================

/** The order being made: its lines alone, until she says how it goes. */
export type Carro = readonly RenglonNuevo[];

// ---- what can be sold ----

/** Something that is not in her menu: its name and its price alone. */
export function renglonSuelto(id: string, nombre: string, precio: number, cantidad: number): RenglonNuevo {
  return { id, platillo: null, tamanoId: null, nombre: nombre.trim(), tamano: null, precio, cantidad, nota: null, elecciones: [] };
}

/** Why it cannot be sold now: there is none today, or not at this hour or day. ⚠️ `servicio.dish_sellable`'s rule. */
export function porqueNoSeVende(menu: Platillos, p: Platillo, ahora: Date): 'hoy' | 'hora' | null {
  if (porqueNoHay(menu, p, hoyDe(menu, ahora)) !== null) return 'hoy';
  const dia = ahora.getDay() === 0 ? 7 : ahora.getDay();
  if (p.dias !== null && !p.dias.includes(dia)) return 'hora';
  const minuto = ahora.getHours() * 60 + ahora.getMinutes();
  return p.desde !== null && p.hasta !== null && (minuto < p.desde || minuto >= p.hasta) ? 'hora' : null;
}

const llano = (x: string) => x.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es');

/** Up to this many dishes are seen at a glance: no search and no parts over them. */
export const SIN_BUSCADOR = 8;

/** Her dishes on sale, by one part (`null`: all; `''`: those with none) and by what she typed, accents aside. */
export function losQueVende(menu: Platillos, parte: string | null, busca: string): readonly Platillo[] {
  const que = llano(busca.trim());
  return menu.platillos.filter((p) => p.activo && (que !== '' ? llano(p.nombre).includes(que) : parte === null || (p.categoria ?? '') === parte));
}

/** Its lists of options, in order, only those with something to choose. */
export function gruposDe(menu: Platillos, p: Platillo): readonly Grupo[] {
  return p.grupos.flatMap((id) => menu.grupos.filter((g) => g.id === id && g.opciones.length > 0));
}

/** Nothing to ask: one tap sells it. */
export function seVendeDeUnToque(menu: Platillos, p: Platillo): boolean {
  return p.tamanos.length === 0 && gruposDe(menu, p).length === 0;
}

// ---- one dish, as she chooses it ----

export interface Eleccion {
  readonly tamano: string | null;
  /** The options taken, by the id of their list. */
  readonly opciones: Readonly<Record<string, readonly string[]>>;
  readonly cantidad: number;
  readonly nota: string;
}

/** ⚠️ The first size there is stands chosen; an option never does: who asked for mole is asked. */
export function eleccionNueva(p: Platillo, hoy: string): Eleccion {
  return { tamano: p.tamanos.find((t) => t.noHay !== hoy)?.id ?? null, opciones: {}, cantidad: 1, nota: '' };
}

/** Her tap on an option: the only one of its list, or one more while they fit, or off again. */
export function conOpcion(e: Eleccion, g: Grupo, opcion: string): Eleccion {
  const suyas = e.opciones[g.id] ?? [];
  const quedan = suyas.includes(opcion) ? suyas.filter((x) => x !== opcion) : g.maximo === 1 ? [opcion] : g.maximo !== null && suyas.length >= g.maximo ? suyas : [...suyas, opcion];
  return { ...e, opciones: { ...e.opciones, [g.id]: quedan } };
}

/** The first list still to choose from, or `null`: it can be added. */
export function faltaElegir(grupos: readonly Grupo[], e: Eleccion): Grupo | null {
  return grupos.find((g) => (e.opciones[g.id]?.length ?? 0) < g.minimo) ?? null;
}

/** How a line was chosen, to choose it again: what her menu no longer has is left out. */
export function eleccionDe(menu: Platillos, p: Platillo, r: RenglonNuevo): Eleccion {
  const opciones = Object.fromEntries(gruposDe(menu, p).map((g) => [g.id, g.opciones.filter((o) => r.elecciones.some((e) => e.opcion === o.id)).map((o) => o.id)]));
  return { tamano: p.tamanos.some((t) => t.id === r.tamanoId) ? r.tamanoId : (p.tamanos[0]?.id ?? null), opciones, cantidad: r.cantidad, nota: r.nota ?? '' };
}

/** The line it makes. */
export function renglonDe(menu: Platillos, p: Platillo, e: Eleccion, id: string): RenglonNuevo {
  const tamano: Tamano | undefined = p.tamanos.find((t) => t.id === e.tamano);
  const nota = e.nota.trim();
  return {
    id,
    platillo: p.id,
    tamanoId: tamano?.id ?? null,
    nombre: p.nombre,
    tamano: tamano?.nombre ?? null,
    precio: tamano?.precio ?? p.precio ?? 0,
    cantidad: e.cantidad,
    nota: nota === '' ? null : nota,
    elecciones: gruposDe(menu, p).flatMap((g) =>
      g.opciones.filter((o: Opcion) => e.opciones[g.id]?.includes(o.id)).map((o) => ({ opcion: o.id, grupo: g.nombre, nombre: o.nombre, extra: o.extra })),
    ),
  };
}

// ---- the order being made ----

const igual = (r: RenglonNuevo): string => JSON.stringify([r.platillo, r.tamanoId, r.nombre, r.precio, r.nota, r.elecciones]);
/** The most of one line, as the database takes it (`0114`). */
export const CABEN = 999;

/** One more line, or more of the one that asks for the very same. */
export function agregar(carro: Carro, r: RenglonNuevo): Carro {
  const mismo = carro.find((x) => igual(x) === igual(r));
  if (mismo === undefined) return [...carro, r];
  return carro.map((x) => (x === mismo ? { ...x, cantidad: Math.min(CABEN, x.cantidad + r.cantidad) } : x));
}

/** The line she changed, in its place. */
export function cambiar(carro: Carro, r: RenglonNuevo): Carro {
  return carro.map((x) => (x.id === r.id ? r : x));
}

/** One more or one less of a line; at none it goes. */
export function sumar(carro: Carro, id: string, cuantos: number): Carro {
  return carro.map((r) => (r.id === id ? { ...r, cantidad: Math.min(CABEN, r.cantidad + cuantos) } : r)).filter((r) => r.cantidad > 0);
}

export const totalDe = (carro: Carro): number => carro.reduce((suma, r) => suma + totalDeRenglon(r), 0);
export const cuantosVan = (carro: Carro): number => carro.reduce((suma, r) => suma + r.cantidad, 0);
export const cuantosDe = (carro: Carro, platillo: string): number => cuantosVan(carro.filter((r) => r.platillo === platillo));

// ---- how it goes ----

/** *Para llevar*, *Comer aquí*, *Por teléfono*, *A domicilio* (card 214: her own, only while she uses it), *App de reparto* (card E2-12). */
export const TIPOS_DE_VENTA = ['llevar', 'aqui', 'telefono', 'domicilio', 'app'] as const;
export type TipoDeVenta = (typeof TIPOS_DE_VENTA)[number];
/** Whoever asked is not here: it has an hour, and it is paid when they get it. */
export const esDeLejos = (t: TipoDeVenta): boolean => t === 'telefono' || t === 'domicilio';

/** An amount off: a part of what it comes to, or centavos of her own. */
export interface Descuento {
  readonly cuanto: { readonly porciento: number } | { readonly centavos: number };
  readonly porque: string;
}

/** The parts she is offered, in hundredths; all of it is *Cortesía*. */
export const DESCUENTOS = [10, 20, 50] as const;

/** ⚠️ In whole pesos, as a tip; never more than there is. */
export function descuentoDe(subtotal: number, d: Pick<Descuento, 'cuanto'>): number {
  const suyo = 'centavos' in d.cuanto ? d.cuanto.centavos : d.cuanto.porciento === 100 ? subtotal : propinaDe(subtotal, d.cuanto.porciento);
  return Math.min(subtotal, suyo);
}

export interface ComoVa {
  readonly tipo: TipoDeVenta;
  /** Which one it came by, when it came by an app; `null`, not said yet. */
  readonly app: AppDeReparto | null;
  readonly nombre: string;
  /** When it is for, by telephone or delivered; `null`, as soon as it is ready. */
  readonly paraLas: Date | null;
  readonly descuento: Descuento | null;
  /** The promotion she chose, `null` none; not said, the one that takes the most off. */
  readonly promo?: string | null;
  /** What she said of its delivery, when it is delivered. */
  readonly llevar?: Llevar;
}
export const COMO_VA: ComoVa = { tipo: 'llevar', app: null, nombre: '', paraLas: null, descuento: null };

/** What it comes to, and what is taken off on the way. Centavos. */
export interface Cuentas {
  readonly subtotal: number;
  /** Those that take something off now, the most first, to choose among. */
  readonly promos: readonly PromoPuesta[];
  readonly promo: PromoPuesta | null;
  /** ⚠️ There is one, and it does not go because an app took the order: she is told, or the total goes up with no reason. */
  readonly sinPromo: boolean;
  /** Hers by hand, counted over what the promotion leaves. */
  readonly descuento: number;
  /** What the dishes come to with all that off: what a delivery is counted on. */
  readonly platillos: number;
  /** `null`: she is not delivering it. */
  readonly envio: EnvioDicho | null;
  readonly total: number;
}

/**
 * ⚠️ ONE PROMOTION AT MOST, and none on an app's order: the app gives its own. One she chose and no longer takes
 * anything off gives way to the best there is.
 */
export function cuentasDe(carro: Carro, como: Pick<ComoVa, 'descuento' | 'promo' | 'tipo' | 'llevar'>, suyas: readonly Promo[], en: Date, tarifa?: Domicilio): Cuentas {
  const subtotal = totalDe(carro);
  const irian = lasQueQuedan(suyas, carro.map((r) => ({ ...r, total: totalDeRenglon(r) })), en);
  const promos = como.tipo === 'app' ? [] : irian;
  const promo = como.promo === null ? null : (promos.find((x) => x.promo.id === como.promo) ?? promos[0] ?? null);
  const queda = subtotal - (promo?.quita ?? 0);
  const descuento = como.descuento === null ? 0 : descuentoDe(queda, como.descuento);
  const platillos = queda - descuento;
  const envio = como.tipo === 'domicilio' ? envioDe(tarifa, como.llevar ?? SIN_DECIR, platillos) : null;
  return { subtotal, promos, promo, descuento, platillos, envio, total: platillos + (envio?.costo ?? 0), sinPromo: irian.length > promos.length };
}

/** The lines, those that count for a promotion marked. */
export function enPromo(carro: Carro, promo: Promo, en: Date): Carro {
  return carro.map((r) => (cuenta(promo, r.platillo, en) ? { ...r, enPromo: true } : r));
}

export function pedidoDe(carro: Carro, como: ComoVa, con: { readonly id: string; readonly folio: string | null; readonly en: Date; readonly promo?: Promo | null; readonly mesa?: MesaDePedido | null; readonly lugar?: string | null; readonly envio?: EnvioNuevo | null }): PedidoNuevo {
  const nombre = como.nombre.trim();
  return {
    id: con.id,
    folio: con.folio,
    canal: con.mesa ? 'mesa' : esDeLejos(como.tipo) ? 'telefono' : como.tipo === 'app' && como.app !== null ? como.app : 'mostrador',
    comer: con.mesa || como.tipo === 'aqui' ? 'aqui' : como.tipo === 'app' || como.tipo === 'domicilio' ? 'domicilio' : 'llevar',
    nombre: nombre === '' ? null : nombre,
    nota: null,
    paraLas: esDeLejos(como.tipo) && como.paraLas !== null ? como.paraLas.toISOString() : null,
    en: con.en.toISOString(),
    ...(con.mesa ? { mesa: con.mesa } : null),
    ...(!con.mesa && como.tipo === 'domicilio' && con.envio ? { envio: con.envio } : null),
    ...(con.lugar ? { lugar: con.lugar } : null),
    ...(con.promo
      ? { renglones: enPromo(carro, con.promo, con.en), promo: { id: con.promo.id, nombre: con.promo.nombre, regla: { tipo: con.promo.tipo, valor: con.promo.valor } } }
      : { renglones: carro }),
  };
}

/**
 * Whether what is charged whole now is handed over with it, and leaves *Por entregar* by itself: eaten or taken away there and then, in a
 * kitchen with no *Comandas*. ⚠️ By telephone, by an app, or with a name to call, it is cooked after it is charged: that list is how she knows.
 */
export const seEntregaAlCobrar = (como: Pick<ComoVa, 'tipo' | 'nombre'>, usaComandas: boolean): boolean =>
  !usaComandas && (como.tipo === 'llevar' || como.tipo === 'aqui') && como.nombre.trim() === '';

/** The hour she turned the wheels to: today's, or tomorrow's when today's is past. */
export function aLas(hora: number, minuto: number, ahora: Date): Date {
  const at = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate(), hora, minuto);
  return at.getTime() >= ahora.getTime() - 60_000 ? at : new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + 1, hora, minuto);
}

/** How far ahead an order may be asked for: a rosca, a cake or a weekend's bread is ordered days before. */
export const DIAS_ADELANTE = 60;

/** How many days from `ahora` that moment is, by the calendar: 0 today, 1 tomorrow. */
export function aCuantosDias(at: Date, ahora: Date): number {
  return Math.round((Date.UTC(at.getFullYear(), at.getMonth(), at.getDate()) - Date.UTC(ahora.getFullYear(), ahora.getMonth(), ahora.getDate())) / 86_400_000);
}

/** The day and the hour she turned the wheels to. ⚠️ Today at an hour already past is tomorrow, as it always was (`aLas`). */
export function elDiaALas(dias: number, hora: number, minuto: number, ahora: Date): Date {
  if (dias === 0) return aLas(hora, minuto, ahora);
  return new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + dias, hora, minuto);
}

/** The days she may turn to: *Hoy*, *Mañana*, *Mié 6 de enero*. */
export function diasParaElegir(ahora: Date): readonly string[] {
  return Array.from({ length: DIAS_ADELANTE + 1 }, (_, n) =>
    n === 0 ? ES.fechas.hoy : n === 1 ? ES.fechas.manana : diaConMes(new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + n)),
  );
}

/** What she typed as how many, or `null`: nothing yet, or not a number of things. ⚠️ Past what fits, what fits. */
export function cuantosDice(escrito: string): number | null {
  if (!/^\d{1,6}$/.test(escrito)) return null;
  const n = Number(escrito);
  return n === 0 ? null : Math.min(CABEN, n);
}

// ---- charging ----

/** The tips she is offered, over what is owed. */
export const PROPINAS = [0, 10, 15] as const;
export const propinaDe = (debe: number, porciento: number): number => Math.round((debe * porciento) / 10_000) * 100;

const BILLETES = [2_000, 5_000, 10_000, 20_000, 50_000, 100_000] as const;

/** What she may be handed for an amount, one tap each: the next bills that cover it, at most three. Exact cash is no tap at all. */
export function billetesPara(monto: number): readonly number[] {
  const cubren = BILLETES.flatMap((b) => [b, Math.ceil(monto / b) * b]).filter((x) => x > monto && x <= LO_MAS && x <= Math.max(100_000, monto + 100_000));
  return [...new Set(cubren)].sort((a, b) => a - b).slice(0, 3);
}

/** What is chosen while she charges. Centavos. */
export interface Cobrando {
  readonly metodo: Metodo;
  /** The cash handed; `null`, exact. */
  readonly recibido: number | null;
  /** One of `PROPINAS`, or an amount of its own. */
  readonly propina: number | { readonly centavos: number };
  /** Only this much of what is owed; `null`, all of it. */
  readonly parte: number | null;
}

/** What it comes to; `cambio` is `null` while the cash does not cover it, and `falta` says by how much. */
export function cobroDe(debe: number, c: Cobrando): { readonly monto: number; readonly propina: number; readonly total: number; readonly cambio: number | null; readonly falta: number } {
  const monto = c.parte ?? debe;
  const propina = typeof c.propina === 'number' ? propinaDe(monto, c.propina) : c.propina.centavos;
  const total = monto + propina;
  const queda = c.metodo !== 'efectivo' || c.recibido === null ? 0 : c.recibido - total;
  return { monto, propina, total, cambio: queda < 0 ? null : queda, falta: Math.max(0, -queda) };
}

/**
 * Why it cannot be charged as it stands, in words, or `null`. `escrito`: what she typed and is no figure, and `sinCaja`, that no till is said for the cash.
 * ⚠️ THE DATABASE TAKES UP TO `LO_MAS` IN EACH AMOUNT, the tip and what she was handed too: past it the charge would never be kept.
 */
export function noSeCobra(debe: number, c: Cobrando, escrito: { readonly parteMal: boolean; readonly montoMal: boolean; readonly sinCaja: boolean }): string | null {
  if (escrito.sinCaja && c.metodo === 'efectivo') return ES.cobrar.faltaCualCaja;
  const tope = Math.min(debe, LO_MAS);
  if (escrito.parteMal || (c.parte !== null && c.parte > tope)) return ES.cobrar.parteMal(formatMXN(tope));
  if (escrito.montoMal) return ES.cobrar.monto;
  const { monto, propina, cambio, falta } = cobroDe(debe, c);
  if (monto > LO_MAS) return ES.cobrar.enPartes(formatMXN(LO_MAS));
  if (propina > LO_MAS || (c.metodo === 'efectivo' && c.recibido !== null && c.recibido > LO_MAS)) return ES.cobrar.hasta(formatMXN(LO_MAS));
  return cambio === null ? ES.cobrar.faltan(formatMXN(falta)) : null;
}

/** *Cobrado $60 · Cambio $40*. */
export const cobradoTexto = (pago: Pick<PagoNuevo, 'monto' | 'propina'>, cambio: number): string =>
  [ES.vender.quedoCobrado(formatMXN(pago.monto + pago.propina)), ...(cambio > 0 ? [`${ES.cobrar.cambio} ${formatMXN(cambio)}`] : [])].join(' · ');

/**
 * What stands in *Otra cantidad*, or `null` while it is one of the taps. ⚠️ What she was handed stays when a tip or a part moves
 * the total: a bill no longer offered for it is written there, never dropped.
 */
export function otraCantidadDe(escrita: string | null, recibido: number | null, total: number): string | null {
  if (escrita !== null) return escrita;
  return recibido === null || billetesPara(total).includes(recibido) ? null : pesosText(recibido);
}

/**
 * One payment over what several orders owe, the oldest first: each is paid on its own, so each can be given back on its
 * own (`0134`). ⚠️ To the centavo: the parts are the whole. The tip, and what the bill had over, go with the last.
 * `de`: split by dish, what is paid of each and the lines it covers (`@/lib/dividir`).
 */
export function repartir(pago: PagoNuevo, pedidos: readonly { readonly id: string; readonly debe: number }[], id: () => string, de: readonly DePedido[] | null = null): readonly { readonly pedido: string; readonly pago: PagoNuevo }[] {
  const partes: { pedido: string; monto: number; lineas?: DePedido['lineas'] }[] = de === null ? [] : [...de];
  let queda = de === null ? pago.monto : 0;
  for (const p of pedidos) {
    const monto = Math.min(queda, Math.max(p.debe, 0));
    if (monto === 0) continue;
    partes.push({ pedido: p.id, monto });
    queda -= monto;
  }
  return partes.map(({ pedido, monto, lineas }, i) => {
    const ultima = i === partes.length - 1;
    const antes = partes.slice(0, i).reduce((n, x) => n + x.monto, 0);
    return {
      pedido,
      pago: { id: i === 0 ? pago.id : id(), metodo: pago.metodo, monto, propina: ultima ? pago.propina : 0, recibido: pago.recibido === null ? null : ultima ? pago.recibido - antes : monto, ...(lineas === undefined ? null : { lineas }) },
    };
  });
}
