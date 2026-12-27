import * as Print from 'expo-print';

/** Letter size in points — `expo-print`'s page, in the units it takes. */
export const CARTA = { width: 612, height: 792 } as const;

/** The phone's own print window. */
export async function imprimir(html: string): Promise<void> {
  await Print.printAsync({ html, ...CARTA });
}

/** Can it make the file and send it? A computer's print window saves it as a PDF itself. */
export const SE_COMPARTE: boolean = true;
