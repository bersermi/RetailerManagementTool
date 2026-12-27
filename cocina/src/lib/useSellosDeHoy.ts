import { useEffect, useRef } from 'react';

import { useServicios, useTarjeta } from '@/api/hooks';
import { useNota } from '@/lib/NotaProvider';
import { LINEA_NUEVA_MS, deHoy, lineaDe, seLee } from '@/lib/tarjeta';
import { useFestejoDelSello } from '@/lib/useFestejos';

// ============================================================================
// TODAY'S STAMPS, AS THEY HAPPEN: read every five seconds while the screen that lists them is in
// front, each new line said in a toast, her first one celebrated. *Sellar*'s since `10.9e-ii`; the
// card's own screen lists them too in a wide window (card wera-mx/pendientes#55).
// ============================================================================

/** `enFrente`: ⚠️ read every five seconds only while it is the screen in front — not under *Escanear* (the review of `10.9e-ii`). */
export function useSellosDeHoy(kitchenId: string | null, enFrente: boolean, ahora: Date) {
  const servicios = useServicios(kitchenId);
  const tarjeta = useTarjeta(kitchenId, { activa: seLee(servicios.data), vivo: enFrente });
  const { avisar } = useNota();

  const card = deHoy(tarjeta.data, tarjeta.data === undefined ? null : tarjeta.dataUpdatedAt, ahora);
  // A new line while the screen is up is said in a toast too (the page's *Carmen escaneó tu código: un sello*) —
  // only in front, and only a line of the last two minutes: one already there when it opened is not news.
  const ultima = card?.today[0] ?? null;
  const vista = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (card === undefined) return;
    const clave = ultima === null ? null : lineaDe(ultima).clave;
    const reciente = ultima !== null && Date.now() - new Date(ultima.at).getTime() < LINEA_NUEVA_MS;
    if (enFrente && reciente && vista.current !== undefined && clave !== null && clave !== vista.current && ultima !== null) {
      const linea = lineaDe(ultima);
      avisar(`${linea.quien} · ${linea.que}`);
    }
    vista.current = clave;
  }, [card, ultima, avisar, enFrente]);
  // ⚠️ AFTER the line's toast: her first stamp's celebration takes its place (effects run in this order).
  useFestejoDelSello(kitchenId, card);

  return { card, leyendo: tarjeta.data === undefined };
}
