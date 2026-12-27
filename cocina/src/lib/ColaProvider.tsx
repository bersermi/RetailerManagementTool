import { useQueryClient } from '@tanstack/react-query';
import { useEffect, type ReactNode } from 'react';

import { APARTADOS_KEY } from '@/api/apartados';
import { COMANDAS_KEY } from '@/api/comandas';
import { MESAS_KEY } from '@/api/mesas';
import { CAJA_KEY } from '@/api/caja';
import { COMPRAS_KEY } from '@/api/compras';
import { COSTOS_KEY } from '@/api/costos';
import { ANOTADO_KEY, INSUMOS_KEY } from '@/api/insumos';
import { MERMA_KEY } from '@/api/merma';
import { NUMEROS_KEY } from '@/api/numeros';
import { PEDIDOS_DE_UN_DIA_KEY, PEDIDOS_KEY } from '@/api/pedidos';
import { PLATILLOS_KEY } from '@/api/platillos';
import { TARJETA_KEY } from '@/api/tarjeta';
import { dibujarLlegada } from '@/api/llegada';
import { guardarYa } from '@/api/persist';
import { useAuth } from '@/auth/AuthProvider';
import { drenarCola, setAlLlegar, setUsuarioDeCola } from '@/lib/cola';
import { onDrain, queued, start } from '@/lib/connectivityMonitor';

// ============================================================================
// THE SIGNAL AND THE QUEUE, STARTED FOR THE APP'S LIFE. Plan task `10.5b-iv-b`.
// Mounted inside `AuthProvider` (whose login the queue sends for) and
// `QueryProvider` (whose cache a landed send is drawn into), around everything
// else (`src/app/_layout.tsx`).
//
// ⚠️ A LANDED SEND IS DRAWN INTO THE CACHED READ AND THE CACHE SAVED BEFORE IT
// LEAVES THE QUEUE (`@/api/llegada`, then `@/api/cola`'s drain removes it): until the
// re-read answers, the screen is drawn from that copy, so the order she handed over
// never flickers back to *por entregar* — nor after a restart with no signal. Wera
// does the same with a price (`app/src/api/QueryProvider.tsx`, `onPriceSettled`).
// ⚠️ A read in flight is cancelled before it is drawn (the review of `10.5b-iv-b`).
// ⚠️ HER RESERVATIONS ARE READ AGAIN ONCE A DRAIN LANDED SOMETHING, not once per send.
// ⚠️ A NEW LOGIN IS A REASON TO DRAIN: her sends waited for her to come back in.
// ============================================================================

export function ColaProvider({ children }: { children: ReactNode }) {
  const client = useQueryClient();
  const { session } = useAuth();
  const userId = session?.user.id ?? null;

  useEffect(() => {
    // ⚠️ Drawn (a read in flight cancelled first, each read's age kept — `@/api/llegada`), then SAVED, then removed.
    setAlLlegar(async (envio, respuesta) => {
      await dibujarLlegada(client, envio, respuesta);
      guardarYa();
    });
    const sinDrenaje = onDrain((drenado) => {
      if (drenado.landed > 0) {
        void client.invalidateQueries({ queryKey: APARTADOS_KEY });
        // ⚠️ `10.9e-ii`: a scan sent late changed her card's counts and today's lines.
        void client.invalidateQueries({ queryKey: TARJETA_KEY });
        // ⚠️ `10.9f`: and her numbers — a plate handed over, a stamp given — so *Hoy*'s tile is not left
        // saying *Empiezan con tu primera entrega* beside *¡Tu primera entrega! Tus números empiezan hoy*.
        void client.invalidateQueries({ queryKey: NUMEROS_KEY });
        // Card 131: and what there is none of today.
        void client.invalidateQueries({ queryKey: PLATILLOS_KEY });
        void client.invalidateQueries({ queryKey: MESAS_KEY });
        void client.invalidateQueries({ queryKey: COMANDAS_KEY });
        // Card 137: and her orders.
        void client.invalidateQueries({ queryKey: PEDIDOS_KEY });
        void client.invalidateQueries({ queryKey: PEDIDOS_DE_UN_DIA_KEY });
        // Card 156: and her tills, which a charge in cash moves too.
        void client.invalidateQueries({ queryKey: CAJA_KEY });
        // Card 203: and her supplies.
        void client.invalidateQueries({ queryKey: INSUMOS_KEY });
        void client.invalidateQueries({ queryKey: ANOTADO_KEY });
        void client.invalidateQueries({ queryKey: COMPRAS_KEY });
        void client.invalidateQueries({ queryKey: MERMA_KEY });
        void client.invalidateQueries({ queryKey: COSTOS_KEY });
      }
    });
    const parar = start(drenarCola);
    return () => {
      parar();
      sinDrenaje();
      setAlLlegar(null);
    };
  }, [client]);

  useEffect(() => {
    setUsuarioDeCola(userId);
    if (userId !== null) queued();
  }, [userId]);

  return <>{children}</>;
}
