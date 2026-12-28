import type { Caja, Cobrado, DetalleDeVentas, HojaDeCaja, Venta, VentaDeLugar } from '@/api/caja';
import type { Platillo } from '@/api/platillos';
import { formatMXN } from '@/format/mxn';
import { cierreDe, juntaTexto } from '@/lib/caja';
import { fecha, canalTexto } from '@/lib/pedidos';
import type { Renglon } from '@/lib/ticket';
import { clockOf } from '@/lib/ventana';
import { ES } from '@/strings';

// ============================================================================
// *VENTAS Y CORTES*, PURE: what was charged added up one way and another, and a closed till as a sheet to send. Card
// wera-mx/pendientes E3-11, on `0126` (`@/api/caja`). `test/ventas.test.ts` pins it.
//
// ⚠️ EVERY WAY OF ADDING IT UP COMES TO THE SAME: what was given back is off all of them, and a tip is in none.
// ============================================================================

export interface Parte {
  readonly nombre: string;
  /** Centavos, what was given back taken off; its tips apart. */
  readonly monto: number;
  readonly propina: number;
  readonly cobros: number;
}

const montoDe = (v: Venta): number => v.cobrado - v.devuelto;
const propinaDe = (v: Venta): number => v.propinas - v.propinasDevueltas;
const suma = (ventas: readonly Venta[], de: (v: Venta) => number): number => ventas.reduce((n, v) => n + de(v), 0);

export function totalDeVentas(ventas: readonly Venta[]): { readonly monto: number; readonly propina: number; readonly devuelto: number } {
  return { monto: suma(ventas, montoDe), propina: suma(ventas, propinaDe), devuelto: suma(ventas, (v) => v.devuelto) };
}

/** Why the charges are not as many as the sales, or nothing when they are: one paid in parts, one cancelled and given back. */
export const notaDeCobros = (ventas: readonly Venta[], hubo: number): string | undefined => (suma(ventas, (v) => v.cobros) === hubo ? undefined : ES.ventas.cobrosNota);

/** Added up by one thing they have, the most first. */
function por(ventas: readonly Venta[], nombre: (v: Venta) => string): readonly Parte[] {
  const partes = new Map<string, Venta[]>();
  for (const v of ventas) partes.set(nombre(v), [...(partes.get(nombre(v)) ?? []), v]);
  return [...partes].map(([n, suyas]) => ({ nombre: n, monto: suma(suyas, montoDe), propina: suma(suyas, propinaDe), cobros: suma(suyas, (v) => v.cobros) })).sort((a, b) => b.monto - a.monto);
}

const metodoTexto = (metodo: string): string => (ES.cobrar.metodo as Readonly<Record<string, string>>)[metodo] ?? ES.cobrar.otroMetodo;

/** ⚠️ What a delivery's app charged is a line of its own, never in *Efectivo*. */
export const porMetodo = (ventas: readonly Venta[]): readonly Parte[] => por(ventas, (v) => metodoTexto(v.metodo));
export const porCanal = (ventas: readonly Venta[]): readonly Parte[] => por(ventas, (v) => canalTexto(v.canal));
export const porPersona = (ventas: readonly Venta[]): readonly Parte[] => por(ventas, (v) => v.quien ?? ES.historial.sinNombre);
/** Card 228: each place's, by its name; none when she reads one alone. */
export const porSucursal = (lugares: readonly VentaDeLugar[], nombre: (lugar: string) => string | null): readonly Parte[] =>
  lugares.length < 2 ? [] : lugares.map((l) => ({ nombre: nombre(l.lugar) ?? ES.sucursales.otra, monto: l.cobrado, propina: l.propinas, cobros: l.cobros }));

/** What a sale came to on average, in centavos; `null` with none. */
export const promedio = (monto: number, ventas: number): number | null => (ventas === 0 || monto <= 0 ? null : Math.round(monto / ventas));

/** `2026-12-19` on the phone's calendar. */
const delDia = (dia: string): Date => new Date(Number(dia.slice(0, 4)), Number(dia.slice(5, 7)) - 1, Number(dia.slice(8, 10)));

/** *Vie 19*. */
export const diaCorto = (dia: string): string => ES.fechas.dia(ES.fechas.dias[delDia(dia).getDay()] ?? '', delDia(dia).getDate());
/** *De 14:00 a 15:00*. */
export const horaTexto = (hora: number): string => ES.ventas.deHoraAHora(`${hora}:00`, `${(hora + 1) % 24}:00`);

/** A day or an hour: what was charged, how many sales, and how long its bar is beside the largest. */
export interface Tramo {
  readonly nombre: string;
  readonly monto: number;
  readonly propina: number;
  readonly ventas: number;
  /** 0 to 1. */
  readonly parte: number;
}

function tramos<T extends { readonly cobrado: number; readonly ventas: number; readonly propinas?: number }>(de: readonly T[], nombre: (t: T) => string): readonly Tramo[] {
  const mayor = Math.max(1, ...de.map((t) => t.cobrado));
  return de.map((t) => ({ nombre: nombre(t), monto: t.cobrado, propina: t.propinas ?? 0, ventas: t.ventas, parte: Math.max(0, t.cobrado) / mayor }));
}

/** In order, and only the days and the hours with something charged. */
export const porDias = (d: DetalleDeVentas): readonly Tramo[] => tramos(d.dias, (x) => diaCorto(x.dia));
export const porHoras = (d: DetalleDeVentas): readonly Tramo[] => tramos(d.horas, (x) => horaTexto(x.hora));

/** The strongest: `null` where there is nothing to compare it with. The first of two alike. */
export function elMasFuerte(de: readonly Tramo[]): Tramo | null {
  if (de.length < 2) return null;
  return de.reduce((mejor, t) => (t.monto > mejor.monto ? t : mejor));
}

export interface Vendido {
  readonly nombre: string;
  readonly cuantos: number;
}

/** How many days there are from one to another, both counted. */
export const diasEntre = (desde: string, hasta: string): number => Math.round((delDia(hasta).getTime() - delDia(desde).getTime()) / 86_400_000) + 1;

/** How many of each list are said before she asks for the rest. */
export const DE_ENTRADA = 5;

/**
 * What sells least OF HER MENU: what is in it today and was sold the least those days, nothing at all first. ⚠️ Not of less than a week, when most of a menu
 * would be here; nor what is already among the most sold.
 */
export function loQueMenosSeVende(d: DetalleDeVentas, menu: readonly Pick<Platillo, 'id' | 'nombre' | 'activo'>[] | undefined, dias: number): readonly Vendido[] {
  if (menu === undefined || dias < 7) return [];
  const llano = (nombre: string): string => nombre.trim().toLocaleLowerCase('es');
  const masVendidos = d.platillos.slice(0, DE_ENTRADA);
  return menu
    .filter((p) => p.activo)
    .map((p) => ({ p, v: d.platillos.find((x) => x.id === p.id || llano(x.nombre) === llano(p.nombre)) }))
    .filter(({ v }) => v === undefined || !masVendidos.includes(v))
    .map(({ p, v }) => ({ nombre: p.nombre, cuantos: v?.cuantos ?? 0 }))
    .sort((a, b) => a.cuantos - b.cuantos)
    .slice(0, DE_ENTRADA);
}

/** A till open past midnight: which days it was open, so that nobody looks for its cash in one of them. `null` for one of a single day. */
export function cruzoDeDia(caja: Caja): string | null {
  if (caja.cerradaEn === null || fecha(caja.abiertaEn) === fecha(caja.cerradaEn)) return null;
  return ES.ventas.deDosDias(diaCorto(fecha(caja.abiertaEn)), diaCorto(fecha(caja.cerradaEn)));
}

/** What came in, its tips with it and what was given back off it: as the cash of a sheet is said. */
const entro = (c: Cobrado): number => c.cobrado + c.propinas - c.devuelto;

export interface LineaDeCorte {
  readonly texto: string;
  readonly monto: number;
}

/**
 * What was charged there besides the cash of the till, and who charged. ⚠️ THE TWO COME TO THE SAME: what each one charged is the till's cash and
 * the other ways together. Who charged is said only when it was more than one.
 */
export function restoDelCorte(h: HojaDeCaja): { readonly otras: readonly LineaDeCorte[]; readonly personas: readonly LineaDeCorte[]; readonly nota: string | null } {
  const otras = h.otras.map((o) => ({ texto: metodoTexto(o.metodo), monto: entro(o) }));
  return {
    otras: h.sinCaja === 0 ? otras : [...otras, { texto: ES.ventas.sinCaja, monto: h.sinCaja }],
    personas: h.personas.length < 2 ? [] : h.personas.map((p) => ({ texto: p.quien ?? ES.historial.sinNombre, monto: entro(p) })),
    nota: h.compartida && otras.length > 0 ? ES.ventas.otraAbierta : null,
  };
}

export const conSigno = (monto: number): string => (monto < 0 ? `−${formatMXN(-monto)}` : formatMXN(monto));

/**
 * A closed till as a sheet, or `null` when the database did not say what should have been there. ⚠️ THE CASH CHARGED, its tips with it, IS WHAT IS LEFT once the
 * float and what was moved are taken off what should have been there, so the sheet always adds up, and a refund is already off it.
 */
export function corteDe(cocina: string, caja: Caja, hoja: HojaDeCaja, sucursal: string | null = null): readonly Renglon[] | null {
  const cierre = cierreDe(caja);
  if (cierre === null || cierre.debia === null || cierre.diferencia === null || caja.fondo === null) return null;
  const t = ES.ventas;
  const movidos = caja.movimientos.filter((m) => m.en.getTime() <= cierre.en.getTime());
  const resto = restoDelCorte(hoja);
  const parte = (titulo: string, lineas: readonly LineaDeCorte[]): readonly Renglon[] =>
    lineas.length === 0 ? [] : [{ k: 'raya' }, { k: 'centro', texto: titulo }, ...lineas.map((l): Renglon => ({ k: 'chica', texto: l.texto, monto: conSigno(l.monto) }))];
  const vendido = cierre.debia - caja.fondo - movidos.reduce((n, m) => n + (m.que === 'entrada' ? m.monto : -m.monto), 0);
  const dia = (d: Date): string => ES.fechas.delAnio(ES.fechas.delMes(d.getDate(), ES.fechas.meses[d.getMonth()] ?? ''), d.getFullYear());
  const [abrio, cerro] = [caja.abiertaEn, cierre.en];
  return [
    { k: 'titulo', texto: cocina },
    { k: 'centro', texto: caja.nombre === ES.caja.titulo ? t.corte : `${t.corte} · ${caja.nombre}` },
    ...(sucursal === null ? [] : [{ k: 'centro' as const, texto: sucursal }]),
    { k: 'centro', texto: fecha(abrio) === fecha(cerro) ? `${dia(cerro)}, ${clockOf(abrio)} a ${clockOf(cerro)}` : `${dia(abrio)}, ${clockOf(abrio)} a ${dia(cerro)}, ${clockOf(cerro)}` },
    ...(cierre.quien === null ? [] : [{ k: 'centro' as const, texto: t.cerro(cierre.quien) }]),
    // ⚠️ Whoever gets the picture is told that it was two, by whom and when. Its own day is over it: read tomorrow, *hoy* would be another.
    ...caja.juntas.flatMap((j) => juntaTexto(j, (en) => (fecha(en) === fecha(cerro) ? ES.caja.aLas(clockOf(en)) : `${dia(en)}, ${clockOf(en)}`)).map((texto): Renglon => ({ k: 'centro', texto }))),
    { k: 'raya' },
    { k: 'chica', texto: t.empezo, monto: formatMXN(caja.fondo) },
    { k: 'chica', texto: t.enEfectivo, monto: conSigno(vendido) },
    ...movidos.map((m): Renglon => ({ k: 'chica', texto: `${m.que === 'entrada' ? ES.caja.entro : ES.caja.salio} · ${m.porque}`, monto: conSigno(m.que === 'entrada' ? m.monto : -m.monto) })),
    { k: 'raya' },
    { k: 'fila', texto: t.debia, monto: conSigno(cierre.debia) },
    { k: 'fila', texto: t.contado, monto: formatMXN(cierre.contado) },
    { k: 'total', texto: cierre.diferencia === 0 ? t.diferencia.cuadra : cierre.diferencia < 0 ? t.diferencia.faltan : t.diferencia.sobran, monto: formatMXN(Math.abs(cierre.diferencia)) },
    ...caja.conteos.filter((c) => c.cerroLaOtra).map((c): Renglon => ({ k: 'chica', texto: `${ES.caja.cerroLaOtra}, ${clockOf(c.en)}`, monto: formatMXN(c.contado) })),
    ...(cierre.nota === null ? [] : [{ k: 'debajo' as const, texto: `“${cierre.nota}”` }]),
    ...parte(t.ademas, resto.otras),
    ...(resto.nota === null ? [] : [{ k: 'debajo' as const, texto: resto.nota }]),
    ...parte(t.quienConPropinas, resto.personas),
  ];
}
