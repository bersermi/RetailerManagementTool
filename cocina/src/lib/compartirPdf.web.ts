// A PAGE HANDED OVER AS A PDF, from a browser: its own print window, where *Guardar como PDF* is one of the printers.
// ⚠️ `expo-print` in a browser prints the app's screen, not the page it is given; so the page goes in a frame of its own.

/** Long enough for any browser to have read the page. */
const SOLTAR_MS = 60_000;

export async function compartirPdf(html: string, _nombre: string): Promise<boolean> {
  try {
    const marco = document.createElement('iframe');
    marco.setAttribute('aria-hidden', 'true');
    // ⚠️ Never `hidden`: a browser prints a frame that is not drawn as a blank page.
    for (const lado of ['width', 'height']) marco.setAttribute(lado, '0');
    marco.style.border = 'none';
    const lista = new Promise<void>((listo) => {
      marco.onload = () => listo();
    });
    marco.srcdoc = html;
    document.body.appendChild(marco);
    await lista;
    const hoja = marco.contentWindow;
    if (hoja === null) return false;
    hoja.focus();
    hoja.print();
    setTimeout(() => marco.remove(), SOLTAR_MS);
    return true;
  } catch {
    return false;
  }
}
