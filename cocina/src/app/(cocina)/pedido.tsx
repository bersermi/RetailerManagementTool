import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Text } from 'react-native';

import { useKitchen, usePedidos } from '@/api/hooks';
import { hoyDePedidos, pendiente } from '@/lib/pedidos';
import { useAhora } from '@/lib/useAhora';
import { ES } from '@/strings';
import { PALETTE, SIZE } from '@/theme/palette';
import { Banda } from '@/ui/Banda';
import { BotonLleno } from '@/ui/BotonLleno';
import { DetalleDePedido, PasoDePedido } from '@/ui/DetalleDePedido';
import { PantallaConPie } from '@/ui/PantallaConPie';

// ============================================================================
// ONE ORDER ON A PHONE'S SCREEN OF ITS OWN (`/pedido?id=…`, and `&dia=` when it was opened from
// yesterday's). Card 137 of the board; a wide window draws it beside the list. Handed over, it goes
// back to the list, where the next one waits.
// ============================================================================

function volver() {
  if (router.canGoBack()) router.back();
  else router.replace('/pedidos');
}

export default function UnPedido() {
  const { id, dia } = useLocalSearchParams<{ id: string; dia?: string }>();
  const kitchen = useKitchen();
  const kitchenId = kitchen?.id ?? null;
  const pedidos = usePedidos(kitchenId, { activa: true, dia: dia ?? null });
  const ahora = useAhora(60_000);
  const leidos = pedidos.data;
  const pedido = leidos?.pedidos.find((p) => p.id === id);
  const sinLeer = pedidos.isError || pedidos.fetchStatus === 'paused';
  const texto = { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta } as const;

  return (
    <PantallaConPie
      banda={
        <Banda
          titulo={pedido === undefined ? ES.pedidos.titulo : ES.pedidos.pedido(pedido.folio)}
          antetitulo={kitchen?.displayName ?? null}
          volver={{ label: ES.pedidos.titulo, onPress: volver }}
        />
      }
      pie={
        pedido !== undefined && kitchenId !== null && pendiente(pedido) ? (
          <PasoDePedido
            kitchenId={kitchenId}
            pedido={pedido}
            onListo={(estado) => {
              if (estado === 'entregado') volver();
            }}
          />
        ) : null
      }
      gap={SIZE.space * 1.5}
    >
      {leidos !== undefined && pedido !== undefined ? (
        <DetalleDePedido pedido={pedido} hoy={hoyDePedidos(leidos, ahora)} />
      ) : leidos !== undefined ? (
        <Text style={texto}>{ES.pedidos.yaNoEsta}</Text>
      ) : sinLeer ? (
        <>
          <Text style={texto}>{ES.pedidos.sinLeer}</Text>
          <BotonLleno label={ES.cocina.otraVez} busy={pedidos.isFetching} onPress={() => void pedidos.refetch()} />
        </>
      ) : (
        <ActivityIndicator color={PALETTE.accion} />
      )}
    </PantallaConPie>
  );
}
