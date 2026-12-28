import type { Caja, DetalleDeVentas, Venta, Ventas } from '@/api/caja';
import type { Comisiones } from '@/api/promos';
import { formatMXN } from '@/format/mxn';
import { cierreDe } from '@/lib/caja';
import { escapar } from '@/lib/cartel';
import { comisionDe, porApp } from '@/lib/comisiones';
import { cifra } from '@/lib/numeros';
import { canalTexto, fecha } from '@/lib/pedidos';
import { conSigno, diaCorto, horaTexto, notaDeCobros, porCanal, porMetodo, porSucursal, promedio, totalDeVentas, type Parte } from '@/lib/ventas';
import { clockOf } from '@/lib/ventana';
import { ES } from '@/strings';
import { PALETTE } from '@/theme/palette';

// ============================================================================
// A MONTH OF THE KITCHEN, SET ON PAPER: *Estado de cuenta*. Card wera-mx/pendientes#201, on `0126`, `0127` and `0130`, in the manner of
// Wera Tienda's (`app/src/export/estadoHtml.ts`): a first sheet that can be read alone, then the month day by day, hour by
// hour, everything sold and each till closed. Pure, and it returns a string: `test/estado.test.ts` reads it.
//
// ⚠️ IT NAMES NOBODY: it is made to be sent, so who charged and who counted stay on *Ventas y cortes*.
// ⚠️ TABLES AND NO CHART, and it loads nothing. ⚠️ THE SHEETS ARE CUT HERE, NOT BY THE PRINTER: no phone's web view repeats a heading
// or numbers a page, so every row has one height, never wraps, and this counts them.
// ⚠️ EVERY SIZE IS IN `pt`: a phone prints 96 `px` to the inch, and a sheet in `px` comes out three quarters of its size.
// ============================================================================

export interface MesDeCocina {
  /** Its first day and its last, or today while it goes: `2026-12-01`. */
  readonly desde: string;
  readonly hasta: string;
}

/** The month `atras` months ago. ⚠️ The one going ends today: no day to come is on it. */
export function mesDe(atras: number, ahora: Date): MesDeCocina {
  const primero = new Date(ahora.getFullYear(), ahora.getMonth() - atras, 1);
  const ultimo = atras === 0 ? ahora : new Date(primero.getFullYear(), primero.getMonth() + 1, 0);
  return { desde: fecha(primero), hasta: fecha(ultimo) };
}

/** *diciembre de 2026*. */
/** The file it is sent as: *Ventas diciembre 2026*. */
export const archivoDelMes = ({ desde }: MesDeCocina): string => ES.estado.archivo(ES.fechas.meses[Number(desde.slice(5, 7)) - 1] ?? '', desde.slice(0, 4));
export const nombreDelMes = ({ desde }: MesDeCocina): string => ES.fechas.delAnio(ES.fechas.meses[Number(desde.slice(5, 7)) - 1] ?? '', Number(desde.slice(0, 4)));

export interface DatosDelEstado {
  readonly nombre: string;
  readonly iniciales: string;
  /** Her colour's hue, `#RRGGBB`. */
  readonly color: string;
  /** Her logo as a data URI, or `null`. */
  readonly logo: string | null;
  readonly direccion: string | null;
  readonly mes: MesDeCocina;
  readonly ventas: readonly Venta[];
  readonly lugares: Ventas['lugares'];
  /** Card 228: what each place is called, `null` with one alone; and the one this is of, or all of them. */
  readonly sucursal: (lugar: string) => string | null;
  readonly de: string | null;
  readonly cajas: Ventas['cajas'];
  readonly detalle: DetalleDeVentas;
  readonly comisiones: Comisiones;
  /** ⚠️ Passed in: a suite has to hold it. */
  readonly hecho: Date;
}

/** A letter sheet and what is on it, in points. */
const HOJA = { ancho: 612, alto: 792, arriba: 34, lado: 40, abajo: 26, corrida: 30, pie: 22, fila: 17.5, cabeza: 20, titulo: 26, nota: 18, aire: 14, menos: 6 } as const;
const CABE = HOJA.alto - HOJA.arriba - HOJA.abajo - HOJA.corrida - HOJA.pie;
/** The rows that fit under the first sheet's figures; the most sold take what the other tables leave, ten at most. */
const FILAS_DE_LA_PRIMERA = 19;
const PRIMEROS = 10;

interface Columna {
  readonly titulo: string;
  readonly ancho: number;
  readonly numero?: true;
}
interface Fila {
  readonly celdas: readonly string[];
  readonly total?: true;
}
interface Tabla {
  readonly titulo: string;
  readonly nota?: string;
  readonly columnas: readonly Columna[];
  readonly filas: readonly Fila[];
}

function dibuja(t: Tabla, filas: readonly Fila[], sigue: boolean): string {
  const clase = (i: number): string => (t.columnas[i]?.numero === true ? ' class="n"' : '');
  return (
    `<section><h2>${escapar(t.titulo)}${sigue ? ` <small>${escapar(ES.estado.sigue)}</small>` : ''}</h2>${t.nota === undefined || sigue ? '' : `<p class="nota">${escapar(t.nota)}</p>`}` +
    `<table><colgroup>${t.columnas.map((c) => `<col style="width:${c.ancho}%">`).join('')}</colgroup>` +
    `<thead><tr>${t.columnas.map((c, i) => `<th${clase(i)}>${escapar(c.titulo)}</th>`).join('')}</tr></thead>` +
    `<tbody>${filas.map((f) => `<tr${f.total === true ? ' class="total"' : ''}>${f.celdas.map((c, i) => `<td${clase(i)}>${escapar(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></section>`
  );
}

/** The tables dealt onto sheets: none starts at the foot of one with fewer than a few rows. */
function reparte(tablas: readonly Tabla[]): readonly string[] {
  const hojas: string[] = [];
  let hoja = '';
  let queda: number = CABE;
  const pasa = (): void => {
    if (hoja !== '') hojas.push(hoja);
    hoja = '';
    queda = CABE;
  };
  for (const t of tablas) {
    let filas = t.filas;
    let sigue = false;
    while (filas.length > 0) {
      const cabeza = HOJA.titulo + (t.nota === undefined || sigue ? 0 : HOJA.nota) + HOJA.cabeza + HOJA.aire;
      if (queda < cabeza + Math.min(filas.length, HOJA.menos) * HOJA.fila) pasa();
      const caben = Math.floor((queda - cabeza) / HOJA.fila);
      // ⚠️ Never a total alone on the next one.
      const van = caben >= filas.length ? filas.length : Math.min(caben, filas.length - 2);
      hoja += dibuja(t, filas.slice(0, van), sigue);
      queda -= cabeza + van * HOJA.fila;
      filas = filas.slice(van);
      sigue = true;
      if (filas.length > 0) pasa();
    }
  }
  pasa();
  return hojas;
}

const suma = (n: readonly number[]): number => n.reduce((a, b) => a + b, 0);
const oRaya = (n: number): string => (n === 0 ? ES.estado.nada : String(n));
const pesosORaya = (n: number): string => (n === 0 ? ES.estado.nada : conSigno(n));

function partes(titulo: string, queEs: string, de: readonly Parte[], nota?: string): Tabla {
  const c = ES.estado.columnas;
  return {
    titulo,
    ...(nota === undefined ? null : { nota }),
    columnas: [{ titulo: queEs, ancho: 40 }, { titulo: c.cobros, ancho: 16, numero: true }, { titulo: c.cobrado, ancho: 24, numero: true }, { titulo: c.propinas, ancho: 20, numero: true }],
    filas: [
      ...de.map((p) => ({ celdas: [p.nombre, String(p.cobros), conSigno(p.monto), pesosORaya(p.propina)] })),
      { total: true, celdas: [c.total, String(suma(de.map((p) => p.cobros))), conSigno(suma(de.map((p) => p.monto))), pesosORaya(suma(de.map((p) => p.propina)))] },
    ],
  };
}

/** Every day of the month so far, the ones with nothing too: a day closed is part of the answer. */
function dias({ detalle, mes }: DatosDelEstado): Tabla {
  const c = ES.estado.columnas;
  const filas: Fila[] = [];
  for (let n = 1; n <= Number(mes.hasta.slice(8, 10)); n += 1) {
    const dia = `${mes.desde.slice(0, 8)}${String(n).padStart(2, '0')}`;
    const d = detalle.dias.find((x) => x.dia === dia);
    filas.push({ celdas: [diaCorto(dia), oRaya(d?.ventas ?? 0), pesosORaya(d?.cobrado ?? 0), pesosORaya(d?.propinas ?? 0)] });
  }
  filas.push({ total: true, celdas: [ES.estado.totalDelMes, String(detalle.ventas), conSigno(suma(detalle.dias.map((d) => d.cobrado))), pesosORaya(suma(detalle.dias.map((d) => d.propinas)))] });
  return {
    titulo: ES.ventas.porDia,
    nota: ES.ventas.diaDelCobro,
    columnas: [{ titulo: c.dia, ancho: 40 }, { titulo: c.ventas, ancho: 16, numero: true }, { titulo: c.cobrado, ancho: 24, numero: true }, { titulo: c.propinas, ancho: 20, numero: true }],
    filas,
  };
}

function horas({ detalle }: DatosDelEstado): Tabla {
  const c = ES.estado.columnas;
  return {
    titulo: ES.ventas.porHora,
    nota: ES.ventas.horaDelCobro,
    columnas: [{ titulo: c.hora, ancho: 50 }, { titulo: c.ventas, ancho: 20, numero: true }, { titulo: c.cobrado, ancho: 30, numero: true }],
    filas: [
      ...detalle.horas.map((h) => ({ celdas: [horaTexto(h.hora), oRaya(h.ventas), pesosORaya(h.cobrado)] })),
      { total: true, celdas: [ES.estado.totalDelMes, String(detalle.ventas), conSigno(suma(detalle.horas.map((h) => h.cobrado)))] },
    ],
  };
}

function vendido(titulo: string, platillos: DetalleDeVentas['platillos'], nota?: string): Tabla {
  return {
    titulo,
    ...(nota === undefined ? null : { nota }),
    columnas: [{ titulo: ES.estado.columnas.platillo, ancho: 75 }, { titulo: ES.estado.columnas.cuantos, ancho: 25, numero: true }],
    filas: platillos.map((p) => ({ celdas: [p.nombre, cifra(p.cuantos)] })),
  };
}

/** Each till closed, the first of the month first. ⚠️ One whose count said nothing of what should be there says so with a dash. */
function cortes({ cajas, sucursal, de }: DatosDelEstado): Tabla {
  const c = ES.estado.columnas;
  const filas = [...cajas].reverse().flatMap((caja): readonly Fila[] => {
    const cierre = cierreDe(caja);
    if (cierre === null) return [];
    const nombre = [de === null ? sucursal(caja.lugar) : null, caja.nombre === ES.caja.titulo ? null : caja.nombre].flatMap((x) => (x === null ? [] : [` · ${x}`])).join('');
    return [{ celdas: [`${diaCorto(fecha(cierre.en))}, ${clockOf(cierre.en)}${nombre}`, cierre.debia === null ? ES.estado.nada : conSigno(cierre.debia), formatMXN(cierre.contado), cierre.diferencia === null ? ES.estado.nada : cierre.diferencia === 0 ? ES.ventas.diferencia.cuadra : conSigno(cierre.diferencia)] }];
  });
  return {
    titulo: ES.ventas.cortes,
    nota: ES.estado.cortesNota,
    columnas: [{ titulo: c.cerro, ancho: 37 }, { titulo: ES.ventas.debia, ancho: 21, numero: true }, { titulo: ES.ventas.contado, ancho: 21, numero: true }, { titulo: ES.ventas.diferenciaTitulo, ancho: 21, numero: true }],
    filas,
  };
}

function comisiones(c: Comisiones): Tabla {
  return {
    titulo: ES.comisiones.titulo,
    nota: ES.estado.comisionNota,
    columnas: [{ titulo: ES.estado.columnas.app, ancho: 40 }, { titulo: ES.estado.columnas.pedidos, ancho: 25, numero: true }, { titulo: ES.estado.columnas.seQuedo, ancho: 35, numero: true }],
    filas: porApp(c).map((a) => ({ celdas: [canalTexto(a.app), String(a.pedidos.length), comisionDe(a)] })),
  };
}

const HEX = /^#[0-9a-fA-F]{6}$/;
const DATA_URI = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/;

/** How it was paid and where it came from, each with its total. */
function deLaPrimera(ventas: readonly Venta[], hubo: number): readonly Tabla[] {
  const canales = porCanal(ventas);
  const c = ES.estado.columnas;
  return [partes(ES.ventas.como, c.forma, porMetodo(ventas), notaDeCobros(ventas, hubo)), ...(canales.length > 1 ? [partes(ES.ventas.deDonde, c.origen, canales)] : [])];
}
const cuantosCaben = (tablas: readonly Tabla[]): number => Math.min(PRIMEROS, Math.max(3, FILAS_DE_LA_PRIMERA - suma(tablas.map((t) => t.filas.length + (t.nota === undefined ? 0 : 1)))));

function primera(d: DatosDelEstado): string {
  const t = ES.estado;
  const total = totalDeVentas(d.ventas);
  const cadaUna = promedio(total.monto, d.detalle.ventas);
  const mejor = d.detalle.dias.reduce<DetalleDeVentas['dias'][number] | null>((m, x) => (x.cobrado > (m?.cobrado ?? 0) ? x : m), null);
  const mes = ES.fechas.meses[Number(d.mes.desde.slice(5, 7)) - 1] ?? '';
  const datos: readonly (readonly [string, string])[] = [
    [t.periodo, t.delAl(Number(d.mes.hasta.slice(8, 10)), nombreDelMes(d.mes))],
    [t.hecho, ES.fechas.delAnio(ES.fechas.delMes(d.hecho.getDate(), ES.fechas.meses[d.hecho.getMonth()] ?? ''), d.hecho.getFullYear())],
    ...(mejor === null ? [] : [[t.mejorDia, `${ES.fechas.delMes(Number(mejor.dia.slice(8, 10)), mes)}, ${formatMXN(mejor.cobrado)}`] as const]),
  ];
  const donde = [d.de === null ? null : d.sucursal(d.de), d.direccion].filter((x) => x !== null).join(' · ');
  const tarjeta = (titulo: string, monto: number, dice: string): string => `<div class="tarjeta"><h3>${escapar(titulo)}</h3><strong>${escapar(conSigno(monto))}</strong><p>${escapar(dice)}</p></div>`;
  const tablas = deLaPrimera(d.ventas, d.detalle.ventas);
  const circulo = d.logo !== null && DATA_URI.test(d.logo) ? `<img class="logo" src="${d.logo}" alt="">` : `<div class="logo">${escapar(d.iniciales)}</div>`;
  return (
    `<header class="cocina">${circulo}<div class="quien"><h1>${escapar(d.nombre)}</h1>${donde === '' ? '' : `<p>${escapar(donde)}</p>`}</div></header>` +
    `<div class="tit"><div><b>${escapar(t.titulo)}</b><span>${escapar(nombreDelMes(d.mes))}</span></div><dl>${datos.map(([k, v]) => `<dt>${escapar(k)}</dt><dd>${escapar(v)}</dd>`).join('')}</dl></div>` +
    `<div class="tarjetas">${tarjeta(ES.ventas.cobrado, total.monto, cadaUna === null ? ES.ventas.ventas(d.detalle.ventas) : ES.ventas.enPromedio(ES.ventas.ventas(d.detalle.ventas), formatMXN(cadaUna)))}` +
    `${tarjeta(t.propinas, total.propina, t.propinasAparte)}${tarjeta(t.devuelto, total.devuelto, t.yaRestado)}</div>` +
    [
      ...tablas,
      ...(d.detalle.platillos.length > 0 ? [vendido(ES.ventas.masVendido, d.detalle.platillos.slice(0, cuantosCaben(tablas)))] : []),
    ]
      .map((x) => dibuja(x, x.filas, false))
      .join('')
  );
}

export function estadoHtml(d: DatosDelEstado): string {
  const t = ES.estado;
  const sucursales = porSucursal(d.lugares, d.sucursal);
  const tablas = [
    ...(sucursales.length > 0 ? [partes(ES.ventas.porSucursal, t.columnas.sucursal, sucursales)] : []),
    dias(d),
    horas(d),
    // ⚠️ Whole only when the first sheet did not have it whole.
    ...(d.detalle.platillos.length > cuantosCaben(deLaPrimera(d.ventas, d.detalle.ventas)) ? [vendido(t.todoLoVendido, d.detalle.platillos, t.enPiezas)] : []),
    cortes(d),
    comisiones(d.comisiones),
  ].filter((x) => x.filas.length > 0);
  const dentro = reparte(tablas);
  const hojas = dentro.length + 1;
  const pie = (n: number): string => `<footer><span>${escapar(t.hechoCon)}</span><span>${escapar(t.noEsFactura)}</span><span>${escapar(t.hoja(n, hojas))}</span></footer>`;
  const corrida = `<header class="corrida"><b>${escapar([d.nombre, d.de === null ? null : d.sucursal(d.de)].filter((x) => x !== null).join(' · '))}</b><span>${escapar(`${t.titulo} · ${nombreDelMes(d.mes)}`)}</span></header>`;
  return (
    `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapar(`${t.titulo}, ${nombreDelMes(d.mes)} · ${d.nombre}`)}</title>` +
    `<style>${estilo(HEX.test(d.color) ? d.color : PALETTE.accion)}</style></head><body><div class="pg p1">${primera(d)}${pie(1)}</div>` +
    `${dentro.map((x, i) => `<div class="pg">${corrida}${x}${pie(i + 2)}</div>`).join('')}</body></html>`
  );
}

/** ⚠️ `print-color-adjust`: without it an iPhone prints no background, and her initials are white on nothing. */
function estilo(color: string): string {
  const P = PALETTE;
  return `
@page { size: ${HOJA.ancho}pt ${HOJA.alto}pt; margin: 0; }
* { box-sizing: border-box; margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
html { -webkit-text-size-adjust: 100%; }
body { font: 400 10pt/1.3 -apple-system, BlinkMacSystemFont, Roboto, "Segoe UI", Arial, sans-serif; color: ${P.tinta}; background: ${P.superficie}; font-variant-numeric: tabular-nums; }
.pg { width: ${HOJA.ancho}pt; height: ${HOJA.alto - 1}pt; padding: ${HOJA.arriba}pt ${HOJA.lado}pt ${HOJA.abajo}pt; position: relative; overflow: hidden; page-break-inside: avoid; }
.pg + .pg { page-break-before: always; break-before: page; }
.cocina { display: flex; align-items: center; }
.logo { width: 46pt; height: 46pt; border-radius: 50%; margin-right: 12pt; flex: none; object-fit: cover; background: ${color}; color: #fff; font-weight: 800; font-size: 18pt; display: flex; align-items: center; justify-content: center; }
.quien { min-width: 0; }
h1 { font-size: 18pt; line-height: 1.2; font-weight: 800; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.quien p, .nota, h2 small, footer, .corrida, dt { color: ${P.tintaApagada}; }
.tit { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 14pt; padding-top: 12pt; border-top: 1.5pt solid ${P.tinta}; }
.tit b { display: block; font-size: 12pt; }
.tit div span { font-size: 21pt; font-weight: 800; line-height: 1.15; }
dl { display: grid; grid-template-columns: auto auto; gap: 2pt 12pt; font-size: 9.5pt; }
dd { text-align: right; font-weight: 500; }
.tarjetas { display: flex; margin-top: 14pt; }
.tarjeta { flex: 1 1 0; min-width: 0; border-radius: 6pt; padding: 10pt 11pt; background: ${P.accionSuave}; }
.tarjeta + .tarjeta { margin-left: 8pt; }
.tarjeta h3 { font-size: 10pt; }
.tarjeta strong { display: block; font-size: 20pt; line-height: 1.25; white-space: nowrap; }
.tarjeta p { font-size: 9pt; }
section { margin-bottom: ${HOJA.aire}pt; }
.p1 section { margin: 13pt 0 0; }
h2 { font-size: 12pt; height: 22pt; line-height: 20pt; font-weight: 800; }
h2 small { font-size: 9.5pt; font-weight: 400; }
.nota { font-size: 9.5pt; height: ${HOJA.nota}pt; white-space: nowrap; }
table { width: 100%; border-collapse: collapse; table-layout: fixed; }
th { height: 18pt; font-weight: 500; font-size: 9pt; color: ${P.tintaApagada}; border-bottom: 1pt solid ${P.tinta}; text-align: left; white-space: nowrap; }
td { height: ${HOJA.fila}pt; border-bottom: 0.5pt solid ${P.linea}; padding-right: 6pt; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
th.n, td.n { text-align: right; padding-right: 0; }
tr.total td { font-weight: 700; border-top: 1pt solid ${P.tinta}; border-bottom: 0; }
.corrida { display: flex; justify-content: space-between; height: ${HOJA.corrida}pt; font-size: 9.5pt; }
.corrida b { color: ${P.tinta}; }
footer { position: absolute; left: ${HOJA.lado}pt; right: ${HOJA.lado}pt; bottom: 19pt; display: flex; font-size: 8.5pt; }
footer span { flex: 1 1 0; text-align: center; white-space: nowrap; }
footer span:first-child { text-align: left; }
footer span:last-child { text-align: right; }
`;
}
