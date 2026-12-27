import type { Compartida } from '@/lib/compartirImagen';

// ============================================================================
// A PICTURE HANDED OVER FROM A PAGE. On a phone's or a tablet's browser, its share sheet. ⚠️ ON A COMPUTER IT IS COPIED:
// WhatsApp there is a page or a program that takes a paste, and a computer's own share window seldom names it.
// A browser that copies no pictures downloads it.
// ⚠️ NOTHING IS AWAITED BEFORE THE SHARE OR THE COPY: a browser allows them only on her tap.
// ============================================================================

export async function compartirImagen(png: Uint8Array<ArrayBuffer>, nombre: string): Promise<Compartida> {
  const imagen = new Blob([png], { type: 'image/png' });
  const archivo = new File([imagen], `${nombre}.png`, { type: 'image/png' });
  if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [archivo] }) === true) {
    try {
      await navigator.share({ files: [archivo] });
      return 'compartida';
    } catch (porque) {
      // She closed it: nothing failed.
      if (porque instanceof DOMException && porque.name === 'AbortError') return 'compartida';
    }
  }
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': imagen })]);
    return 'copiada';
  } catch {
    return baja(archivo);
  }
}

function baja(archivo: File): Compartida {
  try {
    const url = URL.createObjectURL(archivo);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = archivo.name;
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    return 'bajada';
  } catch {
    return 'fallo';
  }
}
