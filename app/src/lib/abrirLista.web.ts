// ============================================================================
// THE FILE HER LIST IS IN, picked on the computer and read there: it is never uploaded.
// ============================================================================

import type { ListaAbierta } from '@/lib/abrirLista';
import { textoDeCsv, textoDeExcel } from '@/lib/hojaDeCalculo';

const EXCEL = '.xlsx';
/** A workbook opens as a zip does. */
const ZIP = [0x50, 0x4b];

export function abrirLista(): Promise<ListaAbierta> {
  return new Promise((listo) => {
    const campo = document.createElement('input');
    campo.type = 'file';
    campo.accept = `${EXCEL},.csv,.txt,.tsv`;
    campo.addEventListener('cancel', () => listo('cancelado'));
    campo.addEventListener('change', () => {
      const archivo = campo.files?.[0];
      if (archivo === undefined) return listo('cancelado');
      void archivo.arrayBuffer().then(async (crudo) => {
        const bytes = new Uint8Array(crudo);
        const zip = ZIP.every((uno, i) => bytes[i] === uno);
        const texto = zip ? await textoDeExcel(bytes) : /\.(csv|txt|tsv)$/i.test(archivo.name) ? textoDeCsv(bytes) : null;
        listo(texto === null || texto.trim() === '' ? 'ilegible' : { texto });
      }, () => listo('ilegible'));
    });
    campo.click();
  });
}
