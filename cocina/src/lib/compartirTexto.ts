import { Share } from 'react-native';

/** `enviado`: the phone's own window was opened, whatever she did in it. */
export type TextoCompartido = 'enviado' | 'copiado' | 'fallo';

/** Words handed to the phone's own share sheet. A page has its own (`compartirTexto.web`). */
export async function compartirTexto(texto: string): Promise<TextoCompartido> {
  try {
    await Share.share({ message: texto });
    return 'enviado';
  } catch {
    return 'fallo';
  }
}

/** Whether they are copied rather than shared, for what the button says. */
export const seCopia = (): boolean => false;
