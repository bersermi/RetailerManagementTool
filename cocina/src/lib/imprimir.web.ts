// ============================================================================
// PRINTING A SHEET FROM A COMPUTER (card wera-mx/pendientes#55). ⚠️ `expo-print` IN A BROWSER
// PRINTS THE SCREEN IN VIEW, menu and all, and not the page it is given: so the sheet goes in a
// frame of its own, out of sight, and that frame is printed.
// ============================================================================

export const CARTA = { width: 612, height: 792 } as const;
export const SE_COMPARTE: boolean = false;

/** The letters the sheet asks for may still be arriving: no longer than this. */
const LETRAS_MS = 1_500;

export function imprimir(html: string): Promise<void> {
  return new Promise((listo, fallo) => {
    const marco = document.createElement('iframe');
    marco.setAttribute('aria-hidden', 'true');
    marco.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0';
    marco.srcdoc = html;
    marco.onerror = () => fallo(new Error('print frame'));
    marco.onload = () => {
      const hoja = marco.contentWindow;
      if (hoja === null) return fallo(new Error('print frame'));
      // ⚠️ Taken away only once its window has closed: a frame gone sooner prints a blank sheet.
      hoja.addEventListener('afterprint', () => setTimeout(() => marco.remove(), 0));
      void Promise.race([hoja.document.fonts.ready, new Promise((r) => setTimeout(r, LETRAS_MS))]).then(() => {
        hoja.focus();
        hoja.print();
        listo();
      });
    };
    document.body.appendChild(marco);
  });
}
