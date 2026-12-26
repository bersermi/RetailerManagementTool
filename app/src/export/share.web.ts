// ============================================================================
// THE TWO FILES ON A COMPUTER. `share.ts` is the phone's: it makes a file and opens the
// share sheet. Here the CSV is a plain download, and the sheet of costs opens the
// browser's own print window, which saves a PDF too.
//
// ⚠️ THE PAGE IS PRINTED FROM A FRAME OF ITS OWN. `expo-print` in a browser prints the
// screen in view and ignores the page it is handed.
// ============================================================================

import type { PaperUnit } from '@/export/estadoHtml';

/** A browser prints 96 pixels to the inch, so the statement is measured in points. */
export const PAPER_UNIT: PaperUnit = 'pt';

export type ShareOutcome = 'shared' | 'unavailable' | 'failed';

/** Long enough for any browser to have read the page or the file it was handed. */
const SOLTAR_MS = 60_000;

export async function shareHtmlAsPdf(html: string, _name: string, _fileName?: string): Promise<ShareOutcome> {
  try {
    const marco = document.createElement('iframe');
    marco.setAttribute('aria-hidden', 'true');
    // ⚠️ NEVER `hidden`: a browser prints a frame that is not drawn as a blank page.
    for (const lado of ['width', 'height']) marco.setAttribute(lado, '0');
    marco.style.border = 'none';
    const lista = new Promise<void>((listo) => {
      marco.onload = () => listo();
    });
    marco.srcdoc = html;
    document.body.appendChild(marco);
    await lista;
    const hoja = marco.contentWindow;
    if (hoja === null) return 'unavailable';
    hoja.focus();
    hoja.print();
    setTimeout(() => marco.remove(), SOLTAR_MS);
    return 'shared';
  } catch {
    return 'failed';
  }
}

export async function shareCsv(csv: string, fileName: string, _title: string): Promise<ShareOutcome> {
  try {
    const uri = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const liga = document.createElement('a');
    liga.href = uri;
    liga.download = fileName;
    liga.click();
    setTimeout(() => URL.revokeObjectURL(uri), SOLTAR_MS);
    return 'shared';
  } catch {
    return 'failed';
  }
}
