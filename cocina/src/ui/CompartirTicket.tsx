import type { Pedido } from '@/api/pedidos';
import { useKitchen } from '@/api/hooks';
import { ticketDe, tieneTicket } from '@/lib/ticket';
import { ES } from '@/strings';
import { CompartirImagen } from '@/ui/CompartirImagen';
import { useNombreDeSucursal } from '@/ui/DeCualSucursal';
import { ImprimirTicket } from '@/ui/ImprimirTicket';

/** *Compartir ticket*, once something was charged, and *Imprimir ticket* where there is a printer. */
export function CompartirTicket({ pedido: p }: { pedido: Pedido }) {
  const kitchen = useKitchen();
  const cocina = kitchen?.displayName ?? '';
  // The order's, not this phone's: one shared later may be of another place.
  const sucursal = useNombreDeSucursal(kitchen?.id ?? null)(p.lugar ?? null);
  if (!tieneTicket(p)) return null;
  const hoja = () => ticketDe(cocina, p, sucursal);
  return (
    <>
      <ImprimirTicket hoja={hoja} />
      <CompartirImagen texto={ES.ticket.compartir} hoja={hoja} nombre={ES.ticket.archivo(p.folio)} dice={ES.ticket} />
    </>
  );
}
