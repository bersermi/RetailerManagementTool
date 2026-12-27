import { useKeepAwake } from 'expo-keep-awake';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useComandas, useKitchen, usePoderes, useServicios, useSuRol } from '@/api/hooks';
import { seDibuja } from '@/api/poderes';
import { deQuien, enColumnas, tablero, terminadas, type EnPantalla } from '@/lib/comandas';
import { useEnVivo } from '@/lib/enVivo';
import { useNota } from '@/lib/NotaProvider';
import { usaPedidos } from '@/lib/pedidos';
import { deviceStore, readKey, writeKey } from '@/lib/store';
import { useAhora } from '@/lib/useAhora';
import { useSenal } from '@/lib/useSenal';
import { ES } from '@/strings';
import { PALETTE, SIZE } from '@/theme/palette';
import { useLetraGrande } from '@/theme/useLetraGrande';
import { AsiFuncionaVacia } from '@/ui/AsiFunciona';
import { Banda } from '@/ui/Banda';
import { BotonLleno } from '@/ui/BotonLleno';
import { DejarDeUsar } from '@/ui/DejarDeUsar';
import { Ficha } from '@/ui/Ficha';
import { Segmento } from '@/ui/Segmento';
import { SinSenal } from '@/ui/SinSenal';
import { TarjetaDeComanda } from '@/ui/TarjetaDeComanda';
import { Text } from '@/ui/Texto';

// ============================================================================
// *COMANDAS*, `/comandas`: what the kitchen has to make, what is due first on top. Card 210 of the board, on `0136`;
// ⚠️ off for everyone while Wera's switch `comandas` is off.
// ⚠️ ONE UNDER THE OTHER ON A PHONE, AS MANY COLUMNS AS FIT on a tablet and a computer, read from left to right.
// ⚠️ THE STATION IS THIS DEVICE'S (`estacionKey`): the one at the bar stays at the bar when it is opened again.
// ⚠️ THE SCREEN DOES NOT GO DARK while this is open: nobody wakes it with dough on their hands.
// ⚠️ A mark is drawn at once and sent after, with signal or without; the toast takes it back.
// ⚠️ Whoever's post does not cook looks, and marks nothing.
// NO CHECK CAN SEE THIS SCREEN (ADR-035 §2.11).
// ============================================================================

const ESPERA_MS = 8_000;
/** What a card needs to be read from two steps away. */
const ANCHO_DE_TARJETA = 300;
/** A finished card leaves and the next takes its place: a second tap of the same finger was not for that one. */
const DOBLE_MS = 600;
/** Past this many finished ones nobody is looking for one. */
const LISTAS_HASTA = 30;

const estacionKey = (kitchenId: string) => `cocina.estacion.${kitchenId}`;

export default function Comandas() {
  const kitchen = useKitchen();
  return kitchen === null ? null : <LasComandas key={kitchen.id} kitchenId={kitchen.id} nombre={kitchen.displayName} />;
}

function LasComandas({ kitchenId, nombre }: { kitchenId: string; nombre: string }) {
  const t = ES.comandas;
  useKeepAwake();
  const lectura = useComandas(kitchenId);
  const rol = useSuRol(kitchenId).data;
  const usa = usaPedidos(useServicios(kitchenId).data);
  const poderes = usePoderes(kitchenId);
  const ahora = useAhora(15_000);
  const senal = useSenal();
  const insets = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  const { avisar } = useNota();
  const [ancho, setAncho] = useState(0);
  const [viendo, setViendo] = useState<'porHacer' | 'listas'>('porHacer');
  const [guardada, setGuardada] = useState<string | null>(() => readKey(deviceStore(), estacionKey(kitchenId)));

  const seFue = useRef(0);
  const grande = useLetraGrande();

  const { data } = lectura;
  useEnVivo(data?.seOfrece === true ? kitchenId : null);
  const lleva = rol === 'owner' || rol === 'manager';
  const texto = { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta } as const;
  const banda = <Banda titulo={t.titulo} antetitulo={nombre} volver={{ label: t.volver, onPress: () => (router.canGoBack() ? router.back() : router.replace('/')) }} />;

  if (data?.seOfrece !== true) {
    return (
      <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
        {banda}
        <View style={{ padding: SIZE.space * 2, gap: SIZE.space }}>
          {data !== undefined ? (
            <Text style={texto}>{t.apagado}</Text>
          ) : senal === false ? (
            <Text style={texto}>{t.sinDatos}</Text>
          ) : lectura.isError ? (
            <>
              <Text style={texto}>{t.sinLeer}</Text>
              <BotonLleno label={ES.cocina.otraVez} busy={lectura.isFetching} onPress={() => void lectura.refetch()} />
            </>
          ) : (
            <ActivityIndicator color={PALETTE.accion} />
          )}
        </View>
      </View>
    );
  }

  const { estaciones, comandas } = data;
  // One she took off is no station: everything is drawn, never an empty screen.
  const estacion = estaciones.some((e) => e.id === guardada) ? guardada : null;
  const haciendo = tablero(comandas, estacion, estaciones, ahora);
  const acabadas = terminadas(comandas, estacion, estaciones);
  const vistas = viendo === 'porHacer' ? haciendo : acabadas.slice(0, LISTAS_HASTA);
  const lado = SIZE.space;
  const columnas = Math.max(1, Math.floor((ancho - lado) / (ANCHO_DE_TARJETA * Math.min(fontScale, 1.6) + lado)));
  const espera = lectura.porEnviar.some((e) => ESPERA_MS < ahora.getTime() - new Date(e.en).getTime());

  function elegir(id: string | null) {
    setGuardada(id);
    writeKey(deviceStore(), estacionKey(kitchenId), id ?? '');
  }

  function marcar({ comanda }: EnPantalla, lineas: readonly string[], hecho: boolean) {
    if (Date.now() - seFue.current < DOBLE_MS) return;
    lectura.marcar({ pedido: comanda.id, lineas, hecho });
    const quien = deQuien(comanda);
    // One line of several says it by itself, and a toast for each would cover the board.
    if (hecho && viendo === 'porHacer' && haciendo.find((x) => x.comanda.id === comanda.id)?.lineas.some((l) => l.canceladaEn === null && l.hechaEn === null && !lineas.includes(l.id))) return;
    seFue.current = Date.now();
    avisar(
      hecho ? t.marcada(quien) : t.regresada(quien),
      () => {
        lectura.marcar({ pedido: comanda.id, lineas, hecho: !hecho });
        return Promise.resolve(null);
      },
      { hecho: t.deshecho, fallo: (porque) => porque },
    );
  }

  const marca = seDibuja(poderes, 'comandas');
  return (
    <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + SIZE.space * 2 }}>
        {banda}
        <View onLayout={(e) => setAncho(e.nativeEvent.layout.width)} style={{ paddingHorizontal: lado, gap: SIZE.space }}>
          {(senal === false || espera) && <SinSenal sinSenal={senal === false} leidoEn={new Date(lectura.dataUpdatedAt)} porEnviar={lectura.porEnviar} ahora={ahora} />}
          <Segmento
            mitades={[
              { valor: 'porHacer', label: t.porHacer, cuenta: grande ? 0 : haciendo.length, cuentaAyuda: t.cuantas(haciendo.length) },
              { valor: 'listas', label: t.listas },
            ]}
            valor={viendo}
            onCambio={setViendo}
          />
          {0 < estaciones.length && (
            <View accessibilityRole="radiogroup" accessibilityLabel={t.estacion} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap }}>
              <Ficha texto={t.todas} on={estacion === null} disabled={false} onPress={() => elegir(null)} />
              {estaciones.map((e) => (
                <Ficha key={e.id} texto={e.nombre} on={e.id === estacion} disabled={false} onPress={() => elegir(e.id)} />
              ))}
            </View>
          )}
          {viendo === 'porHacer' && <AsiFuncionaVacia kitchenId={kitchenId} servicio="comandas" vacia={vistas.length === 0} />}
          {vistas.length === 0 ? (
            <Text style={{ ...texto, paddingVertical: SIZE.space * 2, textAlign: 'center', color: PALETTE.tintaApagada }}>{viendo === 'porHacer' ? t.nadaPorHacer : t.nadaListo}</Text>
          ) : (
            0 < ancho && (
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: lado }}>
                {enColumnas(vistas, columnas).map((columna, i) => (
                  <View key={i} style={{ flex: 1, gap: lado }}>
                    {columna.map((en) => (
                      <TarjetaDeComanda key={en.comanda.id} en={en} onMarcar={marca ? (lineas, hecho) => marcar(en, lineas, hecho) : null} />
                    ))}
                  </View>
                ))}
              </View>
            )
          )}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap, paddingTop: SIZE.space }}>
            {seDibuja(poderes, 'agotar') && <BotonLleno variante="discreto" label={t.agotar} onPress={() => router.push('/platillos')} />}
            {lleva && <BotonLleno variante="discreto" label={estaciones.length === 0 ? t.ponerEstaciones : t.cambiarEstaciones} onPress={() => router.push('/estaciones')} />}
          </View>
          {rol === 'owner' && usa && <DejarDeUsar kitchenId={kitchenId} servicio="comandas" />}
        </View>
      </ScrollView>
    </View>
  );
}
