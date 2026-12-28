import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { puntoVigente } from '@/api/direccion';
import { useKitchenGiros, useMakeKitchen } from '@/api/hooks';
import { EMPTY_PAGE, colorOf } from '@/api/pagina';
import { DIRECTIONS_MAX, checkAddress } from '@/api/place';
import { draftFrom, pasoUno } from '@/api/registro';
import { useAuth } from '@/auth/AuthProvider';
import { quienEntro } from '@/auth/quien';
import { useBorrador } from '@/lib/borrador';
import { useNota } from '@/lib/NotaProvider';
import { tarjetaPropuesta } from '@/lib/propuestas';
import { borradorDe, condicionDe, previaDe, revisarBorrador, type Borrador } from '@/lib/tarjeta';
import { useDondeEsta } from '@/lib/useGoogle';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { letraEncabezado } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { Banda } from '@/ui/Banda';
import { BotonLleno } from '@/ui/BotonLleno';
import { Campo } from '@/ui/Campo';
import { CamposDeTarjeta } from '@/ui/CamposDeTarjeta';
import { Direccion } from '@/ui/Direccion';
import { Formulario } from '@/ui/Formulario';
import { Giros } from '@/ui/Giros';
import { MapaFijo } from '@/ui/MapaFijo';
import { sinPuntoPara } from '@/ui/PantallaDireccion';
import { Salidas } from '@/ui/Salidas';
import { TarjetaDeLealtad } from '@/ui/TarjetaDeLealtad';
import { Text } from '@/ui/Texto';

// ============================================================================
// A NEW KITCHEN IN A WIDE WINDOW (card wera-mx/pendientes#59; the page the owner approved on
// 2026-12-25): the phone's two steps and her loyalty card on one screen, her card drawn as she
// fills it. The draft, its checks and the calls are the phone's (`@/lib/borrador`,
// `@/api/registro`); only the card's draft is this screen's.
//
// ⚠️ THE CARD NEVER HOLDS HER KITCHEN BACK: *Dejar la tarjeta para después* leaves it out, and one
// that fails to save after her kitchen is made is said in a toast, on *Hoy*, where it can be opened.
//
// ⚠️ Her kitchen made, the guard takes her to *Hoy* and not to *¿Qué más quieres usar?*: what that
// screen offers first, her card, was asked here, and the rest is in *Mi cocina*.
// ============================================================================
export function CocinaNueva() {
  const { session } = useAuth();
  const { avisar } = useNota();
  const giros = useKitchenGiros();
  const { valor: borrador, cambiar, elegido, elegir } = useBorrador();
  const { make, busy } = useMakeKitchen(() => avisar(ES.registro.juntos.noQuedo));
  const [tarjeta, setTarjeta] = useState<Borrador>(() => borradorDe(null));
  const [problema, setProblema] = useState<string | null>(null);
  const [hecho, setHecho] = useState(false);
  const propio = puntoVigente(borrador);
  const donde = useDondeEsta(propio !== null ? null : borrador.address, elegido);
  const quien = quienEntro(session?.user);
  const lista = giros.data ?? [];
  const previa = previaDe(tarjeta);
  const ocupado = busy || hecho;

  async function registrar(conTarjeta: boolean) {
    if (ocupado) return;
    const paso = pasoUno(borrador);
    if (paso !== null) return setProblema(paso === 'name' ? ES.registro.errores.nombre : ES.registro.errores.giro);
    const falta = checkAddress(borrador.address);
    if (falta !== null) return setProblema(ES.address.issues[falta]);
    const suTarjeta = conTarjeta ? revisarBorrador(tarjeta) : null;
    if (suTarjeta !== null) return setProblema(suTarjeta);
    const draft = draftFrom(borrador, donde.kind === 'punto' ? donde.google : null);
    if (draft === null) return setProblema(ES.api.errors.unknown);
    setProblema(null);
    const fallo = await make(
      draft,
      conTarjeta
        ? {
            premio: tarjeta.premio,
            sellos: tarjeta.sellos as number,
            dias: tarjeta.dias as number,
            alDia: tarjeta.alDia,
            desdePrimero: tarjeta.desdePrimero,
            condicion: condicionDe(tarjeta),
          }
        : null,
    );
    if (fallo === null) setHecho(true);
    else setProblema(fallo);
  }

  const hoja = { flex: 1, gap: SIZE.space, padding: SIZE.space * 1.5, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie } as const;
  const titulo = { ...letraEncabezado(SIZE), color: PALETTE.tinta } as const;
  const rotulo = { fontSize: SIZE.smallSize, fontWeight: '600', color: PALETTE.tintaApagada } as const;
  const quiet = { fontSize: SIZE.bodySize, color: PALETTE.tintaApagada } as const;

  return (
    <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
      <Banda
        titulo={ES.registro.juntos.titulo}
        antetitulo={ES.registro.antetitulo}
        volver={{ label: ES.registro.volver, onPress: () => (router.canGoBack() ? router.back() : router.replace('/empezar')) }}
      />
      <Formulario contentContainerStyle={{ paddingHorizontal: SIZE.space * 1.5, paddingBottom: SIZE.space * 2, gap: SIZE.space }}>
        {quien !== null && <Text style={quiet}>{ES.registro.quien(quien)}</Text>}
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: SIZE.space }}>
          <View style={hoja}>
            <Text style={titulo}>{ES.registro.juntos.cocina}</Text>
            <Campo
              label={ES.registro.nombre}
              placeholder={ES.registro.nombreEjemplo}
              value={borrador.name}
              onChangeText={(name) => cambiar({ name })}
              autoCapitalize="words"
              autoCorrect={false}
              editable={!ocupado}
            />
            <Text style={rotulo}>{ES.registro.giro}</Text>
            {lista.length > 0 ? (
              <Giros pares giros={lista} chosen={borrador.giro} onChoose={(giro) => cambiar({ giro })} disabled={ocupado} />
            ) : giros.isError ? (
              <>
                <Text style={{ fontSize: SIZE.bodySize, color: PALETTE.tinta }}>{ES.registro.giroSinLeer}</Text>
                <BotonLleno label={ES.cocina.otraVez} busy={giros.isFetching} onPress={() => void giros.refetch()} />
              </>
            ) : (
              <ActivityIndicator color={PALETTE.accion} />
            )}
            <Text style={{ ...titulo, marginTop: SIZE.rowGap }}>{ES.registro.donde}</Text>
            <Direccion
              enPares
              value={borrador.address}
              onChange={(address, pick) => {
                cambiar({ address });
                if (pick !== undefined) elegir(pick);
              }}
              editable={!ocupado}
            />
            <MapaFijo
              punto={propio ?? (donde.kind === 'punto' ? donde.destino.punto : null)}
              sinPunto={sinPuntoPara(donde, true)}
              onAjustar={ocupado || pasoUno(borrador) !== null ? undefined : () => router.push('/punto')}
            />
            <Campo
              label={ES.mapa.indicaciones}
              placeholder={ES.mapa.indicacionesEjemplo}
              value={borrador.directions}
              onChangeText={(directions) => cambiar({ directions })}
              maxLength={DIRECTIONS_MAX}
              autoCapitalize="sentences"
              editable={!ocupado}
            />
            <Text style={quiet}>{ES.direccion.vecinos}</Text>
          </View>
          <View style={hoja}>
            <Text style={titulo}>{ES.prepararTarjeta.titulo}</Text>
            <CamposDeTarjeta
              borrador={tarjeta}
              propuesta={borrador.giro === null ? null : tarjetaPropuesta(borrador.giro)}
              onCambio={(parte) => {
                setProblema(null);
                setTarjeta((ahora) => ({ ...ahora, ...parte }));
              }}
            />
            <Text style={rotulo}>{ES.prepararTarjeta.asiLaVeran}</Text>
            <TarjetaDeLealtad
              cocinaId=""
              nombre={borrador.name.trim() || ES.registro.juntos.cocina}
              color={colorOf(EMPTY_PAGE, borrador.giro)}
              logo={null}
              sellos={0}
              de={previa.sellos}
              premio={previa.premio}
              dias={previa.dias}
              desdePrimero={previa.desdePrimero}
              condicion={previa.condicion}
            />
          </View>
        </View>
        <Salidas openKitchenId={null} />
      </Formulario>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: SIZE.space,
          paddingHorizontal: SIZE.space * 1.5,
          paddingVertical: SIZE.space,
          borderTopWidth: 1,
          borderTopColor: PALETTE.linea,
        }}
      >
        <Text accessibilityLiveRegion="polite" style={{ flex: 1, fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.error }}>
          {problema}
        </Text>
        <BotonLleno variante="discreto" label={ES.registro.juntos.sinTarjeta} onPress={() => void registrar(false)} />
        <BotonLleno variante="principal" label={ES.registro.juntos.registrar} busy={ocupado} onPress={() => void registrar(true)} />
      </View>
    </View>
  );
}
