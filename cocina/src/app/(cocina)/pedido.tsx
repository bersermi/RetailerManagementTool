import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator } from 'react-native';

import { useKitchen, usePedidos } from '@/api/hooks';
import { useEnVivo } from '@/lib/enVivo';
import { hoyDePedidos } from '@/lib/pedidos';
import { useAhora } from '@/lib/useAhora';
import { ES } from '@/strings';
import { PALETTE, SIZE } from '@/theme/palette';
import { Banda } from '@/ui/Banda';
import { BotonLleno } from '@/ui/BotonLleno';
import { PantallaConPie } from '@/ui/PantallaConPie';
import type { Marco, UnPaso } from '@/ui/Paso';
import { PedidoPorPasos } from '@/ui/PedidoPorPasos';
import { Text } from '@/ui/Texto';

// ============================================================================
// ONE ORDER ON A PHONE'S SCREEN OF ITS OWN (`/pedido?id=…`, and `&dia=` when it was opened from
// yesterday's or from what is still to charge). Card 137 of the board; a wide window draws it beside the list.
// ============================================================================

function volver() {
  if (router.canGoBack()) router.back();
  else router.replace('/pedidos');
}

export default function UnPedido() {
  const { id, dia, desde } = useLocalSearchParams<{ id: string; dia?: string; desde?: string }>();
  const kitchen = useKitchen();
  const kitchenId = kitchen?.id ?? null;
  // ⚠️ By its id, whichever of her places it is of: *Quién hizo qué* opens those of all.
  const pedidos = usePedidos(kitchenId, { activa: true, dia: dia ?? null, deTodas: true });
  const ahora = useAhora(60_000);
  useEnVivo(kitchenId);
  const leidos = pedidos.data;
  const pedido = leidos?.pedidos.find((p) => p.id === id);
  const sinLeer = pedidos.isError || pedidos.fetchStatus === 'paused';
  const texto = { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta } as const;

  const marco: Marco = ({ titulo, cuerpo, pie, atras }: UnPaso) => (
    <PantallaConPie
      bajoLaCaja={SIZE.tapTarget + SIZE.space * 2}
      banda={<Banda titulo={titulo} antetitulo={kitchen?.displayName ?? null} volver={{ label: atras === null && desde === undefined ? ES.pedidos.titulo : ES.vender.volver, onPress: atras ?? volver }} />}
      pie={pie}
      gap={SIZE.space * 1.5}
    >
      {cuerpo}
    </PantallaConPie>
  );
  if (leidos !== undefined && pedido !== undefined && kitchenId !== null) {
    return (
      <PedidoPorPasos
        kitchenId={kitchenId}
        pedido={pedido}
        hoy={hoyDePedidos(leidos, ahora)}
        // Handed over with nothing left to charge, it goes back to the list, where the next one waits.
        onEstado={(estado) => {
          if (estado === 'entregado' && (pedido.debe ?? 0) <= 0) volver();
        }}
        marco={marco}
      />
    );
  }
  return marco({
    titulo: ES.pedidos.titulo,
    cuerpo:
      leidos !== undefined ? (
        <Text style={texto}>{ES.pedidos.yaNoEsta}</Text>
      ) : sinLeer ? (
        <>
          <Text style={texto}>{ES.pedidos.sinLeer}</Text>
          <BotonLleno label={ES.cocina.otraVez} busy={pedidos.isFetching} onPress={() => void pedidos.refetch()} />
        </>
      ) : (
        <ActivityIndicator color={PALETTE.accion} />
      ),
    pie: null,
    atras: null,
  });
}
