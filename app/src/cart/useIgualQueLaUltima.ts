// ============================================================================
// *IGUAL QUE LA ÚLTIMA VEZ* (card wera-mx/pendientes#67), on the phone and the computer: this supplier's last
// delivery as a new note, in cajas where they come out whole. `@/cart/nota` decides; this fills the basket.
//
// ⚠️ IT REPLACES WHAT IS IN THE BASKET, so a screen offers it only while there is nothing.
// ============================================================================

import { useMemo } from 'react';

import type { CatalogEntry, UnitFactors } from '@/api/catalog';
import { prefillOf } from '@/api/corrections';
import { useDocuments } from '@/api/hooks';
import { enCajas, igualQue, ultimaDe } from '@/cart/nota';
import { useCartStore } from '@/cart/store';
import { useLlegadas } from '@/cart/useLlegadas';

export function useIgualQueLaUltima(
  providerId: string | null,
  entries: readonly CatalogEntry[],
  factors: UnitFactors,
): { /** When it was. */ readonly at: string; readonly repetir: () => void } | null {
  const { documents } = useDocuments('purchase');
  const cargar = useCartStore((state) => state.load);
  const recordar = useLlegadas((state) => state.recordar);
  const ultima = useMemo(() => ultimaDe(documents, providerId), [documents, providerId]);
  if (ultima === null) return null;
  return {
    at: ultima.at,
    repetir: () => {
      const nota = igualQue(ultima, prefillOf(ultima), entries);
      const { llegadas } = useLlegadas.getState();
      for (const { variantId, base } of nota.lines) {
        const entry = entries.find((one) => one.id === variantId);
        const perBase = nota.quotes[variantId];
        const cajas = entry === undefined || perBase === undefined ? null : enCajas(entry, base, perBase, llegadas[variantId], factors);
        if (cajas !== null) recordar(variantId, 'paquete', cajas.trae, cajas.linea);
      }
      cargar(nota);
    },
  };
}
