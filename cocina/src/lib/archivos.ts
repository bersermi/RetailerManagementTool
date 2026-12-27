// ============================================================================
// A FILE SAVED TO THE COMPUTER, OR PICKED FROM IT. Her menu in Excel is a computer's work (`@/ui/TablaDeMenu`, a wide window alone):
// a phone draws neither button, and `archivos.web.ts` is the half that does it.
// ============================================================================

export interface ArchivoElegido {
  readonly nombre: string;
  readonly bytes: Uint8Array;
}

export function bajarArchivo(_bytes: Uint8Array<ArrayBuffer>, _nombre: string, _tipo: string): boolean {
  return false;
}

/** `null` when she closed the window with none. */
export async function elegirArchivo(_acepta: string): Promise<ArchivoElegido | null> {
  return null;
}
