// ============================================================================
// A MONTH OF THE LEDGER AS A SPREADSHEET. Plan task `7d`.
//
// ⚠️ PURE AND IT RETURNS A STRING, `@/export/costsPdf`'s arrangement and for its
// reason: a suite here can prove what the files SAY, and only a phone can prove
// that a phone opens and sends them. `@/export/share` holds the native calls.
//
// THE CSV IS THE RAW ROWS — one per line of every sale, delivery and write-off, flat,
// in the order they happened. It is what a spreadsheet sums and filters, so its money
// is plain decimals and it carries NO total (`0033`: *"sum within a kind, never across"*).
//
// ⚠️ THE MONTH'S PDF IS `@/export/estadoHtml` since 2026-12-26: a statement, added up by
// the database (`0112`). It used to print these same rows, 385 sheets of them for the
// demo shop's November. So this file is the one that carries every line.
// ============================================================================

import {
  kindWord,
  plainAmount,
  reasonWord,
  shortDocument,
  supplierWord,
  unitPriceOf,
  unitWordOf,
  whoOf,
  type ExportLine,
} from '@/api/monthExport';
import type { MemberRow } from '@/api/members';
import { ES } from '@/strings';

// ----------------------------------------------------------------------------
// THE CSV
// ----------------------------------------------------------------------------

/**
 * ⚠️⚠️ A BYTE-ORDER MARK, AND WITHOUT IT EVERY ACCENT IS WRONG IN EXCEL. Excel
 * opens a CSV with no BOM in the system's legacy code page, so *Lácteos* reads
 * *LÃ¡cteos* — on the one program a Mexican accountant is most likely to use.
 * Google Sheets and Numbers ignore it.
 */
export const CSV_BOM = '\uFEFF';

/** RFC 4180's line ending. Excel on Windows wants it; everything else accepts it. */
export const CSV_EOL = '\r\n';

/**
 * One text cell, escaped.
 *
 * ⚠️ QUOTED WHEN IT HOLDS A COMMA, A QUOTE OR A LINE BREAK, and a quote is
 * doubled — RFC 4180. *Ferretería "El Águila", Hijos* is one cell.
 *
 * ⚠️⚠️ A NAME THAT STARTS WITH `=`, `+`, `-` OR `@` IS PREFIXED WITH `'`. Those
 * are formula prefixes to every spreadsheet, and a product or supplier name is
 * TYPED BY A PERSON: `=HYPERLINK(…)` as a product name becomes a live link in the
 * accountant's copy. Only TEXT cells go through this — a negative amount is a
 * number and must stay one.
 */
export function csvText(value: string): string {
  const guarded = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(guarded) ? `"${guarded.replace(/"/g, '""')}"` : guarded;
}

/**
 * The month as a CSV: a header row and one row per line.
 *
 * ⚠️ THE HEADERS ARE `ES.monthExport.columns`, IN THAT OBJECT'S ORDER, AND THE
 * ROW BELOW IS BUILT IN THE SAME ORDER — `app/test/api-month-export.test.ts`
 * asserts they have the same length, which is the only thing keeping a column
 * under its own heading.
 */
export function monthCsv(lines: readonly ExportLine[], members: readonly MemberRow[] | null): string {
  const c = ES.monthExport.columns;
  const head = [
    c.day, c.hour, c.kind, c.document, c.product, c.family, c.qty, c.unit, c.unitPrice,
    c.net, c.tax, c.gross, c.provider, c.reason, c.expiry, c.reversal, c.who, c.store,
  ];
  const rows = lines.map((line) => {
    const each = unitPriceOf(line);
    return [
      line.day,
      line.hour,
      kindWord(line.kind),
      shortDocument(line.documentId),
      csvText(line.product),
      csvText(line.family),
      line.qty,
      csvText(unitWordOf(line.unit)),
      each === null ? '' : plainAmount(each),
      plainAmount(line.net),
      plainAmount(line.tax),
      plainAmount(line.gross),
      csvText(supplierWord(line.provider)),
      reasonWord(line.reason),
      line.expiry ?? '',
      line.isReversal ? ES.monthExport.yes : '',
      csvText(whoOf(members, line.createdBy)),
      csvText(line.store),
    ].join(',');
  });
  return CSV_BOM + [head.map(csvText).join(','), ...rows].join(CSV_EOL) + CSV_EOL;
}

/** How many columns `monthCsv` writes — the header's length. For the suite. */
export function csvColumnCount(): number {
  return Object.keys(ES.monthExport.columns).length;
}
