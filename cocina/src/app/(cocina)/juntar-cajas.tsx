import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { LO_MAS, type Caja } from '@/api/caja';
import { deLaCocina, porEnviarSolos } from '@/api/cola';
import { useJuntarCajas, useKitchen, usePoderes, useServicios, useSuRol, useVerJuntas } from '@/api/hooks';
import { parsePesos } from '@/api/listing';
import { useAuth } from '@/auth/AuthProvider';
import { formatMXN } from '@/format/mxn';
import { cierreDe, conteosTexto, esperanPin, parejaTexto, resultadoTexto, suyaTexto } from '@/lib/caja';
import { useCola } from '@/lib/cola';
import { tieneHistorial } from '@/lib/historial';
import { newId } from '@/lib/ids';
import { useNota } from '@/lib/NotaProvider';
import { faltaPinTexto, porPedir } from '@/lib/porAutorizar';
import { useAhora } from '@/lib/useAhora';
import { useSenal } from '@/lib/useSenal';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { letraEncabezado } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { useLetraGrande } from '@/theme/useLetraGrande';
import { Banda } from '@/ui/Banda';
import { BotonLleno } from '@/ui/BotonLleno';
import { Campo } from '@/ui/Campo';
import { Ficha } from '@/ui/Ficha';
import { PantallaConPie } from '@/ui/PantallaConPie';
import { Text } from '@/ui/Texto';

// ============================================================================
// *SON EL MISMO CAJÓN*: two phones with no signal opened the same drawer, and its float is counted twice. Card 211 of the
// board, on `0147`. Its doors are *Caja* and *Ventas y cortes* (`@/ui/CajasJuntas`).
//
// ⚠️ JOINING CAN HIDE MONEY THAT IS MISSING, so what there is missing or left over is shown as it is and as it would be, side by
// side, before she can say yes; and two that were each counted with money in them are said to look like two drawers.
// ⚠️ THE FIGURES ARE THE DATABASE'S (`join_tills` with `preview`): nothing here adds them up.
// ⚠️ WHOEVER RUNS THE KITCHEN ALONE, and with signal.
// NO CHECK CAN SEE THIS SCREEN (ADR-035 §2.11); its rules are `@/lib/caja`'s.
// ============================================================================

/** What she typed is asked for once she stops. */
const CALLA_MS = 500;

export default function JuntarCajas() {
  const { una = '', otra = '' } = useLocalSearchParams<{ una?: string; otra?: string }>();
  const kitchen = useKitchen();
  const kitchenId = kitchen?.id ?? null;
  const rol = useSuRol(kitchenId).data;
  const servicios = useServicios(kitchenId).data;
  const poderes = usePoderes(kitchenId);
  const suya = tieneHistorial(rol, servicios, poderes);
  const userId = useAuth().session?.user.id ?? null;
  const cola = useCola();
  const ahora = useAhora(60_000);
  const sinSenal = useSenal() === false;
  const { avisar } = useNota();
  const { juntar, busy } = useJuntarCajas(kitchenId);
  const grande = useLetraGrande();
  /** One of the two floats, or what she types. */
  const [elegido, setElegido] = useState<number | 'otra' | null>(null);
  const [escrito, setEscrito] = useState('');
  const [dicho, setDicho] = useState<number | null>(null);
  const [problema, setProblema] = useState<string | null>(null);

  const tecleado = escrito.trim() === '' ? null : parsePesos(escrito);
  const suyo = tecleado === null || tecleado > LO_MAS ? null : tecleado;
  useEffect(() => {
    const reloj = setTimeout(() => setDicho(suyo), CALLA_MS);
    return () => clearTimeout(reloj);
  }, [suyo]);
  const fondo = elegido === 'otra' ? dicho : elegido;
  // ⚠️ Until she says one, the two are read with any: what they would come to is not drawn.
  const lectura = useVerJuntas(suya ? kitchenId : null, una, otra, fondo ?? 0);
  // The same tap again is the same joining; with another float, it is another.
  const [intento, setIntento] = useState<{ readonly fondo: number; readonly id: string } | null>(null);

  if ((rol !== undefined && servicios !== undefined && !suya) || una === '' || otra === '') return <Redirect href="/" />;

  const t = ES.caja.juntar;
  const texto = { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta } as const;
  const quieto = { fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada } as const;
  const volver = () => (router.canGoBack() ? router.back() : router.replace('/caja'));
  const leido = lectura.data;
  const antes = leido?.k === 'ver' ? leido.antes : [];
  const [a, b] = antes;
  const fondos = [...new Set(antes.map((c) => c.fondo).filter((f) => f !== null))];
  const listas = leido?.k === 'ver' && fondo !== null && !lectura.isPlaceholderData && !(elegido === 'otra' && suyo !== dicho);
  const envios = deLaCocina(cola, userId, kitchenId);
  const conPin = esperanPin(porPedir(envios), antes);
  const cierres = antes.map((c) => cierreDe(c)?.contado ?? 0);

  async function si() {
    if (busy) return;
    if (sinSenal) return setProblema(t.sinSenal);
    if (fondo === null) return setProblema(t.eligeFondo);
    // Still being worked out: she says yes to what she has seen.
    if (!listas) return;
    const suId = intento?.fondo === fondo ? intento.id : newId();
    setIntento({ fondo, id: suId });
    setProblema(null);
    const fallo = await juntar({ id: suId, una, otra, fondo });
    if (fallo !== null) {
      // Taken apart since: her next tap is another joining.
      if (fallo === t.porque.separadas) setIntento(null);
      return setProblema(fallo);
    }
    avisar(t.listo);
    volver();
  }

  const elegir = (cual: number | 'otra') => {
    setElegido(cual);
    setProblema(null);
  };
  const banda = <Banda titulo={t.titulo} antetitulo={kitchen?.displayName ?? null} volver={{ label: ES.caja.volver, onPress: volver }} />;

  if (leido === undefined || leido.k !== 'ver' || a === undefined || b === undefined) {
    const sinLeer = lectura.isError || lectura.fetchStatus === 'paused';
    return (
      <PantallaConPie banda={banda} pie={null} gap={SIZE.space * 1.5}>
        {leido !== undefined ? (
          <Text accessibilityRole="alert" style={texto}>
            {t.porque[leido.k === 'no' ? (leido.porque ?? 'no') : 'ya']}
          </Text>
        ) : sinLeer ? (
          <>
            <Text accessibilityRole="alert" style={texto}>
              {sinSenal ? t.sinSenal : t.sinLeer}
            </Text>
            <BotonLleno label={ES.cocina.otraVez} busy={lectura.isFetching} onPress={() => void lectura.refetch()} />
          </>
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: SIZE.rowGap }}>
            <ActivityIndicator color={PALETTE.accion} />
            <Text style={{ ...texto, color: PALETTE.tintaApagada }}>{t.leyendo}</Text>
          </View>
        )}
      </PantallaConPie>
    );
  }

  const pie = (
    <>
      {problema !== null && (
        <Text accessibilityLiveRegion="polite" style={{ ...texto, fontWeight: '600', color: PALETTE.error }}>
          {problema}
        </Text>
      )}
      <BotonLleno variante="principal" label={leido.dosConteos ? t.juntarIgual : t.juntar} busy={busy || (fondo !== null && lectura.isFetching)} onPress={() => void si()} />
    </>
  );

  return (
    <PantallaConPie bajoLaCaja={SIZE.tapTarget + SIZE.space * 2} banda={banda} pie={pie} gap={SIZE.space * 1.5}>
      <Text style={texto}>{t.intro(parejaTexto([a, b], ahora))}</Text>
      {leido.dosConteos && (
        <View accessibilityRole="alert" style={{ padding: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.marcaSuave }}>
          <Text style={{ ...texto, fontWeight: '600' }}>{t.dosConteos(formatMXN(cierres[0] ?? 0), formatMXN(cierres[1] ?? 0))}</Text>
        </View>
      )}
      <View style={{ gap: SIZE.rowGap }}>
        <Text style={{ ...texto, fontWeight: '600' }}>{t.fondo}</Text>
        <Text style={quieto}>{t.fondoAyuda}</Text>
        <View accessibilityRole="radiogroup" accessibilityLabel={t.fondo} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap }}>
          {fondos.map((f) => (
            <Ficha key={f} texto={f === 0 ? t.vacio : formatMXN(f)} on={elegido === f} disabled={busy} onPress={() => elegir(f)} />
          ))}
          <Ficha texto={t.otra} on={elegido === 'otra'} disabled={busy} onPress={() => elegir('otra')} />
        </View>
        {elegido === 'otra' && (
          <Campo
            label={t.otraCual}
            placeholder={ES.caja.fondoEjemplo}
            value={escrito}
            autoFocus
            keyboardType="decimal-pad"
            inputMode="decimal"
            autoComplete="off"
            onChangeText={(x) => {
              setEscrito(x);
              setProblema(null);
            }}
          />
        )}
        {elegido === 'otra' && escrito.trim() !== '' && suyo === null && <Text style={{ ...quieto, color: PALETTE.error }}>{ES.caja.totalMal(formatMXN(LO_MAS))}</Text>}
      </View>
      <View style={{ gap: SIZE.space, flexDirection: grande ? 'column' : 'row', alignItems: 'stretch' }}>
        <Lado titulo={t.ahora} cajas={antes} ahora={ahora} varias />
        <Lado titulo={t.juntas} cajas={listas ? [leido.caja] : []} ahora={ahora} espera={fondo !== null && !listas && !sinSenal} />
      </View>
      {conPin.map((p) => (
        <Text key={p.clave} style={{ ...texto, fontWeight: '600', color: PALETTE.marca }}>
          {t.noCuentan(faltaPinTexto(p, null))}
        </Text>
      ))}
      {porEnviarSolos(envios).length > 0 && <Text style={{ ...texto, fontWeight: '600', color: PALETTE.marca }}>{t.porEnviar}</Text>}
      <Text style={quieto}>{`${t.otrosTelefonos} ${t.seGuarda}`}</Text>
    </PantallaConPie>
  );
}

/** One side of it: each till with what is missing or left over, and its counts along the day. */
function Lado({ titulo, cajas, ahora, varias = false, espera = false }: { titulo: string; cajas: readonly Caja[]; ahora: Date; varias?: boolean; espera?: boolean }) {
  const quieto = { fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada } as const;
  return (
    <View accessibilityLiveRegion="polite" style={{ ...(useLetraGrande() ? null : { flex: 1 }), minWidth: 0, gap: SIZE.space, padding: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: varias ? PALETTE.superficie : PALETTE.accionSuave }}>
      <Text accessibilityRole="header" style={{ ...letraEncabezado(SIZE), color: PALETTE.tinta }}>
        {titulo}
      </Text>
      {espera && <ActivityIndicator color={PALETTE.accion} />}
      {!espera && cajas.length === 0 && <Text style={quieto}>{ES.caja.juntar.eligeFondo}</Text>}
      {cajas.map((c) => {
        const cierre = cierreDe(c);
        const estado = cierre === null ? ES.caja.juntar.sigueAbierta : ES.caja.juntar.quedaCerrada;
        return (
          <View key={c.id} accessible style={{ gap: 2 }}>
            <Text style={quieto}>{varias ? `${suyaTexto(c, ahora)}${cierre === null ? '' : ` · ${ES.caja.cerrada}`}` : estado}</Text>
            <Text style={{ fontSize: SIZE.bodySize, lineHeight: 22, fontWeight: '700', fontVariant: ['tabular-nums'], color: cierre === null || cierre.diferencia === 0 ? PALETTE.tinta : PALETTE.marca }}>{resultadoTexto(c)}</Text>
            {cierre !== null && <Text style={quieto}>{ES.caja.contaste(formatMXN(cierre.contado))}</Text>}
            {conteosTexto(c).map((x) => (
              <Text key={x} style={quieto}>
                {x}
              </Text>
            ))}
          </View>
        );
      })}
    </View>
  );
}
