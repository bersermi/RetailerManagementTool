import { router } from 'expo-router';
import { ActivityIndicator, Text, View } from 'react-native';

import { useKitchen, usePoderes, useSala, useSuRol } from '@/api/hooks';
import { seDibuja } from '@/api/poderes';
import { useEnVivo } from '@/lib/enVivo';
import { useAhora } from '@/lib/useAhora';
import { useSenal } from '@/lib/useSenal';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { PALETTE, SIZE } from '@/theme/palette';
import { Banda } from '@/ui/Banda';
import { BotonLleno } from '@/ui/BotonLleno';
import { SalaDelDia } from '@/ui/SalaDelDia';
import { SinSenal } from '@/ui/SinSenal';

// ============================================================================
// *MESAS*, `/mesas`: which are free, who is at the others and what they owe. Card 197 of the board, on
// `0127` and `0128`; ⚠️ off for everyone while Wera's switch `mesas` is off. The room is `@/ui/SalaDelDia`'s.
// ⚠️ Whoever takes orders opens and frees them; whoever does not, looks.
// ⚠️ KEPT ON THE PHONE (`PERSISTED_KEYS`): with no signal the room is there, and what she does waits.
// ============================================================================

const ESPERA_MS = 8_000;

export default function Mesas() {
  const t = ES.sala;
  const kitchen = useKitchen();
  const kitchenId = kitchen?.id ?? null;
  const sala = useSala(kitchenId);
  const rol = useSuRol(kitchenId).data;
  const poderes = usePoderes(kitchenId);
  const ahora = useAhora(20_000);
  const senal = useSenal();

  const mesas = sala.data;
  useEnVivo(mesas?.seOfrece === true ? kitchenId : null);
  const plano = mesas?.planos.find((p) => p.zonas.some((z) => 0 < z.mesas.length)) ?? mesas?.planos[0];
  const lleva = rol === 'owner' || rol === 'manager';
  const aPlano = () => router.push('/plano');
  const banda = (
    <Banda
      titulo={t.titulo}
      antetitulo={kitchen?.displayName ?? null}
      volver={{ label: t.volver, onPress: () => (router.canGoBack() ? router.back() : router.replace('/')) }}
    />
  );
  const texto = { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta } as const;
  // Those whose table was taken off the plan are drawn too, so a plan left with none is not *no tables yet*.
  const hay = plano !== undefined && (plano.zonas.some((z) => 0 < z.mesas.length) || (mesas?.sentadas ?? []).some((s) => s.lugarId === plano.lugarId));

  if (mesas?.seOfrece !== true || plano === undefined || !hay) {
    return (
      <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
        {banda}
        <View style={{ padding: SIZE.space * 2, gap: SIZE.space }}>
          {mesas !== undefined ? (
            <>
              <Text style={texto}>{!mesas.seOfrece ? ES.plano.apagado : lleva ? t.ninguna : t.ningunaAyudante}</Text>
              {mesas.seOfrece && lleva && <BotonLleno variante="principal" label={t.ponerlas} onPress={aPlano} />}
            </>
          ) : senal === false ? (
            <Text style={texto}>{t.sinDatos}</Text>
          ) : sala.isError ? (
            <>
              <Text style={texto}>{ES.plano.sinLeer}</Text>
              <BotonLleno label={ES.cocina.otraVez} busy={sala.isFetching} onPress={() => void sala.refetch()} />
            </>
          ) : (
            <ActivityIndicator color={PALETTE.accion} />
          )}
        </View>
      </View>
    );
  }

  const { rechazo } = sala;
  // A phone may say it has a network and reach nothing: what has waited a while is said, whatever it says.
  const espera = sala.porEnviar.some((e) => ESPERA_MS < ahora.getTime() - new Date(e.en).getTime());
  const porque = rechazo?.resultado === 'ocupada' ? t.noSeHizo.ocupada : rechazo?.resultado === 'libre' ? t.noSeHizo.libre : t.noSeHizo.otro;
  return (
    <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
      <SalaDelDia
        plano={plano}
        sentadas={mesas.sentadas ?? []}
        ahora={ahora}
        banda={banda}
        aviso={senal === false || espera ? <SinSenal sinSenal={senal === false} leidoEn={new Date(sala.dataUpdatedAt)} porEnviar={sala.porEnviar} ahora={ahora} /> : null}
        arriba={
          rechazo !== undefined && (
            <View accessibilityLiveRegion="polite" style={{ padding: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.errorSuave }}>
              <Text style={texto}>{porque}</Text>
            </View>
          )
        }
        onPaso={seDibuja(poderes, 'pedir') ? sala.hacer : null}
        onAcomodar={lleva ? aPlano : null}
      />
    </View>
  );
}
