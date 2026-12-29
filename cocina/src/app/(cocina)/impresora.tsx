import { Redirect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useKitchen } from '@/api/hooks';
import { ELIGE_EL_NAVEGADOR, SE_IMPRIME, elegirEnNavegador, vinculadas, type Vinculadas } from '@/lib/impresora';
import { ponerImpresora } from '@/lib/miImpresora';
import { useNota } from '@/lib/NotaProvider';
import type { Renglon } from '@/lib/ticket';
import { ES } from '@/strings';
import { letraEncabezado } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { Banda } from '@/ui/Banda';
import { BotonLleno } from '@/ui/BotonLleno';
import { Fila } from '@/ui/Fila';
import { FilaOpcion } from '@/ui/FilaOpcion';
import { Formulario } from '@/ui/Formulario';
import { Grupo } from '@/ui/Grupo';
import { useImprimir } from '@/ui/ImprimirTicket';
import { volverAMiCocina } from '@/ui/PantallaDeAjustes';
import { Text } from '@/ui/Texto';

// ============================================================================
// *IMPRESORA DE TICKETS*, `/impresora`: which one this device prints on, and a sheet to try it. Card 175 of the board.
// ⚠️ IT DOES NOT PAIR: Android's own settings do, and coming back from them reads the list again.
// NO CHECK CAN SEE A SHEET OF PAPER: the printer is the instrument.
// ============================================================================

/** A sheet with what a cheap printer gets wrong: accents, a long name, amounts to the right, and the large total. */
const hojaDePrueba = (cocina: string): readonly Renglon[] => [
  { k: 'titulo', texto: cocina },
  { k: 'centro', texto: ES.impresora.hoja.titulo },
  { k: 'raya' },
  { k: 'fila', texto: ES.impresora.hoja.platillo, monto: '$1,234.50' },
  { k: 'debajo', texto: ES.impresora.hoja.pide },
  { k: 'raya' },
  { k: 'total', texto: ES.pedidos.total, monto: '$1,234.50' },
  { k: 'raya' },
  { k: 'centro', texto: ES.impresora.hoja.seLee },
];

const abrirBluetooth = () => void Linking.sendIntent('android.settings.BLUETOOTH_SETTINGS').catch(() => Linking.openSettings());

export default function LaImpresora() {
  return SE_IMPRIME ? <Elegir /> : <Redirect href="/mi-cocina" />;
}

function Elegir() {
  const t = ES.impresora;
  const insets = useSafeAreaInsets();
  const cocina = useKitchen()?.displayName ?? '';
  const { impresora, ocupada, imprimir } = useImprimir();
  const { avisar } = useNota();
  const [leidas, setLeidas] = useState<Vinculadas | null>(null);

  const buscar = useCallback(async (pide: boolean) => {
    if (!ELIGE_EL_NAVEGADOR) setLeidas(await vinculadas(pide).catch((): Vinculadas => ({ k: 'fallo', fallo: 'noResponde' })));
  }, []);
  useEffect(() => {
    void buscar(false);
    const sub = AppState.addEventListener('change', (como) => {
      if (como === 'active') void buscar(false);
    });
    return () => sub.remove();
  }, [buscar]);

  const texto = { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta } as const;
  const nota = { ...texto, color: PALETTE.tintaApagada } as const;
  const fallo = leidas?.k === 'fallo' ? leidas.fallo : null;
  const lista = leidas?.k === 'lista' ? leidas.impresoras : null;

  return (
    <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
      <Banda titulo={t.titulo} antetitulo={cocina} volver={{ label: ES.ajustes.volver, onPress: volverAMiCocina }} />
      <Formulario contentContainerStyle={{ padding: SIZE.space * 1.5, paddingBottom: SIZE.space * 3 + insets.bottom, gap: SIZE.space * 1.5 }}>
        <Text style={texto}>{`${t.texto} ${t.soloAqui}`}</Text>

        {impresora !== null && (
          <View style={{ gap: SIZE.space }}>
            <Grupo>
              <Fila icono="printer-outline" titulo={impresora.nombre} />
            </Grupo>
            <BotonLleno
              variante="principal"
              label={ocupada ? t.imprimiendo : t.prueba}
              busy={ocupada}
              onPress={() => {
                void imprimir(hojaDePrueba(cocina)).then((como) => {
                  if (como !== null) avisar(t.quedo[como]);
                });
              }}
            />
            <BotonLleno variante="discreto" label={t.quitar} onPress={() => ponerImpresora(null)} />
          </View>
        )}

        {ELIGE_EL_NAVEGADOR ? (
          <View style={{ gap: SIZE.space }}>
            <Text style={nota}>{t.enNavegador}</Text>
            <BotonLleno
              variante={impresora === null ? 'principal' : 'suave'}
              label={impresora === null ? t.elegir : t.elegirOtra}
              onPress={() => {
                void elegirEnNavegador(t.sinNombre).then((cual) => {
                  if (cual !== null) ponerImpresora(cual);
                });
              }}
            />
          </View>
        ) : (
          <View style={{ gap: SIZE.space }}>
            {fallo !== null && <Text style={texto}>{fallo === 'permiso' ? t.faltaPermiso : t.quedo[fallo]}</Text>}
            {fallo === 'permiso' && <BotonLleno variante="principal" label={t.buscar} onPress={() => void buscar(true)} />}
            {fallo === 'permisoEnAjustes' && <BotonLleno variante="principal" label={t.abrirAjustes} onPress={() => void Linking.openSettings()} />}
            {lista !== null && lista.length > 0 && (
              <>
                <Text accessibilityRole="header" style={{ ...letraEncabezado(SIZE), color: PALETTE.tinta }}>
                  {t.elige}
                </Text>
                <Grupo sinIconos>
                  {lista.map((x) => (
                    <FilaOpcion key={x.id} titulo={x.nombre} elegida={x.id === impresora?.id} onElegir={() => ponerImpresora(x)} />
                  ))}
                </Grupo>
              </>
            )}
            {lista?.length === 0 && <Text style={texto}>{t.ninguna}</Text>}
            {(lista !== null || fallo === 'apagado') && (
              <>
                {lista !== null && <Text style={nota}>{t.comoVincular}</Text>}
                <BotonLleno label={t.abrirBluetooth} onPress={abrirBluetooth} />
              </>
            )}
            {(fallo === 'apagado' || fallo === 'noResponde') && <BotonLleno label={t.buscarOtraVez} onPress={() => void buscar(true)} />}
          </View>
        )}
      </Formulario>
    </View>
  );
}
