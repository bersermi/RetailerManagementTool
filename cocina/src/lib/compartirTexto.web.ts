import type { TextoCompartido } from '@/lib/compartirTexto';

// ============================================================================
// WORDS HANDED OVER FROM A PAGE. On a phone's or a tablet's browser, its share sheet; on a computer they are copied, as a
// picture is (`compartirImagen.web`). ⚠️ NOTHING IS AWAITED BEFORE IT: a browser allows it only on her tap.
// ============================================================================

export const seCopia = (): boolean => !(window.matchMedia('(pointer: coarse)').matches && typeof navigator.share === 'function');

export async function compartirTexto(texto: string): Promise<TextoCompartido> {
  if (!seCopia()) {
    try {
      await navigator.share({ text: texto });
      return 'enviado';
    } catch (porque) {
      // She closed it: nothing failed.
      if (porque instanceof DOMException && porque.name === 'AbortError') return 'enviado';
    }
  }
  try {
    await navigator.clipboard.writeText(texto);
    return 'copiado';
  } catch {
    return 'fallo';
  }
}
