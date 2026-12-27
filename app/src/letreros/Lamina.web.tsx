// ============================================================================
// THE SHEET AS IT WILL COME OUT, on the screen: the same drawing the printer gets, on paper of the
// colour she picked. ⚠️ Drawn again once the letters arrive: a canvas does not wait for a font.
// ============================================================================

import { useEffect, useRef, useState } from 'react';

import type { ComoSale, Letrero, Papel } from '@/letreros/hoja';
import { pintarHoja, prepararLetras } from '@/letreros/lienzo';

/** Twice what it takes on the screen, so it is sharp on any. */
const ANCHO = 850;
const ALTO = 1100;

export function Lamina({
  letreros,
  hoja,
  como,
  papel,
  label,
}: {
  letreros: readonly Letrero[];
  hoja: number;
  como: ComoSale;
  papel: Papel;
  label: string;
}) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const [listas, setListas] = useState(false);
  useEffect(() => {
    let vive = true;
    void prepararLetras().then(() => {
      if (vive) setListas(true);
    });
    return () => {
      vive = false;
    };
  }, []);
  useEffect(() => {
    pintarHoja(lienzo.current, letreros, hoja, como, papel);
  }, [letreros, hoja, como, papel, listas]);
  return <canvas ref={lienzo} width={ANCHO} height={ALTO} role="img" aria-label={label} style={{ display: 'block', width: '100%', height: 'auto' }} />;
}
