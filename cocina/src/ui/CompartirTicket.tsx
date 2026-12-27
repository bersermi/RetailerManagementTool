import type { Pedido } from '@/api/pedidos';
import { useKitchen } from '@/api/hooks';
import { ticketDe, tieneTicket } from '@/lib/ticket';
import { ES } from '@/strings';
import { CompartirImagen } from '@/ui/CompartirImagen';

/** *Compartir ticket*, once something was charged. */
export function CompartirTicket({ pedido: p }: { pedido: Pedido }) {
  const cocina = useKitchen()?.displayName ?? '';
  if (!tieneTicket(p)) return null;
  return <CompartirImagen texto={ES.ticket.compartir} hoja={() => ticketDe(cocina, p)} nombre={ES.ticket.archivo(p.folio)} dice={ES.ticket} />;
}
