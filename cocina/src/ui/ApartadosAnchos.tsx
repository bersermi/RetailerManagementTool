import { View, useWindowDimensions } from 'react-native';

import type { Kitchen } from '@/api/kitchen';
import { marcaDe, POR_ENTREGAR, type Orden } from '@/lib/apartados';
import { PALETTE, SIZE } from '@/theme/palette';
import { letraEncabezado } from '@/theme/letra';
import { CAJA_ANCHO, EL_RESTO, LISTA_ANCHO, cabenTres } from '@/theme/ventanaAncha';
import { ApartadoDetalle } from '@/ui/ApartadoDetalle';
import { CajaDeEntrega } from '@/ui/CajaDeEntrega';
import { FilaOrden } from '@/ui/FilaOrden';
import { Formulario } from '@/ui/Formulario';
import { RenglonOrden } from '@/ui/RenglonOrden';
import { Text } from '@/ui/Texto';

// ============================================================================
// *APARTADOS* IN A WIDE WINDOW (card wera-mx/pendientes#54, the page the owner approved on
// 2026-12-25): the list at the left, the order she picked beside it, and the code's box, always
// ready. Where the three do not fit, the box stands over the order.
// ⚠️ PICKING AN ORDER HANDS NOTHING OVER, as on the phone: the box asks for its code.
// ============================================================================

export interface Grupo {
  readonly titulo: string;
  readonly ordenes: readonly Orden[];
  /** What it says when it holds none, or `null` to leave it out. */
  readonly vacio: string | null;
}

export function ApartadosAnchos({
  grupos,
  elegida,
  onElegir,
  kitchen,
  ahora,
}: {
  grupos: readonly Grupo[];
  /** The order drawn; one that is not in the list, or none, draws the first. */
  elegida: string | null;
  onElegir: (id: string | null) => void;
  kitchen: Kitchen;
  ahora: Date;
}) {
  const { width } = useWindowDimensions();
  const todas = grupos.flatMap((grupo) => grupo.ordenes);
  const orden = todas.find((una) => una.id === elegida) ?? todas[0] ?? null;
  const tres = cabenTres(width);
  const caja = <CajaDeEntrega enCaja="/apartados" />;
  const relleno = { gap: SIZE.space, paddingBottom: SIZE.space * 3 } as const;
  return (
    <View style={{ flex: 1, flexDirection: 'row', gap: SIZE.space * 1.25 }}>
      <Formulario style={{ width: LISTA_ANCHO, flexGrow: 0, flexShrink: 0 }} contentContainerStyle={relleno}>
        {grupos.map((grupo) =>
          grupo.ordenes.length === 0 && grupo.vacio === null ? null : (
            <View key={grupo.titulo} style={{ gap: SIZE.rowGap / 2 }}>
              <Text style={{ ...letraEncabezado(SIZE), color: PALETTE.tinta, marginBottom: SIZE.rowGap / 2 }}>{grupo.titulo}</Text>
              {grupo.ordenes.length === 0 && <Text style={{ fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada }}>{grupo.vacio}</Text>}
              {grupo.ordenes.map((una) =>
                POR_ENTREGAR.includes(marcaDe(una, ahora)) ? (
                  <RenglonOrden key={una.id} primero="codigo" orden={una} ahora={ahora} elegida={una === orden} onAbrir={() => onElegir(una.id)} />
                ) : (
                  <FilaOrden key={una.id} orden={una} ahora={ahora} elegida={una === orden} onAbrir={() => onElegir(una.id)} />
                ),
              )}
            </View>
          ),
        )}
      </Formulario>
      <Formulario style={EL_RESTO} contentContainerStyle={relleno}>
        {tres ? null : caja}
        {orden === null ? null : <ApartadoDetalle key={orden.id} orden={orden} kitchen={kitchen} ahora={ahora} onIrse={() => onElegir(null)} />}
      </Formulario>
      {tres ? (
        <Formulario style={{ width: CAJA_ANCHO, flexGrow: 0, flexShrink: 0 }} contentContainerStyle={relleno}>
          {caja}
        </Formulario>
      ) : null}
    </View>
  );
}
