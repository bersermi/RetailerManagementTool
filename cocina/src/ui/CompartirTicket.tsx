import type { Pedido } from '@/api/pedidos';
import { useKitchen, useSucursales } from '@/api/hooks';
import { ticketDe, tieneTicket } from '@/lib/ticket';
import { ES } from '@/strings';
import { CompartirImagen } from '@/ui/CompartirImagen';

/** *Compartir ticket*, once something was charged. */
export function CompartirTicket({ pedido: p }: { pedido: Pedido }) {
  const kitchen = useKitchen();
  const cocina = kitchen?.displayName ?? '';
  // The order's, not this phone's: one shared later may be of another place.
  const lugares = useSucursales(kitchen?.id ?? null).data?.lugares ?? [];
  const sucursal = lugares.length < 2 ? null : (lugares.find((s) => s.id === p.lugar)?.nombre ?? null);
  if (!tieneTicket(p)) return null;
  return <CompartirImagen texto={ES.ticket.compartir} hoja={() => ticketDe(cocina, p, sucursal)} nombre={ES.ticket.archivo(p.folio)} dice={ES.ticket} />;
}
