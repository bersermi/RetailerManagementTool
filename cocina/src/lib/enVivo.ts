import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { CAMBIO, crearEscucha } from '@/api/enVivo';
import { online, subscribe } from '@/lib/connectivityMonitor';
import { supabase } from '@/lib/supabase';

// ============================================================================
// THE WIRE OF `@/api/enVivo`: Supabase's Realtime, the app in front or not, and her signal. Card 172 of the board.
// ⚠️ THE ONLY FILE THAT OPENS A LINE. The channel is PRIVATE: `0131`'s policy decides who hears.
// ⚠️ BEHIND ANOTHER APP IT LEAVES, and joins again when she comes back: a phone cuts the line of an app that is not in
// front without telling it. A notification pulled down is not that (`inactive`).
// NO CHECK CAN SEE THIS FILE: two devices are its instrument.
// ============================================================================

let cliente: QueryClient | null = null;

const escucha = crearEscucha({
  entrar(tema, entro, oyo) {
    const canal = supabase
      .channel(tema, { config: { private: true } })
      .on('broadcast', { event: CAMBIO }, ({ payload }) => oyo(payload))
      .subscribe((estado) => {
        if (estado === 'SUBSCRIBED') entro();
      });
    return () => void supabase.removeChannel(canal);
  },
  leer: (queryKey) => void cliente?.invalidateQueries({ queryKey }),
  luego(hacer, ms) {
    const id = setTimeout(hacer, ms);
    return () => clearTimeout(id);
  },
});

let detras = AppState.currentState === 'background';
const ajustar = () => escucha.puede(!detras && online() !== false);
AppState.addEventListener('change', (estado) => {
  if (estado === 'inactive') return;
  detras = estado === 'background';
  ajustar();
});
subscribe(ajustar);
ajustar();

/** While this screen is drawn, what changes on another device is read a moment later. `null`: not here. */
export function useEnVivo(kitchenId: string | null): void {
  const client = useQueryClient();
  useEffect(() => {
    if (kitchenId === null) return;
    cliente = client;
    return escucha.mirar(kitchenId);
  }, [client, kitchenId]);
}
