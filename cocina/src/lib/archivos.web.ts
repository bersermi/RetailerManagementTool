import type { ArchivoElegido } from '@/lib/archivos';

// ============================================================================
// A FILE SAVED TO THE COMPUTER, OR PICKED FROM IT AND READ THERE: it is never uploaded.
// ============================================================================

export function bajarArchivo(bytes: Uint8Array<ArrayBuffer>, nombre: string, tipo: string): boolean {
  try {
    const url = URL.createObjectURL(new Blob([bytes], { type: tipo }));
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = nombre;
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    return true;
  } catch {
    return false;
  }
}

/** ⚠️ Called on her tap with nothing awaited before it, or the browser opens no window. */
export function elegirArchivo(acepta: string): Promise<ArchivoElegido | null> {
  return new Promise((listo) => {
    const campo = document.createElement('input');
    campo.type = 'file';
    campo.accept = acepta;
    campo.addEventListener('cancel', () => listo(null));
    campo.addEventListener('change', () => {
      const archivo = campo.files?.[0];
      if (archivo === undefined) return listo(null);
      // One it cannot read (moved, or open elsewhere) comes back empty, and an empty one is not her menu.
      void archivo.arrayBuffer().then(
        (crudo) => listo({ nombre: archivo.name, bytes: new Uint8Array(crudo) }),
        () => listo({ nombre: archivo.name, bytes: new Uint8Array() }),
      );
    });
    campo.click();
  });
}
