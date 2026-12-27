import { useState } from 'react';

import { compartirImagen, type Compartida } from '@/lib/compartirImagen';
import { pngDe } from '@/lib/dibujo';
import { useNota } from '@/lib/NotaProvider';
import { dibujaTicket, type Renglon } from '@/lib/ticket';
import { ES } from '@/strings';
import { PALETTE } from '@/theme/palette';
import { Enlace } from '@/ui/Paso';

/** A sheet sent as a picture. ⚠️ A computer copies it, and the toast says where it goes. */
export function CompartirImagen({ texto, hoja, nombre, dice }: { texto: string; hoja: () => readonly Renglon[]; nombre: string; dice: Readonly<Record<Exclude<Compartida, 'compartida'>, string>> }) {
  const { avisar } = useNota();
  const [haciendo, setHaciendo] = useState(false);

  async function compartir() {
    if (haciendo) return;
    setHaciendo(true);
    const como = await compartirImagen(pngDe(dibujaTicket(hoja()), PALETTE.tinta), nombre);
    setHaciendo(false);
    if (como !== 'compartida') avisar(dice[como]);
  }

  return <Enlace apagado={haciendo} texto={haciendo ? ES.ticket.preparando : texto} onPress={() => void compartir()} />;
}
