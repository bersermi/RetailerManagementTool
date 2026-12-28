import { router, useIsFocused } from 'expo-router';
import { ScrollView, View } from 'react-native';

import { useKitchen, useLlaveSellar } from '@/api/hooks';
import { useAhora } from '@/lib/useAhora';
import { useSellosDeHoy } from '@/lib/useSellosDeHoy';
import { ES } from '@/strings';
import { PALETTE, SIZE } from '@/theme/palette';
import { useAncha } from '@/theme/useAncha';
import { Banda } from '@/ui/Banda';
import { BotonLleno } from '@/ui/BotonLleno';
import { ClienteDeTarjeta } from '@/ui/ClienteDeTarjeta';
import { CodigoParaSellar, PieDelCodigo } from '@/ui/CodigoParaSellar';
import { DosLados } from '@/ui/DosLados';
import { Llega } from '@/ui/Llega';
import { PantallaDeClientes } from '@/ui/PantallaDeClientes';
import { SellosDeHoy } from '@/ui/SellosDeHoy';
import { Text } from '@/ui/Texto';

// ============================================================================
// *SELLAR* — THIS PHONE'S CODE, AND WHAT HAPPENS WITH IT (G10, G16, G19; the family-shell page's
// `cSellar`). Plan task `10.9e-ii`.
//   - THE CODE: this phone's key (`register_kitchen_key`, asked once and kept — `useLlaveSellar`), the QR
//     (`WERA1:c:<key>:<six digits>`) and its six digits, worked out ON THE PHONE every minute
//     (`@/lib/codigo`, RFC 6238), with *Cambia en 0:42* and a bar — ⚠️ WITH NO SIGNAL TOO: that is the
//     ruling. A neighbour scans it from Itacate (`stamp_with_code`, `10.9e-iii`), and the database checks
//     it against this phone's secret at that moment; a code lives its minute and the one before.
//   - *ESCANEAR A TU CLIENTE* (`/escanear`): her code, the other way round.
//   - TODAY'S LINES, as they happen: read every five seconds while the screen is up (`kitchen_card`) —
//     *Ana R. · sello 3 de 8*, *Laura · cobra su premio: una comida corrida · entrégaselo* — each new one
//     said in a toast too; then the scans still on this phone and the ones that went late and gave
//     nothing (`@/api/cola`).
// ⚠️ A PHONE WHOSE CLOCK RUNS FAR OFF SHOWS A CODE THE DATABASE WILL NOT TAKE (the review of `10.9e-i`):
// only this minute and the one before fit. Phones set their clocks from the network; nothing here
// corrects one. NO CHECK CAN SEE THIS SCREEN (ADR-035 §2.11): the phone is its instrument.
// ⚠️ SINCE card wera-mx/pendientes#55, IN A WIDE WINDOW: the code large at the left, with the window
// that faces the customers (`@/ui/PantallaDeClientes`); her customer's code (`@/ui/ClienteDeTarjeta`)
// and today's lines at the right. Nothing on a phone changed.
// ============================================================================

export default function Sellar() {
  const kitchen = useKitchen();
  const kitchenId = kitchen?.id ?? null;
  const llave = useLlaveSellar(kitchenId);
  const ancha = useAncha();
  const ahora = useAhora(30_000);
  const { card, leyendo } = useSellosDeHoy(kitchenId, useIsFocused(), ahora);
  const volver = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const banda = <Banda titulo={ES.sellar.titulo} antetitulo={kitchen?.displayName ?? null} volver={{ label: ES.sellar.volver, onPress: volver }} />;
  const hoy = <SellosDeHoy kitchenId={kitchenId} card={card} leyendo={leyendo} ahora={ahora} />;

  if (ancha) {
    return (
      <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
        {banda}
        <DosLados
          izquierda={
            <>
              <Text style={{ fontSize: SIZE.bodySize, color: PALETTE.tintaApagada }}>{ES.sellar.detalle}</Text>
              <CodigoParaSellar llave={llave} lado={300} />
              <PieDelCodigo llave={llave} />
              <PantallaDeClientes />
            </>
          }
          derecha={
            <>
              <ClienteDeTarjeta enCaja="/sellar" />
              {hoy}
            </>
          }
        />
      </View>
    );
  }
  return (
    <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
      {banda}
      <ScrollView contentContainerStyle={{ padding: SIZE.space * 1.5, paddingBottom: SIZE.space * 6, gap: SIZE.space * 1.5 }}>
        <Text style={{ fontSize: SIZE.bodySize, color: PALETTE.tintaApagada }}>{ES.sellar.detalle}</Text>
        <Llega i={0}>
          <CodigoParaSellar llave={llave} lado={200} />
        </Llega>
        <Llega i={1}>
          <BotonLleno variante="principal" icon="camera-outline" label={ES.sellar.escanear} onPress={() => router.push('/escanear')} />
        </Llega>
        <PieDelCodigo llave={llave} />
        <Llega i={2}>{hoy}</Llega>
      </ScrollView>
    </View>
  );
}
