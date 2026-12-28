import { router, useIsFocused } from 'expo-router';
import { useState, type ReactNode } from 'react';

import { abreComputadoras, type ComputadoraRow } from '@/api/computadoras';
import type { Rol } from '@/api/equipo';
import { useComputadoras, usePuertaDeComputadora } from '@/api/hooks';
import { detalleDeComputadora } from '@/lib/computadoras';
import { useNota } from '@/lib/NotaProvider';
import { ES } from '@/strings';
import { Fila } from '@/ui/Fila';
import { HojaConfirmar } from '@/ui/HojaConfirmar';

// ============================================================================
// THE COUNTER'S COMPUTERS IN *MI COCINA* (`0139`, card wera-mx/pendientes#52): a row each, closed from
// here for good (no *Deshacer*: it asks for another number), and *Abrir una computadora* under them.
//
// ⚠️ EVERY *MI COCINA* OF WHOEVER RUNS THE KITCHEN DRAWS THEM: the owner's, alone or with a team, and an
// Encargado's. It is the only place a lost one is closed from. For anybody else, no rows.
//
// The rows are for a `Grupo`, which draws its line between them; the sheet goes outside it.
// ============================================================================
export function useFilasDeComputadoras(
  kitchenId: string,
  rol: Rol | null | undefined,
): { readonly filas: readonly ReactNode[]; readonly hoja: ReactNode } {
  const computadoras = useComputadoras(kitchenId, rol, useIsFocused());
  const puerta = usePuertaDeComputadora();
  const { avisar } = useNota();
  const [porCerrar, setPorCerrar] = useState<ComputadoraRow | null>(null);

  if (!abreComputadoras(rol)) return { filas: [], hoja: null };

  const filas = [
    ...computadoras.map((una) => (
      <Fila
        key={una.id}
        icono="cash-register"
        titulo={ES.computadoras.nombre}
        detalle={detalleDeComputadora(una, new Date())}
        onPress={() => setPorCerrar(una)}
      />
    )),
    <Fila
      key="abrir"
      icono="cash-register"
      titulo={ES.computadoras.abrir}
      detalle={ES.computadoras.abrirDetalle}
      onPress={() => router.push('/computadora')}
    />,
  ];

  const hoja = (
    <HojaConfirmar
      visible={porCerrar !== null}
      titulo={ES.computadoras.cerrarTitulo}
      texto={ES.computadoras.cerrarTexto}
      confirmar={ES.computadoras.cerrar}
      confirmando={ES.computadoras.cerrando}
      cancelar={ES.computadoras.dejar}
      ocupado={puerta.busy}
      onConfirmar={async () => {
        if (porCerrar === null) return null;
        const fallo = await puerta.cerrar(porCerrar.id);
        if (fallo === null) {
          setPorCerrar(null);
          avisar(ES.computadoras.cerrada);
        }
        return fallo;
      }}
      onCerrar={() => setPorCerrar(null)}
    />
  );

  return { filas, hoja };
}
