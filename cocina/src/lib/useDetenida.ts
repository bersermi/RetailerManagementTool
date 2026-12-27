// ============================================================================
// WHY NOTHING MAY BE RECORDED ON THIS COMPUTER NOW — asked by `@/navigation/Marco.web` alone,
// never on a phone. The owner's ruling of 2026-12-25: with no internet the tab stops, and the
// installed one keeps and syncs.
// ============================================================================

import { useEffect, useState } from 'react';

import { alFallar, noGuarda, tomarCola } from '@/lib/almacenDeCola.web';
import { releerCola } from '@/lib/cola';
import { onDrain, queued } from '@/lib/connectivityMonitor';
import { EN_PESTANA } from '@/lib/navegador';
import { ES_DE_CLIENTES } from '@/lib/pantallaDeClientes';
import { useSenal } from '@/lib/useSenal';

export type Detencion = 'otra-ventana' | 'sin-internet' | 'no-guarda';

/** Undefined until her queue has been read. */
export function useDetenida(): Detencion | null | undefined {
  const senal = useSenal();
  const [mia, setMia] = useState<boolean | null>(ES_DE_CLIENTES ? false : null);
  // ⚠️ THE BROWSER ONLY KNOWS ITS CABLE: what tells the truth is a send that did not get through.
  // One the database refused did get through: it waits, drawn where she made it, and never stops the rest.
  const [atorada, setAtorada] = useState(false);
  const [llena, setLlena] = useState(noGuarda);

  useEffect(() => {
    // ⚠️ The window that faces her customers never asks for it: hers is the one that records.
    if (ES_DE_CLIENTES) return undefined;
    // Another window has it if the lock has not answered by the time a screen is read.
    const espera = setTimeout(() => setMia((ya) => ya ?? false), ESPERA_MS);
    void tomarCola().then(() => {
      clearTimeout(espera);
      releerCola();
      setMia(true);
      queued();
    });
    return () => clearTimeout(espera);
  }, []);
  useEffect(() => onDrain(({ stop, cortado }) => stop !== 'busy' && setAtorada(cortado)), []);
  useEffect(() => alFallar(() => setLlena(true)), []);

  if (mia === null) return undefined;
  if (mia === false) return 'otra-ventana';
  if (EN_PESTANA) return senal === false || atorada ? 'sin-internet' : null;
  return llena ? 'no-guarda' : null;
}

const ESPERA_MS = 600;
