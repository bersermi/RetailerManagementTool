import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Keyboard, KeyboardAvoidingView, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useGuardarPlano } from '@/api/hooks';
import { alVolver } from '@/lib/atras';
import { newId } from '@/lib/ids';
import { useNota } from '@/lib/NotaProvider';
import {
  LUGARES_DE_ENTRADA,
  LUGARES_HASTA,
  MESAS_DE_UNA_VEZ,
  NOMBRE_DE_MESA_HASTA,
  NOMBRE_DE_ZONA_HASTA,
  ZONAS_HASTA,
  agregarZona,
  cambiarMesa,
  cambiarZona,
  cambioPlano,
  conUnaZona,
  mesaDicha,
  moverMesa,
  ponerMesaEn,
  ponerMesas,
  quitarMesa,
  quitarZona,
  revisarPlano,
  type Mesa,
  type Plano,
} from '@/lib/plano';
import { useSenal } from '@/lib/useSenal';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { letraEncabezado } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { useAncha } from '@/theme/useAncha';
import { BotonLleno } from '@/ui/BotonLleno';
import { Campo } from '@/ui/Campo';
import { Cuantos } from '@/ui/Cuantos';
import { DosLados } from '@/ui/DosLados';
import { Modal } from '@/ui/Encima';
import { Ficha } from '@/ui/Ficha';
import { Fila } from '@/ui/Fila';
import { Grupo } from '@/ui/Grupo';
import { HojaConfirmar } from '@/ui/HojaConfirmar';
import { Icono } from '@/ui/Icono';
import { PantallaConPie } from '@/ui/PantallaConPie';
import { Cuadro, LETRA_HASTA, NombreEnCuadro, PlanoDeMesas } from '@/ui/PlanoDeMesas';
import { Text } from '@/ui/Texto';

// ============================================================================
// SHE DRAWS HER TABLES. Card 196 of the board, on `0133`. ⚠️ HOW MANY SHE HAS IS ALL IT ASKS: they are put
// there, numbered, and *Guardar*. Then a tap on a table opens it (its name, how many sit, moving it, taking
// it off) and a tap on an empty square puts another one there.
// ⚠️ MOVING IS TWO TAPS, NEVER A DRAG: the same with a finger, a mouse or a screen reader.
// ⚠️ ON A PHONE a table opens in a sheet; IN A WIDE WINDOW, in the box at the right, beside *Guardar*.
// Nothing is sent until she saves, and it is sent whole.
// NO CHECK CAN SEE THIS SCREEN (ADR-035 §2.11).
// ============================================================================

const CUANTAS_DE_ENTRADA = 8;

export function EditorDelPlano({
  kitchenId,
  plano,
  banda,
  onCambio,
  onListo,
}: {
  kitchenId: string;
  plano: Plano;
  banda: ReactNode;
  onCambio: (sucio: boolean) => void;
  onListo: () => void;
}) {
  const t = ES.plano;
  const ancha = useAncha();
  const senal = useSenal();
  const { avisar } = useNota();
  const { guardar, poner, busy } = useGuardarPlano(kitchenId);
  const [b, setB] = useState<Plano>(() => conUnaZona(plano, newId()));
  const [zonaId, setZonaId] = useState<string>(b.zonas[0].id);
  const [cuantas, setCuantas] = useState(CUANTAS_DE_ENTRADA);
  const [mesaId, setMesaId] = useState<string | null>(null);
  const [moviendo, setMoviendo] = useState(false);
  const [quitandoZona, setQuitandoZona] = useState(false);
  const [problema, setProblema] = useState<string | null>(null);
  const [deOtra, setDeOtra] = useState<Plano | null>(null);

  const sucio = cambioPlano(plano, b);
  useEffect(() => {
    onCambio(sucio);
  }, [sucio, onCambio]);
  // On a phone the sheet it was opened from does not come back over the plan.
  const dejarDeMover = useCallback(() => {
    setMoviendo(false);
    if (!ancha) setMesaId(null);
  }, [ancha]);
  // Back, or Escape, stops the move before it leaves the screen.
  useEffect(() => {
    if (!moviendo) return undefined;
    const sub = alVolver(() => {
      dejarDeMover();
      return true;
    });
    return () => sub.remove();
  }, [moviendo, dejarDeMover]);

  const zona = b.zonas.find((z) => z.id === zonaId) ?? b.zonas[0];
  const mesa = b.zonas.flatMap((z) => z.mesas).find((m) => m.id === mesaId);
  const nota = { fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada } as const;

  const cambiar = (ahora: Plano) => {
    setProblema(null);
    setB(ahora);
  };
  // Moving one, another area is where it may go.
  const irA = (id: string) => {
    setZonaId(id);
    if (!moviendo) setMesaId(null);
  };

  async function enviar() {
    if (busy) return;
    Keyboard.dismiss();
    // An area with nothing in it was a tap too many, unless it was there already.
    const limpio = { ...b, zonas: b.zonas.filter((z) => 0 < z.mesas.length || plano.zonas.some((p) => p.id === z.id)) };
    const falta = revisarPlano(limpio);
    if (falta !== null) return setProblema(falta);
    if (!sucio) return onListo();
    const r = await guardar(limpio, plano);
    if (r.kind === 'fallo') return setProblema(r.problema);
    if (r.kind === 'cambio') return setDeOtra(r.plano);
    avisar(t.guardaste);
    onCambio(false);
    onListo();
  }

  const enElPlano = (m: Mesa) => {
    const suya = m.id === mesaId;
    const dice = m.lugares === null ? mesaDicha(m.nombre) : `${mesaDicha(m.nombre)}. ${t.lugaresDe(m.lugares)}`;
    return (
      <Cuadro
        dice={dice}
        elegida={suya}
        disabled={busy}
        onPress={() => {
          if (!moviendo) return setMesaId(m.id);
          if (mesa !== undefined && !suya && m.x !== null && m.y !== null) cambiar(moverMesa(b, mesa.id, zona.id, m.x, m.y));
          dejarDeMover();
        }}
      >
        <NombreEnCuadro nombre={m.nombre} />
        {m.lugares !== null && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
            <Icono name="account-outline" size={12} color={PALETTE.tintaApagada} />
            <Text maxFontSizeMultiplier={LETRA_HASTA} style={{ fontSize: SIZE.smallSize - 1, color: PALETTE.tintaApagada }}>
              {m.lugares}
            </Text>
          </View>
        )}
      </Cuadro>
    );
  };

  const vacio = (x: number, y: number) => (
    <Cuadro
      hueco
      dice={moviendo ? t.aquiVa(y + 1, x + 1) : t.cuadro(y + 1, x + 1)}
      disabled={busy}
      onPress={() => {
        if (!moviendo) return cambiar(ponerMesaEn(b, zona.id, x, y, newId()));
        if (mesa !== undefined) cambiar(moverMesa(b, mesa.id, zona.id, x, y));
        dejarDeMover();
      }}
    >
      <Icono name={moviendo ? 'arrow-down' : 'plus'} size={16} color={moviendo ? PALETTE.accion : PALETTE.tintaApagada} />
    </Cuadro>
  );

  const variasZonas = 1 < b.zonas.length;
  const cuerpo = (
    <>
      {senal === false && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: SIZE.rowGap, padding: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
          <Icono name="wifi-off" size={18} color={PALETTE.tintaApagada} />
          <Text style={{ ...nota, flex: 1 }}>{t.sinSenal}</Text>
        </View>
      )}
      {variasZonas && (
        <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap }}>
          {b.zonas.map((z) => (
            <Ficha key={z.id} texto={z.nombre.trim() === '' ? t.nombreZona : z.nombre} on={z.id === zona.id} disabled={busy} onPress={() => irA(z.id)} />
          ))}
        </View>
      )}

      {zona.mesas.length === 0 && !moviendo ? (
        <View style={{ gap: SIZE.space, padding: SIZE.space * 1.5, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie, alignItems: 'flex-start' }}>
          <Text accessibilityRole="header" style={{ ...letraEncabezado(SIZE), color: PALETTE.tinta }}>
            {variasZonas ? t.cuantasEn(zona.nombre.trim()) : t.cuantas}
          </Text>
          <Cuantos label={t.titulo} valor={cuantas} hasta={MESAS_DE_UNA_VEZ} disabled={busy} onCambiar={setCuantas} />
          <Text style={nota}>{t.luego}</Text>
          <BotonLleno label={t.ponerlas(cuantas)} icon="plus" onPress={() => !busy && cambiar(ponerMesas(b, zona.id, cuantas, newId))} />
        </View>
      ) : (
        <View style={{ gap: SIZE.space }}>
          {moviendo && mesa !== undefined ? (
            <View accessibilityLiveRegion="polite" style={{ gap: SIZE.rowGap, padding: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.accionSuave }}>
              <Text style={{ fontSize: SIZE.bodySize, fontWeight: '700', color: PALETTE.tinta }}>{t.moviendo(mesaDicha(mesa.nombre))}</Text>
              <BotonLleno label={t.dejarla} onPress={dejarDeMover} />
            </View>
          ) : (
            <Text style={nota}>{t.ayuda}</Text>
          )}
          <PlanoDeMesas zona={zona} filasDeMas={1} mesa={enElPlano} vacio={vacio} />
        </View>
      )}

      {variasZonas && !moviendo && (
        <Campo
          label={t.nombreZona}
          accion={{ etiqueta: t.quitarZona, onPress: () => (busy ? undefined : zona.mesas.length === 0 ? quitarla() : setQuitandoZona(true)) }}
          value={zona.nombre}
          maxLength={NOMBRE_DE_ZONA_HASTA}
          autoCapitalize="sentences"
          autoComplete="off"
          editable={!busy}
          onChangeText={(nombre) => cambiar(cambiarZona(b, zona.id, nombre))}
        />
      )}
      {0 < zona.mesas.length && !moviendo && b.zonas.length < ZONAS_HASTA && (
        <Grupo>
          <Fila
            icono="view-grid-outline"
            titulo={t.agregarZona}
            detalle={t.agregarZonaDetalle}
            onPress={() => {
              if (busy) return;
              const id = newId();
              cambiar(agregarZona(b, id));
              setCuantas(LUGARES_DE_ENTRADA);
              irA(id);
            }}
          />
        </Grupo>
      )}
    </>
  );

  function quitarla() {
    const queda = quitarZona(b, zona.id);
    cambiar(queda);
    setMesaId(null);
    irA(queda.zonas[0].id);
  }

  const pie = (
    <>
      {problema !== null && (
        <Text accessibilityLiveRegion="polite" style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.error }}>
          {problema}
        </Text>
      )}
      {deOtra !== null ? (
        <>
          <Text accessibilityLiveRegion="polite" style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.error }}>
            {t.cambio}
          </Text>
          <BotonLleno
            variante="principal"
            label={t.verCambio}
            onPress={() => {
              onCambio(false);
              poner(deOtra);
            }}
          />
        </>
      ) : (
        <BotonLleno variante="principal" label={busy ? t.guardando : t.guardar} busy={busy} onPress={() => void enviar()} />
      )}
    </>
  );

  const deLaMesa = mesa !== undefined && !moviendo && (
    <DeLaMesa
      mesa={mesa}
      busy={busy}
      onCambiar={(parte) => cambiar(cambiarMesa(b, mesa.id, parte))}
      onMover={() => setMoviendo(true)}
      onQuitar={() => {
        cambiar(quitarMesa(b, mesa.id));
        setMesaId(null);
      }}
    />
  );

  const hojas = (
    <HojaConfirmar
      visible={quitandoZona}
      titulo={t.quitarZonaTitulo(zona.nombre.trim())}
      texto={t.quitarZonaTexto(zona.mesas.length)}
      confirmar={t.siQuitar}
      confirmando={t.siQuitar}
      cancelar={t.noQuitar}
      ocupado={false}
      onConfirmar={async () => {
        setQuitandoZona(false);
        quitarla();
        return null;
      }}
      onCerrar={() => setQuitandoZona(false)}
    />
  );

  if (ancha) {
    return (
      <View style={{ flex: 1, backgroundColor: PALETTE.fondo, gap: SIZE.space * 1.5 }}>
        {banda}
        <DosLados
          izquierda={cuerpo}
          derecha={
            <>
              {pie}
              {deLaMesa === false ? (
                0 < zona.mesas.length && !moviendo && <Text style={{ ...nota, fontSize: SIZE.bodySize, lineHeight: 22 }}>{t.eligeUna}</Text>
              ) : (
                <View key={mesa?.id} style={{ gap: SIZE.space, padding: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.banda }}>
                  <Text accessibilityRole="header" style={{ ...letraEncabezado(SIZE), color: PALETTE.marca }}>
                    {t.editar}
                  </Text>
                  {deLaMesa}
                </View>
              )}
            </>
          }
        />
        {hojas}
      </View>
    );
  }

  return (
    <>
      <PantallaConPie banda={banda} pie={pie} gap={SIZE.space * 1.25}>
        {cuerpo}
      </PantallaConPie>
      {mesa !== undefined && !moviendo && (
        <HojaDeMesa onCerrar={() => setMesaId(null)}>
          {deLaMesa}
          <BotonLleno variante="principal" label={t.listo} onPress={() => setMesaId(null)} />
        </HojaDeMesa>
      )}
      {hojas}
    </>
  );
}

/** What she may change of one. */
function DeLaMesa({
  mesa,
  busy,
  onCambiar,
  onMover,
  onQuitar,
}: {
  mesa: Mesa;
  busy: boolean;
  onCambiar: (parte: { nombre?: string; lugares?: number }) => void;
  onMover: () => void;
  onQuitar: () => void;
}) {
  const t = ES.plano;
  return (
    <>
      <Campo
        label={t.nombre}
        placeholder={t.nombreEjemplo}
        value={mesa.nombre}
        maxLength={NOMBRE_DE_MESA_HASTA}
        autoCapitalize="sentences"
        autoComplete="off"
        editable={!busy}
        onChangeText={(nombre) => onCambiar({ nombre })}
      />
      <View style={{ gap: SIZE.rowGap / 2 }}>
        <Text style={{ fontSize: SIZE.smallSize, fontWeight: '600', color: PALETTE.tintaApagada }}>{t.lugares}</Text>
        <Cuantos label={t.lugares} valor={mesa.lugares ?? LUGARES_DE_ENTRADA} hasta={LUGARES_HASTA} disabled={busy} onCambiar={(lugares) => onCambiar({ lugares })} />
      </View>
      <BotonLleno label={t.mover} onPress={onMover} />
      <Pressable accessibilityRole="button" disabled={busy} onPress={onQuitar} style={{ minHeight: SIZE.tapTarget, justifyContent: 'center', alignSelf: 'flex-start' }}>
        <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.error }}>{t.quitar}</Text>
      </Pressable>
    </>
  );
}

function HojaDeMesa({ onCerrar, children }: { onCerrar: () => void; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onCerrar}>
      {/* Nothing resizes a Modal for Android's keyboard, so it pads on both phones, as `Cuentanos` does. */}
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: 'flex-end', paddingTop: insets.top, backgroundColor: 'rgba(32, 29, 22, 0.45)' }}>
        <Pressable accessibilityRole="button" accessibilityLabel={ES.plano.listo} onPress={onCerrar} style={{ flexGrow: 1, minHeight: SIZE.space }} />
        <View style={{ flexShrink: 1, backgroundColor: PALETTE.fondo, borderTopLeftRadius: ESQUINA.hoja, borderTopRightRadius: ESQUINA.hoja }}>
          <ScrollView
            bounces={false}
            keyboardShouldPersistTaps="handled"
            style={{ flexGrow: 0 }}
            contentContainerStyle={{ padding: SIZE.space * 1.5, paddingBottom: insets.bottom + SIZE.space * 1.5, gap: SIZE.space }}
          >
            <Text accessibilityRole="header" style={{ ...letraEncabezado(SIZE), color: PALETTE.tinta }}>
              {ES.plano.editar}
            </Text>
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
