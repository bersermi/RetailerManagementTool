import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useIsFocused } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatMXN } from '@/format/mxn';
import { alVolver } from '@/lib/atras';
import { newId } from '@/lib/ids';
import { useNota } from '@/lib/NotaProvider';
import { mesaDicha, type Mesa, type Plano } from '@/lib/plano';
import {
  DE_UN_TOQUE,
  PERSONAS_HASTA,
  alReves,
  grupoEn,
  gruposDe,
  mesasDe,
  minutosEn,
  nombresDe,
  puedeVolver,
  resumenDe,
  sinLugar,
  tiempoTexto,
  type Grupo,
  conPedidos,
  pedidosDe,
  type PasoDeMesa,
  type PedidoDeMesa,
  type Sentada,
} from '@/lib/sala';
import { clockOf, dayOf, daysFrom } from '@/lib/ventana';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { letraEncabezado } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { useAncha } from '@/theme/useAncha';
import { BotonLleno } from '@/ui/BotonLleno';
import { Cuantos } from '@/ui/Cuantos';
import { Cuarto } from '@/ui/Cuarto';
import { Modal } from '@/ui/Encima';
import { Ficha } from '@/ui/Ficha';
import { Fila } from '@/ui/Fila';
import { Grupo as Renglones } from '@/ui/Grupo';
import { Formulario } from '@/ui/Formulario';
import { HojaConfirmar } from '@/ui/HojaConfirmar';
import { Icono } from '@/ui/Icono';
import { PantallaConPie } from '@/ui/PantallaConPie';
import { Cuadro, LETRA_HASTA, NombreEnCuadro, PlanoDeMesas } from '@/ui/PlanoDeMesas';
import { Text } from '@/ui/Texto';

// ============================================================================
// THE TABLES OF THE DAY, over her own plan. Card 197 of the board.
// ⚠️ TWO TAPS OPEN ONE: the table, and how many they are. Saying how many is never asked for.
// ⚠️ EVERYTHING IS DRAWN AT ONCE AND SENT AFTER (`@/lib/sala`), with signal or without. What she did can be
// undone from the toast; only freeing a table that owes asks first, and the bill is never lost.
// ⚠️ ON A PHONE a table opens in a sheet; IN A WIDE WINDOW, in the box at the right.
// NO CHECK CAN SEE THIS SCREEN (ADR-035 §2.11).
// ============================================================================

/** What a phone's square holds of an amount at its size; a longer one is written smaller, never cut. */
const CABEN = 7;

const NINGUNO: readonly PedidoDeMesa[] = [];

/** Waiting for her to tap a table. `quien` is whose tap it will be. */
type Eligiendo = { readonly k: 'mover' | 'juntar' | 'separar'; readonly quien: Sentada };

export function SalaDelDia({
  plano,
  sentadas: leidas,
  pedidos = NINGUNO,
  ahora,
  banda,
  aviso = null,
  arriba = null,
  onPaso,
  acciones,
  paso = null,
  alPie = null,
  onAcomodar,
}: {
  plano: Plano;
  sentadas: readonly Sentada[];
  /** Every order she has, with what waits on this phone: what each table owes comes from them. */
  pedidos?: readonly PedidoDeMesa[];
  ahora: Date;
  banda: ReactNode;
  /** With no signal, what waits. */
  aviso?: ReactNode;
  arriba?: ReactNode;
  /** `null`: her post does not take orders, so she only looks. */
  onPaso: ((paso: PasoDeMesa) => void) | null;
  /** What is done with the bill of those people: ordering, charging. ⚠️ `cerrar` before leaving the screen: a phone's sheet would stay over it. */
  acciones?: (grupo: Grupo, cerrar: () => void) => ReactNode;
  /** A step over the room, as charging is: on a phone it takes the screen, in a wide window the box. The table stays chosen under it. */
  paso?: ((cerrar: () => void) => ReactNode) | null;
  alPie?: ReactNode;
  /** Whoever runs the kitchen changes the plan. */
  onAcomodar: (() => void) | null;
}) {
  const t = ES.sala;
  const ancha = useAncha();
  // ⚠️ A table stays chosen at the side while she takes its order in another room: turned there, its sheet must not rise over it.
  const aLaVista = useIsFocused();
  const { avisar } = useNota();
  const [zonaId, setZonaId] = useState<string | null>(null);
  const [mesaId, setMesaId] = useState<string | null>(null);
  const [suelto, setSuelto] = useState<string | null>(null);
  const [eligiendo, setEligiendo] = useState<Eligiendo | null>(null);
  const [liberando, setLiberando] = useState<Grupo | null>(null);

  const zona = plano.zonas.find((z) => z.id === zonaId) ?? plano.zonas.find((z) => 0 < z.mesas.length) ?? plano.zonas[0];
  const sentadas = conPedidos(leidas, pedidos);
  const grupos = gruposDe(sentadas.filter((s) => s.lugarId === plano.lugarId));
  const perdidos = sinLugar(plano, grupos);
  const mesa = plano.zonas.flatMap((z) => z.mesas).find((m) => m.id === mesaId);
  const grupo = suelto !== null ? grupos.find((g) => g.raiz.id === suelto) : mesa === undefined ? undefined : grupoEn(grupos, mesa.id);
  const resumen = resumenDe(plano.zonas, grupos);

  const cerrar = useCallback(() => {
    setMesaId(null);
    setSuelto(null);
  }, []);
  const dejar = useCallback(() => {
    setEligiendo(null);
    if (!ancha) cerrar();
  }, [ancha, cerrar]);
  // Back, or Escape, stops the choosing before it leaves the screen.
  useEffect(() => {
    if (eligiendo === null) return undefined;
    const sub = alVolver(() => {
      dejar();
      return true;
    });
    return () => sub.remove();
  }, [eligiendo, dejar]);

  if (zona === undefined) return null;
  const nota = { fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada } as const;
  const dichas = (ids: readonly string[]) => nombresDe(mesasDe(plano, ids));

  function hacer(paso: PasoDeMesa, dice: string) {
    if (onPaso === null) return;
    const vuelta = alReves(paso, sentadas, newId);
    onPaso(paso);
    avisar(
      dice,
      vuelta === null
        ? undefined
        : () => {
            onPaso(vuelta);
            return Promise.resolve(null);
          },
      { hecho: t.deshecho, fallo: (porque) => porque },
    );
  }

  function abrir(m: Mesa, personas: number | null) {
    if (onPaso === null) return;
    onPaso({ que: 'abrir', sentada: newId(), lugarId: plano.lugarId, mesas: [m.id], personas });
    // ⚠️ Her sheet stays, now the taken table's: taking what they ask for is the next tap. With no orders to take, she is on her tables again.
    if (!ancha && acciones === undefined) cerrar();
  }

  function liberar(g: Grupo) {
    const suyos = pedidosDe(g, pedidos);
    hacer({ que: 'liberar', id: newId(), sentada: g.raiz.id, ...(suyos.length === 0 ? null : { pedidos: suyos }) }, t.liberada(dichas(g.mesas)));
    setLiberando(null);
    cerrar();
  }

  /** She was choosing, and tapped this one. */
  function elegir(m: Mesa, g: Grupo | undefined) {
    if (eligiendo === null) return;
    const { k, quien } = eligiendo;
    if (k === 'juntar') {
      if (g === undefined) hacer({ que: 'mover', id: newId(), sentada: quien.id, mesas: [...quien.mesas, m.id] }, t.juntas(dichas([...quien.mesas, m.id])));
      else hacer({ que: 'juntar', id: newId(), sentada: quien.id, con: g.raiz.id }, t.juntas(dichas([...quien.mesas, ...g.mesas])));
    } else {
      hacer({ que: k, id: newId(), sentada: quien.id, mesas: [m.id] }, k === 'mover' ? t.movidas(dichas([m.id])) : t.separadas);
    }
    setEligiendo(null);
    if (ancha) setMesaId(m.id);
    else cerrar();
  }

  const enElPlano = (m: Mesa) => {
    const g = grupoEn(grupos, m.id);
    const cuanto = g === undefined ? null : tiempoTexto(minutosEn(g.raiz.desde, ahora));
    const suya = eligiendo !== null && g !== undefined && [g.raiz, ...g.otras].some((s) => s.id === eligiendo.quien.id);
    // Their bill is said once, on their first table; the others are marked as theirs.
    const primera = g !== undefined && mesasDe(plano, g.mesas)[0]?.id === m.id;
    const dice = [
      mesaDicha(m.nombre),
      ...(g === undefined
        ? [t.libre, ...(m.lugares === null ? [] : [ES.plano.lugaresDe(m.lugares)])]
        : [
            t.ocupada,
            minutosEn(g.raiz.desde, ahora) < 1 ? t.acaban : t.hace(cuanto ?? ''),
            ...(1 < g.mesas.length ? [t.juntas(dichas(g.mesas))] : []),
            ...(0 < g.debe ? [t.debe(formatMXN(g.debe))] : []),
          ]),
    ].join('. ');
    const chico = { fontSize: SIZE.smallSize - 1, textAlign: 'center', color: PALETTE.tinta } as const;
    return (
      <Cuadro
        dice={dice}
        ocupada={g !== undefined}
        elegida={eligiendo === null && m.id === mesaId}
        disabled={eligiendo !== null && (suya || (g !== undefined && eligiendo.k !== 'juntar'))}
        onPress={() => {
          if (eligiendo !== null) return elegir(m, g);
          setSuelto(null);
          setMesaId(m.id);
        }}
      >
        <NombreEnCuadro nombre={m.nombre} />
        {g === undefined
          ? m.lugares !== null && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                <Icono name="account-outline" size={12} color={PALETTE.tintaApagada} />
                <Text maxFontSizeMultiplier={LETRA_HASTA} style={{ ...chico, color: PALETTE.tintaApagada }}>
                  {m.lugares}
                </Text>
              </View>
            )
          : (
              <>
                <Text numberOfLines={1} maxFontSizeMultiplier={1.1} style={chico}>
                  {cuanto}
                </Text>
                {!primera ? (
                  <Icono name="account-group-outline" size={14} color={PALETTE.marca} />
                ) : (
                  0 < g.debe && (
                    <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.1} style={{ ...chico, fontSize: chico.fontSize * Math.min(1, CABEN / formatMXN(g.debe).length), fontWeight: '700', color: PALETTE.marca }}>
                      {formatMXN(g.debe)}
                    </Text>
                  )
                )}
              </>
            )}
      </Cuadro>
    );
  };

  const pide = eligiendo === null ? null : eligiendo.k === 'mover' ? t.aDonde : eligiendo.k === 'juntar' ? t.conCual : t.aDondeSeparar;
  const cuerpo = (
    <>
      {aviso}
      {arriba}
      {1 < plano.zonas.length && (
        <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap }}>
          {plano.zonas.map((z) => (
            <Ficha
              key={z.id}
              texto={z.nombre}
              on={z.id === zona.id}
              disabled={false}
              onPress={() => {
                setZonaId(z.id);
                if (eligiendo === null) cerrar();
              }}
            />
          ))}
        </View>
      )}
      {pide !== null ? (
        <View accessibilityLiveRegion="polite" style={{ gap: SIZE.rowGap, padding: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.accionSuave }}>
          <Text style={{ fontSize: SIZE.bodySize, fontWeight: '700', color: PALETTE.tinta }}>{pide}</Text>
          <BotonLleno label={t.dejarlas} onPress={dejar} />
        </View>
      ) : (
        <Text style={{ ...nota, fontSize: SIZE.bodySize, color: PALETTE.tinta }}>
          {[t.resumen(resumen.ocupadas, resumen.mesas), ...(0 < resumen.debe ? [t.porCobrar(formatMXN(resumen.debe))] : [])].join(' · ')}
        </Text>
      )}
      <PlanoDeMesas zona={zona} mesa={enElPlano} />
      {0 < perdidos.length && eligiendo === null && (
        <Renglones>
          {perdidos.map((g) => (
            <Fila
              key={g.raiz.id}
              icono="account-outline"
              titulo={t.sinLugar}
              detalle={[t.desde(clockOf(g.raiz.desde)), ...(0 < g.debe ? [t.debe(formatMXN(g.debe))] : [])].join(' · ')}
              onPress={() => {
                setMesaId(null);
                setSuelto(g.raiz.id);
              }}
            />
          ))}
        </Renglones>
      )}
      {onAcomodar !== null && eligiendo === null && (
        <Pressable accessibilityRole="button" onPress={onAcomodar} style={{ minHeight: SIZE.tapTarget, justifyContent: 'center', alignSelf: 'flex-start' }}>
          <Text style={{ fontSize: SIZE.bodySize - 1, fontWeight: '600', color: PALETTE.accion }}>{t.acomodar}</Text>
        </Pressable>
      )}
      {eligiendo === null && alPie}
    </>
  );

  const abierta = eligiendo === null && (mesa !== undefined || grupo !== undefined);
  const titulo = grupo !== undefined ? dichas(grupo.mesas) : mesa === undefined ? '' : mesaDicha(mesa.nombre);
  const detalle =
    grupo !== undefined ? (
      <Ocupada
        key={grupo.raiz.id}
        grupo={grupo}
        plano={plano}
        ahora={ahora}
        acciones={acciones?.(grupo, ancha ? () => undefined : cerrar)}
        onHacer={onPaso === null ? null : hacer}
        onElegir={setEligiendo}
        onLiberar={() => (0 < grupo.debe ? setLiberando(grupo) : liberar(grupo))}
      />
    ) : mesa !== undefined ? (
      <Libre key={mesa.id} mesa={mesa} onAbrir={onPaso === null ? null : (n) => abrir(mesa, n)} />
    ) : null;

  const pregunta = (
    <HojaConfirmar
      visible={liberando !== null}
      titulo={liberando === null ? '' : t.liberarTitulo(dichas(liberando.mesas))}
      texto={liberando === null ? '' : t.liberarTexto(formatMXN(liberando.debe))}
      confirmar={t.siLiberar}
      confirmando={t.siLiberar}
      cancelar={t.noLiberar}
      ocupado={false}
      onConfirmar={async () => {
        if (liberando !== null) liberar(liberando);
        return null;
      }}
      onCerrar={() => setLiberando(null)}
    />
  );

  return (
    <Cuarto
      banda={banda}
      lista={cuerpo}
      paso={
        paso !== null ? (
          paso(ancha ? () => undefined : cerrar)
        ) : ancha && abierta ? (
          <Formulario>
            <View style={{ gap: SIZE.space, padding: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
              <Text accessibilityRole="header" style={{ ...letraEncabezado(SIZE), color: PALETTE.tinta }}>
                {titulo}
              </Text>
              {detalle}
            </View>
          </Formulario>
        ) : null
      }
      sinPaso={eligiendo === null && <Text style={{ ...nota, fontSize: SIZE.bodySize, lineHeight: 22 }}>{t.eligeUna}</Text>}
      angosto={
        <PantallaConPie banda={banda} pie={null} gap={SIZE.space * 1.25}>
          {cuerpo}
        </PantallaConPie>
      }
    >
      {!ancha && aLaVista && paso === null && abierta && liberando === null && (
        <Hoja titulo={titulo} onCerrar={cerrar}>
          {detalle}
        </Hoja>
      )}
      {pregunta}
    </Cuarto>
  );
}

/** How many they are, one tap for the usual ones. */
function CuantasSon({ valor, onElegir, otro }: { valor: number | null; onElegir: (n: number) => void; otro: (n: number) => string }) {
  const t = ES.sala;
  const [mas, setMas] = useState<number | null>(valor !== null && DE_UN_TOQUE < valor ? valor : null);
  return (
    <View style={{ gap: SIZE.space }}>
      <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.tinta }}>{t.cuantas}</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={t.cuantas} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap }}>
        {Array.from({ length: DE_UN_TOQUE }, (_, i) => (
          <Ficha key={i} texto={String(i + 1)} on={mas === null && valor === i + 1} disabled={false} onPress={() => onElegir(i + 1)} />
        ))}
        <Ficha texto={t.sonMas} on={mas !== null} disabled={false} onPress={() => setMas(mas === null ? DE_UN_TOQUE + 1 : null)} />
      </View>
      {mas !== null && (
        <>
          <Cuantos label={t.cuantas} valor={mas} hasta={PERSONAS_HASTA} onCambiar={setMas} />
          <BotonLleno variante="principal" label={otro(mas)} onPress={() => onElegir(mas)} />
        </>
      )}
    </View>
  );
}

function Libre({ mesa, onAbrir }: { mesa: Mesa; onAbrir: ((personas: number | null) => void) | null }) {
  const t = ES.sala;
  return (
    <>
      <Text style={{ fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tintaApagada }}>
        {[t.libre, ...(mesa.lugares === null ? [] : [ES.plano.lugaresDe(mesa.lugares)])].join(' · ')}
      </Text>
      {onAbrir !== null && (
        <>
          <CuantasSon valor={null} onElegir={onAbrir} otro={t.abrir} />
          <BotonLleno label={t.sinDecir} onPress={() => onAbrir(null)} />
        </>
      )}
    </>
  );
}

function Ocupada({
  grupo,
  plano,
  ahora,
  acciones,
  onHacer,
  onElegir,
  onLiberar,
}: {
  grupo: Grupo;
  plano: Plano;
  ahora: Date;
  acciones?: ReactNode;
  onHacer: ((paso: PasoDeMesa, dice: string) => void) | null;
  onElegir: (e: Eligiendo) => void;
  onLiberar: () => void;
}) {
  const t = ES.sala;
  const [cambiando, setCambiando] = useState(false);
  const { raiz, otras } = grupo;
  const minutos = minutosEn(raiz.desde, ahora);
  const texto = { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta } as const;
  const sola = otras.some((s) => s.juntadaSola);
  const suyas = mesasDe(plano, raiz.mesas);
  return (
    <>
      <View style={{ gap: 2 }}>
        <Text style={texto}>
          {[
            ...(grupo.personas === null ? [] : [t.personas(grupo.personas)]),
            minutos < 1 ? t.acaban : `${t.hace(tiempoTexto(minutos))}, ${daysFrom(ahora, raiz.desde) === 0 ? t.desde(clockOf(raiz.desde)) : t.desdeOtroDia(dayOf(raiz.desde, ahora), clockOf(raiz.desde))}`,
          ].join(' · ')}
        </Text>
        <Text style={texto}>{grupo.pedidos === 0 ? t.sinPedir : t.pedidos(grupo.pedidos, grupo.esperan)}</Text>
        {0 < grupo.pedidos && (
          <Text style={{ ...texto, fontWeight: '700', color: 0 < grupo.debe ? PALETTE.marca : PALETTE.accion }}>{0 < grupo.debe ? t.debe(formatMXN(grupo.debe)) : t.nadaPorCobrar}</Text>
        )}
        {0 < grupo.porDevolver && <Text style={{ ...texto, fontWeight: '700', color: PALETTE.error }}>{t.devolver(formatMXN(grupo.porDevolver))}</Text>}
      </View>
      {sola && (
        <View style={{ padding: SIZE.space, borderRadius: ESQUINA.chip, backgroundColor: PALETTE.marcaSuave }}>
          <Text style={texto}>{t.dosVeces}</Text>
        </View>
      )}
      {acciones}
      {onHacer !== null &&
        (cambiando ? (
          <CuantasSon
            valor={raiz.personas}
            otro={() => t.guardarPersonas}
            onElegir={(personas) => {
              onHacer({ que: 'personas', id: newId(), sentada: raiz.id, personas }, t.personas(personas));
              setCambiando(false);
            }}
          />
        ) : (
          <>
            <Renglones>
              <Fila icono="repeat" titulo={t.mover} onPress={() => onElegir({ k: 'mover', quien: raiz })} />
              <Fila icono="account-group-outline" titulo={t.juntar} onPress={() => onElegir({ k: 'juntar', quien: raiz })} />
              {otras.map((s) => (
                <Fila
                  key={s.id}
                  icono="exit-run"
                  titulo={puedeVolver(grupo, s) ? t.separar(nombresDe(mesasDe(plano, s.mesas))) : s.personas === null ? t.separarSinDecir : t.separarOtras(t.personas(s.personas))}
                  onPress={() => (puedeVolver(grupo, s) ? onHacer({ que: 'separar', id: newId(), sentada: s.id, mesas: null }, t.separadas) : onElegir({ k: 'separar', quien: s }))}
                />
              ))}
              {1 < suyas.length &&
                suyas.map((m) => (
                  <Fila
                    key={m.id}
                    icono="close"
                    titulo={t.quitarMesa(mesaDicha(m.nombre))}
                    onPress={() => onHacer({ que: 'mover', id: newId(), sentada: raiz.id, mesas: raiz.mesas.filter((id) => id !== m.id) }, t.liberada(mesaDicha(m.nombre)))}
                  />
                ))}
              <Fila icono="account-outline" titulo={t.cambiarPersonas} onPress={() => setCambiando(true)} />
            </Renglones>
            <BotonLleno variante={0 < grupo.pedidos && grupo.debe === 0 ? 'principal' : 'suave'} label={t.liberar} onPress={onLiberar} />
          </>
        ))}
    </>
  );
}

function Hoja({ titulo, onCerrar, children }: { titulo: string; onCerrar: () => void; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onCerrar}>
      <View style={{ flex: 1, justifyContent: 'flex-end', paddingTop: insets.top, backgroundColor: 'rgba(32, 29, 22, 0.45)' }}>
        <Pressable accessibilityRole="button" accessibilityLabel={ES.sala.listo} onPress={onCerrar} style={{ flexGrow: 1, minHeight: SIZE.space * 2 }} />
        <View style={{ flexShrink: 1, backgroundColor: PALETTE.fondo, borderTopLeftRadius: ESQUINA.hoja, borderTopRightRadius: ESQUINA.hoja }}>
          <ScrollView bounces={false} style={{ flexGrow: 0 }} contentContainerStyle={{ padding: SIZE.space * 1.5, paddingBottom: insets.bottom + SIZE.space * 1.5, gap: SIZE.space }}>
            <Text accessibilityRole="header" style={{ ...letraEncabezado(SIZE), color: PALETTE.tinta }}>
              {titulo}
            </Text>
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
