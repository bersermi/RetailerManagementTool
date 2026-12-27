// ============================================================================
// THE MONTH'S STATEMENT, SET ON PAPER. Card wera-mx/pendientes#90 — the owner's yes of
// 2026-12-26 to the sample: a first sheet that can be read alone, then the month day
// by day, product by product, delivery by delivery, and what was thrown away.
//
// ⚠️ PURE, AND IT RETURNS A STRING (`costsPdf`'s arrangement): a suite proves what it
// says. ⚠️ TABLES AND NO CHART, his ruling of 2026-09-25. ⚠️ IT LOADS NOTHING: the
// letters and the drawings are strings (`estadoMarca`), because the shop is offline
// half the day.
//
// ⚠️⚠️ THE SHEETS ARE CUT HERE AND NOT BY THE PRINTER. Neither phone's web view can
// number a page or repeat a heading, so every row has one height, never wraps, and
// this file counts them. A name too long ends in an ellipsis; the spreadsheet has it whole.
//
// ⚠️⚠️ THE UNIT IS AN ARGUMENT BECAUSE THE TWO PHONES DISAGREE ABOUT A PIXEL. Android's
// web view prints 96 to the inch and an iPhone's 72, so 612 `px` is the whole width of
// a letter sheet on one and three quarters of it on the other. A sheet of a fixed
// height cannot be nearly right: `pt` on Android and in a browser, `px` on an iPhone.
// ============================================================================

import { emblemaDe } from '@/api/emblema';
import {
  sheetAmount,
  sheetCount,
  sheetQty,
  sheetUnitWord,
  statementTitle,
  thrownTotals,
  type Statement,
  type SheetUnit,
} from '@/api/estado';
import { divRoundHalfUpAwayFromZero } from '@tienda/money';
import { safe } from '@/export/costsPdf';
import { GIRO_SVG, LETRA_CIFRA, LETRA_TITULO, VACA } from '@/export/estadoMarca';
import { ES } from '@/strings';
import { PALETTE } from '@/theme/palette';

export type PaperUnit = 'pt' | 'px';

/** What the page says about the shop, beside its figures. */
export interface StatementShop {
  readonly name: string;
  readonly giro: string | null;
}

/** A letter sheet and everything on it, in 72nds of an inch. */
const HOJA = {
  wide: 612,
  tall: 792,
  top: 34,
  side: 40,
  bottom: 26,
  /** The head of every sheet after the first, and the room its foot takes. */
  running: 30,
  foot: 22,
  row: 17.5,
  tableHead: 20,
  title: 26,
  note: 18,
  sectionGap: 14,
  /** A section starts on a sheet only with this many of its rows. */
  fewest: 6,
  /** And never leaves fewer than this for the next one: a total alone says nothing. */
  tail: 3,
  all: '100%',
  none: 0,
  /** Line heights: a name's, a big figure's, a sentence's. */
  tight: 1.2,
  loose: 1.3,
} as const;

const ROOM = HOJA.tall - HOJA.top - HOJA.bottom - HOJA.running - HOJA.foot;

/** How many characters of a delivery's products fit its column at the page's size. */
const PRODUCTS_FIT = 50;
/** The best sellers on the first sheet. */
const TOP = 5;
/** The suppliers there; a shop with more finds them all further on. */
const SUPPLIERS = 10;

type Tone = 'v' | 'c' | 'm' | 'n';

interface Column {
  readonly title: string;
  readonly percent: number;
  readonly right?: boolean;
  readonly strong?: boolean;
}

/** One row: its cells as HTML. `head` names a supplier, `total` closes a table. */
interface Row {
  readonly cells: readonly string[];
  readonly kind?: 'head' | 'total' | 'week';
  /** How many columns the first cell takes, or the last. */
  readonly span?: { readonly at: 'first' | 'last'; readonly columns: number };
}

interface Table {
  readonly title: string;
  readonly note?: string;
  readonly tone: Tone;
  readonly columns: readonly Column[];
  readonly rows: readonly Row[];
  /** What it says in place of a table with no rows. */
  readonly empty?: string;
}

const quiet = (text: string): string => `<i>${safe(text)}</i>`;
const dash = ES.statement.none;

function table(t: Table, rows: readonly Row[], part: 'whole' | 'first' | 'more'): string {
  const title =
    part === 'more'
      ? `<h2 class="${t.tone}">${safe(t.title)} <small>${safe(ES.statement.continues)}</small></h2>`
      : `<h2 class="${t.tone}">${safe(t.title)}</h2>${t.note === undefined ? '' : `<p class="note">${safe(t.note)}</p>`}`;
  if (rows.length === 0) return `<section>${title}<p class="note">${safe(t.empty ?? '')}</p></section>`;
  const cols = t.columns.map((c) => `<col style="width:${c.percent}%">`).join('');
  const css = (c: Column | undefined): string => `${c?.right ? 'r' : 'l'}${c?.strong ? ' b' : ''}`;
  const head = t.columns.map((c) => `<th class="${css(c)}">${safe(c.title)}</th>`).join('');
  const body = rows
    .map((row) => {
      let column = 0;
      const cells = row.cells
        .map((cell, at) => {
          const wide =
            row.span !== undefined && at === (row.span.at === 'first' ? 0 : row.cells.length - 1) ? row.span.columns : 1;
          const look = css(t.columns[row.span?.at === 'first' && at === 0 ? 0 : column + wide - 1]);
          column += wide;
          return `<td class="${look}"${wide > 1 ? ` colspan="${wide}"` : ''}>${cell}</td>`;
        })
        .join('');
      return `<tr${row.kind === undefined ? '' : ` class="${row.kind}"`}>${cells}</tr>`;
    })
    .join('');
  return `<section>${title}<table class="${t.tone}"><colgroup>${cols}</colgroup><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></section>`;
}

/** The tables, dealt onto sheets. */
function sheets(tables: readonly Table[]): readonly string[] {
  const out: string[] = [];
  let sheet = '';
  let left: number = ROOM;
  const turn = (): void => {
    if (sheet !== '') out.push(sheet);
    sheet = '';
    left = ROOM;
  };
  for (const t of tables) {
    let rows = t.rows;
    let first = true;
    // The supplier whose deliveries are being listed, to name again on the next sheet.
    let heading: Row | null = null;
    do {
      const head = HOJA.title + (first && t.note !== undefined ? HOJA.note : 0) + HOJA.tableHead + HOJA.sectionGap;
      if (left < head + Math.min(rows.length, HOJA.fewest) * HOJA.row) turn();
      let fit = Math.min(rows.length, Math.floor((left - head) / HOJA.row));
      if (fit < rows.length) {
        fit = Math.min(fit, rows.length - HOJA.tail);
        while (fit > 1 && rows[fit - 1]?.kind === 'head') fit -= 1;
      }
      const now = rows.slice(0, fit);
      sheet += table(t, now, first ? 'first' : 'more');
      left -= head + fit * HOJA.row;
      for (const row of now) if (row.kind === 'head') heading = row;
      rows = rows.slice(fit);
      if (rows.length > 0) {
        turn();
        if (heading !== null && rows[0]?.kind === undefined) rows = [continued(heading), ...rows];
      }
      first = false;
    } while (rows.length > 0);
  }
  turn();
  return out;
}

/** A supplier's row again at the top of a sheet: the name, and no figure twice. */
function continued(heading: Row): Row {
  const name = (heading.cells[0] ?? '').split(' <i>')[0] ?? '';
  return { ...heading, cells: [`${name} ${quiet(ES.statement.continues)}`, ''] };
}

// ------------------------------------------------------------- the tables ----

const weekday = (day: string): number =>
  new Date(Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)))).getUTCDay();
const dayNumber = (day: string): number => Number(day.slice(8, 10));
const dayCell = (day: string): string =>
  `<b>${dayNumber(day)}</b> ${quiet((ES.dates.weekdays[weekday(day)] ?? '').slice(0, 3))}`;
const monthName = (month: string): string => ES.dates.months[Number(month.slice(5, 7)) - 1] ?? '';
const qtyCell = (qty: number, unit: SheetUnit): string => `${sheetQty(qty, unit)} ${quiet(sheetUnitWord(qty, unit))}`;

function daysTable(s: Statement): Table {
  const c = ES.statement.columns;
  const rows: Row[] = s.days.map((d) => ({
    cells: [
      dayCell(d.day),
      d.sales === 0 ? dash : sheetCount(d.sales),
      d.sales === 0 ? dash : sheetAmount(d.sold),
      d.deliveries === 0 ? dash : sheetCount(d.deliveries),
      d.deliveries === 0 ? dash : sheetAmount(d.bought),
    ],
    ...(weekday(d.day) === 0 ? { kind: 'week' as const } : {}),
  }));
  rows.push({
    kind: 'total',
    cells: [
      safe(ES.statement.totalMonth),
      sheetCount(s.sold.count),
      sheetAmount(s.sold.gross),
      sheetCount(s.bought.count),
      sheetAmount(s.bought.gross),
    ],
  });
  return {
    title: ES.statement.byDay,
    note: ES.statement.byDayNote,
    tone: 'v',
    columns: [
      { title: c.day, percent: 22 },
      { title: c.sales, percent: 12, right: true },
      { title: c.sold, percent: 22, right: true, strong: true },
      { title: c.deliveries, percent: 12, right: true },
      { title: c.bought, percent: 32, right: true },
    ],
    rows,
  };
}

function productsTable(s: Statement): Table {
  const c = ES.statement.columns;
  const rows: Row[] = s.products.map((p) => ({
    cells: [safe(p.name), qtyCell(p.qty, p.unit), sheetCount(p.sales), sheetAmount(p.gross)],
  }));
  if (rows.length > 0) rows.push({ kind: 'total', cells: [safe(ES.statement.totalSold), '', '', sheetAmount(s.sold.gross)] });
  return {
    title: ES.statement.sold,
    note: rows.length > 0 ? ES.statement.soldNote : undefined,
    empty: ES.monthExport.noneOfKind.sale,
    tone: 'v',
    columns: [
      { title: c.product, percent: 42 },
      { title: c.qty, percent: 19, right: true },
      { title: c.timesSold, percent: 19, right: true },
      { title: c.total, percent: 20, right: true, strong: true },
    ],
    rows,
  };
}

/** *Pechuga entera, Pollo entero y 13 más* — the biggest that fit, and how many more. */
export function productsLine(biggest: readonly string[], products: number): { readonly names: string; readonly more: number } {
  let names = biggest[0] ?? '';
  let n = names === '' ? 0 : 1;
  while (n < biggest.length && `${names}, ${biggest[n]}`.length <= PRODUCTS_FIT) {
    names = `${names}, ${biggest[n]}`;
    n += 1;
  }
  return { names, more: products - n };
}

function deliveriesTable(s: Statement): Table {
  const c = ES.statement.columns;
  const rows: Row[] = s.suppliers.flatMap((one): Row[] => [
    {
      kind: 'head',
      span: { at: 'first', columns: 2 },
      cells: [`${safe(one.name)} ${quiet(ES.statement.deliveries(one.deliveries.length))}`, sheetAmount(one.gross)],
    },
    ...one.deliveries.map((d): Row => {
      const { names, more } = productsLine(d.biggest, d.products);
      return {
        cells: [dayCell(d.day), `${safe(names)}${more > 0 ? quiet(` ${ES.statement.more(more)}`) : ''}`, sheetAmount(d.gross)],
      };
    }),
  ]);
  if (rows.length > 0) {
    rows.push({
      kind: 'total',
      cells: [safe(ES.statement.totalBought), safe(ES.statement.deliveries(s.bought.count)), sheetAmount(s.bought.gross)],
    });
  }
  return {
    title: ES.statement.bought,
    note: rows.length > 0 ? ES.statement.boughtNote : undefined,
    empty: ES.monthExport.noneOfKind.purchase,
    tone: 'c',
    columns: [
      { title: c.date, percent: 22 },
      { title: c.products, percent: 56 },
      { title: c.total, percent: 22, right: true, strong: true },
    ],
    rows,
  };
}

function thrownTable(s: Statement): Table {
  const c = ES.statement.columns;
  const rows: Row[] = s.thrown.map((one) => ({
    cells: [
      safe(one.name),
      ...s.reasons.map((reason) => {
        const qty = one.byReason[reason] ?? 0;
        return qty === 0 ? dash : sheetQty(qty, one.unit);
      }),
      qtyCell(one.qty, one.unit),
    ],
  }));
  if (rows.length > 0) {
    rows.push({
      kind: 'total',
      span: { at: 'last', columns: s.reasons.length + 1 },
      cells: [safe(ES.statement.totalThrown), safe(thrownTotals(s.thrown).join(' · '))],
    });
  }
  const each = 54 / Math.max(1, s.reasons.length);
  return {
    title: ES.statement.thrown,
    note: rows.length > 0 ? ES.statement.thrownNote : undefined,
    empty: ES.monthExport.noneOfKind.waste,
    tone: 'm',
    columns: [
      { title: c.product, percent: 30 },
      ...s.reasons.map((reason) => ({ title: ES.statement.reasons[reason], percent: each, right: true })),
      { title: c.total, percent: 16, right: true, strong: true },
    ],
    rows,
  };
}

// -------------------------------------------------------- the first sheet ----

function firstSheet(s: Statement, shop: StatementShop, madeOn: string): string {
  const t = ES.statement;
  const emblema = emblemaDe(shop.giro);
  const giro = shop.giro === null ? '' : ((ES.giros as Readonly<Record<string, string>>)[shop.giro] ?? '');
  const under = [giro, s.address].filter((part) => part !== '').join(' · ');
  const facts: [string, string][] = [
    [t.period, t.periodDays(dayNumber(s.end), monthName(s.month), s.month.slice(0, 4))],
    [t.madeOn, t.fullDay(dayNumber(madeOn), monthName(madeOn), madeOn.slice(0, 4))],
  ];
  if (s.best !== null) {
    facts.push([t.bestDay, t.bestDayWas(ES.dates.weekdays[weekday(s.best.day)] ?? '', dayNumber(s.best.day), sheetAmount(s.best.gross))]);
  }

  const card = (tone: Tone, title: string, big: string, line: string): string =>
    `<div class="card ${tone}"><h3>${safe(title)}</h3><strong>${safe(big)}</strong><p>${safe(line)}</p></div>`;
  const named = s.suppliers.filter((one) => !one.generic).length;
  const [most, ...rest] = thrownTotals(s.thrown);
  const cards = [
    card('v', ES.numbers.mes.sold, sheetAmount(s.sold.gross),
      s.sold.count === 0 ? ES.monthExport.noneOfKind.sale
        : t.salesLine(s.sold.count, sheetCount(s.sold.count), sheetAmount(divRoundHalfUpAwayFromZero(s.sold.gross, s.sold.count)))),
    card('c', ES.numbers.mes.bought, sheetAmount(s.bought.gross),
      s.bought.count === 0 ? ES.monthExport.noneOfKind.purchase
        : t.boughtLine(s.bought.count, named, named < s.suppliers.length)),
    card('m', ES.numbers.mes.thrown, most ?? t.nothing,
      most === undefined ? ES.monthExport.noneOfKind.waste : t.thrownLine(rest, s.thrown.length)),
  ].join('');

  const c = t.columns;
  const before = s.previous;
  const sideRow = (name: string, kind: 'sold' | 'bought'): Row => ({
    cells: [
      safe(name),
      sheetAmount(s[kind].net),
      sheetAmount(s[kind].tax),
      sheetAmount(s[kind].gross),
      ...(before === null
        ? []
        : [sheetAmount(before[kind]), `${s[kind].gross > before[kind] ? '+' : ''}${sheetAmount(s[kind].gross - before[kind])}`]),
    ],
  });
  const summary: Table = {
    title: t.summary,
    tone: 'n',
    columns: [
      { title: '', percent: 13 },
      { title: c.net, percent: 17, right: true },
      { title: c.tax, percent: 13, right: true },
      { title: c.total, percent: 18, right: true, strong: true },
      ...(before === null
        ? []
        : [
            { title: before.sameDays ? t.untilDay(before.end, monthName(before.month)) : cap(monthName(before.month)), percent: 23, right: true },
            { title: c.change, percent: 16, right: true },
          ]),
    ],
    rows: [sideRow(ES.monthExport.section.sale, 'sold'), sideRow(ES.monthExport.section.purchase, 'bought')],
  };
  const top: Table = {
    title: t.top,
    tone: 'v',
    columns: [
      { title: c.product, percent: 55 },
      { title: c.qty, percent: 22, right: true },
      { title: c.total, percent: 23, right: true, strong: true },
    ],
    rows: s.products.slice(0, TOP).map((p) => ({ cells: [safe(p.name), qtyCell(p.qty, p.unit), sheetAmount(p.gross)] })),
  };
  const from: Table = {
    title: t.from,
    tone: 'c',
    columns: [
      { title: c.supplier, percent: 55 },
      { title: c.deliveries, percent: 22, right: true },
      { title: c.total, percent: 23, right: true, strong: true },
    ],
    rows: s.suppliers.slice(0, SUPPLIERS).map((one) => ({
      cells: [safe(one.name), sheetCount(one.deliveries.length), sheetAmount(one.gross)],
    })),
  };
  const drawn = [summary, top, from].filter((one) => one.rows.length > 0);

  return (
    `<header class="shop">${emblema === null ? '' : `<div class="logo">${GIRO_SVG[emblema]}</div>`}` +
    `<div class="who"><h1>${safe(shop.name)}</h1>${under === '' ? '' : `<p>${safe(under)}</p>`}</div></header>` +
    `<div class="tit"><div><b>${safe(t.title)}</b><span>${safe(statementTitle(s.month))}</span></div>` +
    `<dl>${facts.map(([k, v]) => `<dt>${safe(k)}</dt><dd>${safe(v)}</dd>`).join('')}</dl></div>` +
    `<div class="cards">${cards}</div>` +
    drawn.map((one) => table(one, one.rows, 'whole')).join('')
  );
}

const cap = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

// --------------------------------------------------------------- the page ----

/** ⚠️ `madeOn` IS PASSED IN (`R3`), `costsHtml`'s reason: a suite has to hold it. */
export function statementHtml(s: Statement, shop: StatementShop, madeOn: string, unit: PaperUnit): string {
  const t = ES.statement;
  const month = statementTitle(s.month);
  const inside = sheets([daysTable(s), productsTable(s), deliveriesTable(s), thrownTable(s)]);
  const total = inside.length + 1;
  const foot = (n: number): string =>
    `<footer><span class="w">${VACA}${safe(t.madeWith)}</span>` +
    `<span>${n === 1 || n === total ? safe(t.notAnInvoice) : ''}</span><span>${safe(t.sheet(n, total))}</span></footer>`;
  const running = `<header class="run"><b>${safe(shop.name)}</b><span>${safe(t.title)} · ${safe(month)}</span></header>`;
  const pages = [
    `<div class="pg p1">${firstSheet(s, shop, madeOn)}${foot(1)}</div>`,
    ...inside.map((body, at) => `<div class="pg">${running}${body}${foot(at + 2)}</div>`),
  ].join('');
  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${safe(t.title)}, ${safe(month)} · ${safe(shop.name)}</title>
<style>${styles(unit)}</style></head><body>${pages}</body></html>`;
}

function styles(unit: PaperUnit): string {
  const u = (...sizes: readonly number[]): string => sizes.map((n) => (n === 0 ? '0' : `${n}${unit}`)).join(' ');
  const P = PALETTE;
  const face = (family: string, data: string): string =>
    `@font-face { font-family: ${family}; src: url(data:font/woff2;base64,${data}) format('woff2'); }`;
  return `
${face('Titulo', LETRA_TITULO)}
${face('Cifra', LETRA_CIFRA)}
@page { size: ${HOJA.wide}pt ${HOJA.tall}pt; margin: ${HOJA.none}; }
* { box-sizing: border-box; margin: ${HOJA.none}; padding: ${HOJA.none}; }
html { -webkit-text-size-adjust: 100%; }
body { font: 400 ${u(10)}/1.3 -apple-system, BlinkMacSystemFont, Roboto, "Segoe UI", sans-serif; color: ${P.tinta};
  background: ${P.superficie}; font-variant-numeric: tabular-nums; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
/* ⚠️ One short of the paper's height: a sheet rounded up by a hair prints a blank one after it. */
.pg { width: ${u(HOJA.wide)}; height: ${u(HOJA.tall - 1)}; padding: ${u(HOJA.top, HOJA.side, HOJA.bottom)};
  position: relative; overflow: hidden; page-break-inside: avoid; }
.pg + .pg { page-break-before: always; break-before: page; }
.shop { display: flex; align-items: center; }
.logo { color: ${P.marca}; width: ${u(46)}; height: ${u(46)}; margin-right: ${u(12)}; padding: ${u(6)}; background: ${P.retrato}; border-radius: ${u(8)}; flex: none; }
.logo svg { display: block; width: ${HOJA.all}; height: ${HOJA.all}; }
.who { min-width: ${HOJA.none}; }
h1, h2, h3, .tit b { font-family: Titulo, sans-serif; font-weight: normal; }
h1 { font-size: ${u(18)}; line-height: ${HOJA.tight}; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.who p { color: ${P.tintaApagada}; font-size: ${u(9.5)}; margin-top: ${u(2)}; }
.tit { display: flex; justify-content: space-between; align-items: flex-end; margin-top: ${u(14)}; padding-top: ${u(12)};
  border-top: ${u(1.5)} solid ${P.tinta}; }
.tit b { display: block; font-size: ${u(13)}; line-height: ${HOJA.tight}; }
.tit div span { font: normal ${u(25)}/1.1 Cifra, sans-serif; }
dl { display: grid; grid-template-columns: auto auto; gap: ${u(2, 12)}; font-size: ${u(9.5)}; }
dt { color: ${P.tintaApagada}; }
dd { text-align: right; font-weight: 500; }
.cards { display: flex; margin: ${u(14, 0, 2)}; }
.card { flex: 1 1 0; min-width: ${HOJA.none}; border-radius: ${u(6)}; padding: ${u(10, 11, 11)}; }
.card + .card { margin-left: ${u(8)}; }
.card h3 { font-size: ${u(10.5)}; line-height: ${HOJA.tight}; }
.card strong { display: block; font: normal ${u(23)}/1.15 Cifra, sans-serif; margin: ${u(2, 0)}; white-space: nowrap; }
.card p { font-size: ${u(9)}; line-height: ${HOJA.loose}; }
.card.v { background: ${P.accionSuave}; }
.card.c { background: ${P.compraSuave}; }
.card.m { background: ${P.desperdicioSuave}; }
.v h3, h2.v { color: ${P.accion}; }
.c h3, h2.c { color: ${P.compra}; }
.m h3, h2.m { color: ${P.desperdicio}; }
section { margin-bottom: ${u(HOJA.sectionGap)}; }
.p1 section { margin: ${u(13, 0, 0)}; }
h2 { font-size: ${u(12.5)}; line-height: ${u(20)}; height: ${u(22)}; }
h2 small { font: 400 ${u(9.5)} -apple-system, BlinkMacSystemFont, Roboto, "Segoe UI", sans-serif; color: ${P.tintaApagada}; }
.note { color: ${P.tintaApagada}; font-size: ${u(9.5)}; height: ${u(HOJA.note)}; }
table { width: ${HOJA.all}; border-collapse: collapse; table-layout: fixed; }
th { height: ${u(18)}; font-weight: 500; font-size: ${u(9)}; color: ${P.tintaApagada}; border-bottom: ${u(1)} solid ${P.tinta};
  padding-right: ${u(6)}; vertical-align: middle; white-space: nowrap; }
td { height: ${u(HOJA.row)}; border-bottom: ${u(0.5)} solid ${P.linea}; padding-right: ${u(6)}; vertical-align: middle;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.l { text-align: left; }
.r { text-align: right; }
.r:last-child { padding-right: ${HOJA.none}; }
td.b { font-weight: 500; }
td i { font-style: normal; font-weight: 400; color: ${P.tintaApagada}; }
td b { display: inline-block; min-width: ${u(14)}; text-align: right; font-weight: 500; }
tr.week td { border-bottom: ${u(1)} solid ${P.tintaApagada}; }
tr.head td { font-weight: 700; border-bottom: ${u(0.75)} solid ${P.compra}; }
tr.head i { margin-left: ${u(4)}; }
tr.total td { font-weight: 700; border-top: ${u(1)} solid ${P.tinta}; border-bottom: 0; }
.run { display: flex; justify-content: space-between; height: ${u(HOJA.running)}; font-size: ${u(9.5)}; color: ${P.tintaApagada}; }
.run b { color: ${P.tinta}; font-weight: 700; }
footer { position: absolute; left: ${u(HOJA.side)}; right: ${u(HOJA.side)}; bottom: ${u(19)}; display: flex; align-items: center;
  font-size: ${u(8.5)}; color: ${P.tintaApagada}; }
footer span { flex: 1 1 0; text-align: center; white-space: nowrap; }
footer span:last-child { text-align: right; }
footer .w { display: flex; align-items: center; }
footer svg { width: ${u(14)}; height: ${u(14)}; margin-right: ${u(4)}; color: ${P.marca}; }
`;
}
