import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import { conNombre } from '@/lib/conNombre';

// A PAGE HANDED OVER AS A PDF. This is the phone's half, its own share sheet; `compartirPdf.web.ts` is the computer's.

/** `false`: the file could not be made. ⚠️ A sheet she closed is not a failure, and no phone says which it was. */
export async function compartirPdf(html: string, nombre: string): Promise<boolean> {
  try {
    // ⚠️ `textZoom`: an Android set to large letters would grow the words out of rows of a fixed height.
    const { uri } = await Print.printToFileAsync({ html, width: 612, height: 792, textZoom: 100, margins: { top: 0, right: 0, bottom: 0, left: 0 } });
    await Sharing.shareAsync(conNombre(uri, nombre, 'pdf'), { mimeType: 'application/pdf', UTI: 'com.adobe.pdf', dialogTitle: nombre });
    return true;
  } catch {
    return false;
  }
}
