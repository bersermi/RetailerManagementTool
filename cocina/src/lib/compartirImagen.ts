import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as Sharing from 'expo-sharing';

import { conNombre } from '@/lib/conNombre';
import { base64De } from '@/lib/dibujo';

// ============================================================================
// A PICTURE HANDED TO WHATSAPP, OR TO WHAT SHE CHOOSES. This is the phone's half: its own share sheet.
// `compartirImagen.web.ts` is the computer's.
// ⚠️ `ImageManipulator` is what turns the bytes into a file, as a dish's photo is one: no other module is needed.
// ============================================================================

/** What became of it: `copiada` and `bajada` are a computer's, and she is told what to do next. */
export type Compartida = 'compartida' | 'copiada' | 'bajada' | 'fallo';

export async function compartirImagen(png: Uint8Array, nombre: string): Promise<Compartida> {
  try {
    const imagen = await ImageManipulator.manipulate(`data:image/png;base64,${base64De(png)}`).renderAsync();
    const { uri } = await imagen.saveAsync({ format: SaveFormat.PNG });
    await Sharing.shareAsync(conNombre(uri, nombre, 'png'), { mimeType: 'image/png', UTI: 'public.png', dialogTitle: nombre });
    return 'compartida';
  } catch {
    return 'fallo';
  }
}
