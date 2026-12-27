import { Redirect, router } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { useCambiarPromos, useKitchen, useLleva, usePlatillos, usePromos, useServicios } from '@/api/hooks';
import { LO_MAS } from '@/api/caja';
import { parsePesos } from '@/api/listing';
import { DIAS, type Dia, type Horas } from '@/api/promociones';
import { TIPOS_DE_PROMO, type Promo, type Regla, type TipoDePromo } from '@/api/promos';
import { newId } from '@/lib/ids';
import { useNota } from '@/lib/NotaProvider';
import { fecha, usaPedidos } from '@/lib/pedidos';
import { HORAS_DE_COMIDA, TODOS, conSuDia, sonTodos, tocarDia } from '@/lib/promociones';
import { cuandoDePromo, nombreDePromo, reglaTexto } from '@/lib/promos';
import { useAhora } from '@/lib/useAhora';
import { SIN_BUSCADOR, losQueVende } from '@/lib/vender';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { letraEncabezado } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { Banda } from '@/ui/Banda';
import { BotonLleno } from '@/ui/BotonLleno';
import { CajaDeBusqueda } from '@/ui/Buscador';
import { Calendario } from '@/ui/Calendario';
import { Campo } from '@/ui/Campo';
import { Ficha } from '@/ui/Ficha';
import { HojaHoras, HorasDePromocion } from '@/ui/HorasDePromocion';
import { PantallaConPie } from '@/ui/PantallaConPie';
import { Enlace, useAtras } from '@/ui/Paso';
import { Text } from '@/ui/Texto';

// ============================================================================
// *2×1 Y DESCUENTOS*: what comes off an account by itself, and one more. Card wera-mx/pendientes E3-12, on `0127`.
// ⚠️ Whoever runs the kitchen (her manager if she lets them), and gone with *Pedidos*, which is where they are charged.
//
// ⚠️ THREE TAPS FROM NONE TO ONE: *Agregar*, *2×1*, *Guardar*. The rest is chosen for her: all her menu, always, until she
// ends it, and its name written. ⚠️ NONE IS EDITED: she ends it and makes another, so what was charged stays as it was.
// NO CHECK CAN SEE THIS SCREEN (ADR-035 §2.11); its rules are `@/lib/promos`'.
// ============================================================================

const texto = { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta } as const;
const quieto = { fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada } as const;
const fichas = { flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap } as const;

export default function Descuentos() {
  const kitchen = useKitchen();
  const kitchenId = kitchen?.id ?? null;
  const lleva = useLleva(kitchenId)?.promociones;
  const servicios = useServicios(kitchenId).data;
  const usa = usaPedidos(servicios);
  const lectura = usePromos(kitchenId, { activa: usa });
  const { guardar, terminar, busy } = useCambiarPromos(kitchenId);
  const { avisar } = useNota();
  const [nueva, setNueva] = useState(false);
  const [problema, setProblema] = useState<string | null>(null);
  const alaLista = useCallback(() => setNueva(false), []);
  if (lleva === false || (servicios !== undefined && !usa)) return <Redirect href="/" />;

  const antetitulo = kitchen?.displayName ?? null;
  if (nueva && kitchenId !== null) {
    return (
      <Nueva
        kitchenId={kitchenId}
        antetitulo={antetitulo}
        busy={busy}
        onAtras={alaLista}
        onGuardar={async (promo) => {
          const fallo = await guardar(promo);
          if (fallo !== null) return fallo;
          avisar(ES.promos.listo(promo.nombre));
          alaLista();
          return null;
        }}
      />
    );
  }

  const promos = lectura.data?.promos;
  const corren = promos?.filter((p) => !p.terminada) ?? [];
  const acabaron = promos?.filter((p) => p.terminada) ?? [];
  return (
    <PantallaConPie
      banda={<Banda titulo={ES.promos.titulo} antetitulo={antetitulo} volver={{ label: ES.promos.volver, onPress: () => (router.canGoBack() ? router.back() : router.replace('/mi-cocina')) }} />}
      pie={
        promos === undefined ? null : (
          <>
            {problema !== null && (
              <Text accessibilityLiveRegion="polite" style={{ ...texto, fontWeight: '600', color: PALETTE.error }}>
                {problema}
              </Text>
            )}
            <BotonLleno
              variante="principal"
              icon="plus"
              label={ES.promos.nuevo}
              onPress={() => {
                setProblema(null);
                setNueva(true);
              }}
            />
          </>
        )
      }
      gap={SIZE.space * 1.5}
    >
      <Text style={texto}>{ES.promos.queEs}</Text>
      {promos === undefined &&
        (lectura.isError || lectura.fetchStatus === 'paused' ? (
          <>
            <Text accessibilityRole="alert" style={texto}>
              {ES.promos.sinLeer}
            </Text>
            <BotonLleno label={ES.cocina.otraVez} busy={lectura.isFetching} onPress={() => void lectura.refetch()} />
          </>
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: SIZE.rowGap }}>
            <ActivityIndicator color={PALETTE.accion} />
            <Text style={{ ...texto, color: PALETTE.tintaApagada }}>{ES.promos.leyendo}</Text>
          </View>
        ))}
      {corren.length > 0 && (
        <View style={{ paddingHorizontal: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
          {corren.map((p, i) => (
            <View key={p.id} style={{ paddingTop: SIZE.space, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: PALETTE.linea }}>
              <DeUna promo={p} />
              <Enlace
                texto={ES.promos.terminar}
                ayuda={ES.promos.terminarAyuda(p.nombre)}
                onPress={() => {
                  if (busy) return;
                  setProblema(null);
                  void terminar(p.id).then((fallo) => (fallo === null ? avisar(ES.promos.terminaste(p.nombre)) : setProblema(fallo)));
                }}
              />
            </View>
          ))}
        </View>
      )}
      {acabaron.length > 0 && (
        <View style={{ gap: SIZE.rowGap }}>
          <Text accessibilityRole="header" style={{ ...letraEncabezado(SIZE), color: PALETTE.tinta }}>
            {ES.promos.terminados}
          </Text>
          {acabaron.map((p) => (
            <DeUna key={p.id} promo={p} />
          ))}
        </View>
      )}
    </PantallaConPie>
  );
}

function DeUna({ promo: p }: { promo: Promo }) {
  // Its own name may not say what it is.
  const regla = nombreDePromo(p, p.platillos === null ? null : p.platillos.map(() => undefined));
  return (
    <View accessible style={{ gap: 2 }}>
      <Text style={{ ...texto, fontWeight: '600', color: p.terminada ? PALETTE.tintaApagada : PALETTE.tinta }}>{p.nombre}</Text>
      <Text style={quieto}>{[p.nombre.startsWith(reglaTexto(p)) ? null : regla, cuandoDePromo(p)].filter((x) => x !== null).join(' · ')}</Text>
    </View>
  );
}

/** One more: what it gives; and in what, when and until when, chosen already. */
function Nueva({
  kitchenId,
  antetitulo,
  busy,
  onGuardar,
  onAtras,
}: {
  kitchenId: string;
  antetitulo: string | null;
  busy: boolean;
  onGuardar: (promo: Omit<Promo, 'terminada'>) => Promise<string | null>;
  onAtras: () => void;
}) {
  const T = ES.promos;
  const menu = usePlatillos(kitchenId).data;
  const hoy = fecha(useAhora(60_000));
  // ⚠️ The same id each time she taps *Guardar*: a slow answer never makes two.
  const [id] = useState(newId);
  const [tipo, setTipo] = useState<TipoDePromo>('2x1');
  const [cuanto, setCuanto] = useState('');
  const [suyos, setSuyos] = useState<readonly string[] | null>(null);
  const [busca, setBusca] = useState('');
  const [cuando, setCuando] = useState<{ readonly dias: readonly Dia[]; readonly horas: Horas | null } | null>(null);
  const [hasta, setHasta] = useState<string | null>(null);
  const [calendario, setCalendario] = useState(false);
  const [girando, setGirando] = useState<'desde' | 'hasta' | null>(null);
  const cerrarRuedas = useCallback(() => setGirando(null), []);
  const [suNombre, setSuNombre] = useState<string | null>(null);
  const [problema, setProblema] = useState<string | null>(null);
  useAtras(girando === null && !calendario ? onAtras : null);

  const activos = menu?.platillos.filter((p) => p.activo) ?? [];
  const valor = tipo === 'pesos' ? parsePesos(cuanto) : tipo === 'porciento' && /^\d{1,3}$/.test(cuanto.trim()) ? Number(cuanto) : null;
  const vale = tipo === 'pesos' ? valor !== null && valor > 0 && valor <= LO_MAS : tipo === 'porciento' ? valor !== null && valor >= 1 && valor <= 100 : true;
  const regla: Regla = { tipo, valor: tipo === 'pesos' || tipo === 'porciento' ? valor : null };
  const propuesto = vale ? nombreDePromo(regla, suyos === null ? null : suyos.map((x) => activos.find((p) => p.id === x)?.nombre)) : '';
  const nombre = suNombre ?? propuesto;

  const toca = (algo: () => void) => () => {
    setProblema(null);
    algo();
  };
  async function guardar() {
    if (busy) return;
    if (!vale) return setProblema(tipo === 'pesos' ? T.faltaPesos : T.faltaPorciento);
    if (suyos !== null && suyos.length === 0) return setProblema(T.faltaPlatillos);
    const escrito = nombre.trim();
    setProblema(
      await onGuardar({
        id,
        ...regla,
        nombre: escrito === '' ? propuesto : escrito,
        platillos: suyos,
        dias: cuando === null || sonTodos(cuando.dias) ? null : cuando.dias,
        horas: cuando?.horas ?? null,
        hasta,
      }),
    );
  }

  const seccion = { ...quieto, fontWeight: '600' } as const;
  const salen = menu === undefined ? [] : losQueVende(menu, null, busca);
  return (
    <View style={{ flex: 1 }}>
      <PantallaConPie
        bajoLaCaja={SIZE.tapTarget + SIZE.space * 2}
        banda={<Banda titulo={T.nuevo} antetitulo={antetitulo} volver={{ label: T.volver, onPress: onAtras }} />}
        pie={
          <>
            {problema !== null && (
              <Text accessibilityLiveRegion="polite" style={{ ...texto, fontWeight: '600', color: PALETTE.error }}>
                {problema}
              </Text>
            )}
            <BotonLleno variante="principal" label={T.guardar} busy={busy} onPress={() => void guardar()} />
          </>
        }
        gap={SIZE.space * 1.5}
      >
        <View style={{ gap: SIZE.rowGap }}>
          <Text style={seccion}>{T.tipo}</Text>
          <View accessibilityRole="radiogroup" accessibilityLabel={T.tipo} style={fichas}>
            {TIPOS_DE_PROMO.map((t) => (
              <Ficha
                key={t}
                texto={T.fichas[t]}
                on={tipo === t}
                disabled={false}
                onPress={toca(() => {
                  setTipo(t);
                  setCuanto('');
                })}
              />
            ))}
          </View>
          <Text style={quieto}>{T.ayuda[tipo]}</Text>
          {(tipo === 'porciento' || tipo === 'pesos') && (
            <Campo
              key={tipo}
              autoFocus
              label={tipo === 'pesos' ? T.cuantosPesos : T.cuantoPorciento}
              value={cuanto}
              keyboardType={tipo === 'pesos' ? 'decimal-pad' : 'number-pad'}
              inputMode={tipo === 'pesos' ? 'decimal' : 'numeric'}
              autoComplete="off"
              maxLength={tipo === 'pesos' ? 10 : 3}
              onChangeText={(t) => {
                setProblema(null);
                setCuanto(t);
              }}
            />
          )}
        </View>

        <View style={{ gap: SIZE.rowGap }}>
          <Text style={seccion}>{T.enQue}</Text>
          <View accessibilityRole="radiogroup" accessibilityLabel={T.enQue} style={fichas}>
            <Ficha texto={T.enTodo} on={suyos === null} disabled={false} onPress={toca(() => setSuyos(null))} />
            {activos.length > 0 && <Ficha texto={T.enAlgunos} on={suyos !== null} disabled={false} onPress={toca(() => setSuyos((antes) => antes ?? []))} />}
          </View>
          {suyos !== null && (
            <>
              {SIN_BUSCADOR < activos.length && (
                <CajaDeBusqueda texto={busca} onTexto={setBusca} onFoco={() => undefined} onBorrar={() => setBusca('')} onBuscar={() => undefined} hint={ES.vender.buscar} etiqueta={ES.vender.buscar} />
              )}
              <View accessibilityLabel={T.platillos} style={fichas}>
                {salen.map((p) => (
                  <Ficha
                    key={p.id}
                    papel="checkbox"
                    texto={p.nombre}
                    on={suyos.includes(p.id)}
                    disabled={false}
                    onPress={toca(() => setSuyos(suyos.includes(p.id) ? suyos.filter((x) => x !== p.id) : [...suyos, p.id]))}
                  />
                ))}
              </View>
            </>
          )}
        </View>

        <View style={{ gap: SIZE.rowGap }}>
          <Text style={seccion}>{T.cuando}</Text>
          <View accessibilityRole="radiogroup" accessibilityLabel={T.cuando} style={fichas}>
            <Ficha texto={T.siempre} on={cuando === null} disabled={false} onPress={toca(() => setCuando(null))} />
            <Ficha texto={T.algunosDias} on={cuando !== null} disabled={false} onPress={toca(() => setCuando((antes) => antes ?? { dias: TODOS, horas: null }))} />
          </View>
          {cuando !== null && (
            <>
              <View style={fichas}>
                <Ficha papel="checkbox" texto={ES.nuevaPromocion.todos} on={sonTodos(cuando.dias)} disabled={false} onPress={toca(() => setCuando({ ...cuando, dias: tocarDia(cuando.dias, 'todos') }))} />
                {DIAS.map((d) => (
                  <Ficha
                    key={d}
                    papel="checkbox"
                    texto={ES.promociones.diasCortos[d - 1] ?? ''}
                    on={!sonTodos(cuando.dias) && cuando.dias.includes(d)}
                    disabled={false}
                    onPress={toca(() => setCuando({ ...cuando, dias: tocarDia(cuando.dias, d) }))}
                  />
                ))}
              </View>
              <HorasDePromocion
                horas={cuando.horas}
                disabled={busy}
                onPoner={() => setCuando({ ...cuando, horas: HORAS_DE_COMIDA })}
                onQuitar={() => setCuando({ ...cuando, horas: null })}
                onAbrir={setGirando}
              />
            </>
          )}
        </View>

        <View style={{ gap: SIZE.rowGap }}>
          <Text style={seccion}>{T.acaba}</Text>
          <View accessibilityRole="radiogroup" accessibilityLabel={T.acaba} style={fichas}>
            <Ficha texto={T.sinFecha} on={hasta === null} disabled={false} onPress={toca(() => setHasta(null))} />
            <Ficha texto={hasta === null ? T.unaFecha : conSuDia(hasta)} on={hasta !== null} disabled={false} onPress={() => setCalendario(true)} />
          </View>
        </View>

        <Campo label={T.nombre} value={nombre} maxLength={40} autoCapitalize="sentences" autoComplete="off" onChangeText={setSuNombre} />
      </PantallaConPie>
      <Calendario
        visible={calendario}
        hoy={hoy}
        elegido={hasta}
        onCerrar={() => setCalendario(false)}
        onElegir={(dia) => {
          setCalendario(false);
          setProblema(null);
          setHasta(dia);
        }}
      />
      {girando !== null && cuando !== null && cuando.horas !== null && (
        <HojaHoras
          cual={girando}
          dias={cuando.dias}
          horas={cuando.horas}
          onCerrar={cerrarRuedas}
          onListo={(horas) => {
            setGirando(null);
            setCuando({ ...cuando, horas });
          }}
        />
      )}
    </View>
  );
}
