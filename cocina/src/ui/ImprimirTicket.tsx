import { useState } from 'react';

import { escposDe } from '@/lib/escpos';
import { SE_IMPRIME, mandar, type Impresion } from '@/lib/impresora';
import { useMiImpresora } from '@/lib/miImpresora';
import { useNota } from '@/lib/NotaProvider';
import { PAPEL_58, dibujaTicket, type Renglon } from '@/lib/ticket';
import { ES } from '@/strings';
import { Enlace } from '@/ui/Paso';

/** One sheet at a time in the whole app: the printer takes one call. */
let mandando = false;

/** Puts a sheet on this device's printer and says how it went. */
export function useImprimir() {
  const impresora = useMiImpresora();
  const [ocupada, setOcupada] = useState(false);

  async function imprimir(hoja: readonly Renglon[]): Promise<Impresion | null> {
    if (impresora === null || mandando) return null;
    mandando = true;
    setOcupada(true);
    try {
      return await mandar(impresora, escposDe(dibujaTicket(hoja, PAPEL_58)));
    } catch {
      return 'noResponde';
    } finally {
      mandando = false;
      setOcupada(false);
    }
  }
  return { impresora: SE_IMPRIME ? impresora : null, ocupada, imprimir };
}

/** *Imprimir ticket*. ⚠️ Only once this device has its printer: who has none never meets it. */
export function ImprimirTicket({ hoja }: { hoja: () => readonly Renglon[] }) {
  const { impresora, ocupada, imprimir } = useImprimir();
  const { avisar } = useNota();
  if (impresora === null) return null;
  return (
    <Enlace
      apagado={ocupada}
      texto={ocupada ? ES.impresora.imprimiendo : ES.impresora.imprimir}
      onPress={() => {
        void imprimir(hoja()).then((como) => {
          if (como !== null) avisar(ES.impresora.quedo[como]);
        });
      }}
    />
  );
}
