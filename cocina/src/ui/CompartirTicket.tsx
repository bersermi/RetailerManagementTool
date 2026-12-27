import { useState } from 'react';

import type { Pedido } from '@/api/pedidos';
import { useKitchen } from '@/api/hooks';
import { compartirImagen } from '@/lib/compartirImagen';
import { useNota } from '@/lib/NotaProvider';
import { ticketPng, tieneTicket } from '@/lib/ticket';
import { ES } from '@/strings';
import { Enlace } from '@/ui/Paso';

/** *Compartir ticket*, once something was charged. ⚠️ A computer copies the picture, and the toast says where it goes. */
export function CompartirTicket({ pedido: p }: { pedido: Pedido }) {
  const cocina = useKitchen()?.displayName ?? '';
  const { avisar } = useNota();
  const [haciendo, setHaciendo] = useState(false);
  if (!tieneTicket(p)) return null;

  async function compartir() {
    if (haciendo) return;
    setHaciendo(true);
    const como = await compartirImagen(ticketPng(cocina, p), ES.ticket.archivo(p.folio));
    setHaciendo(false);
    if (como !== 'compartida') avisar(ES.ticket[como]);
  }

  return <Enlace apagado={haciendo} texto={haciendo ? ES.ticket.preparando : ES.ticket.compartir} onPress={() => void compartir()} />;
}
