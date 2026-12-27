// ============================================================================
// The phone's half of `Lamina.web.tsx`: a phone draws no signs (`@/letreros/lienzo`).
// ============================================================================

import type { ComoSale, Letrero, Papel } from '@/letreros/hoja';

export function Lamina(_props: {
  letreros: readonly Letrero[];
  hoja: number;
  como: ComoSale;
  papel: Papel;
  label: string;
}) {
  return null;
}
