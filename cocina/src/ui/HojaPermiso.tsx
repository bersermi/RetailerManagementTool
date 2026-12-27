import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAutorizar, usePersonas } from '@/api/hooks';
import { formatMXN } from '@/format/mxn';
import { pidePin, porQueNo, quienAutoriza, type Permiso } from '@/api/poderes';
import { useTeclas } from '@/lib/teclas';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { letraTitulo } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { useHojaAncha } from '@/theme/useAncha';
import { TITULO_HASTA } from '@/theme/useLetraGrande';
import { BotonLleno } from '@/ui/BotonLleno';
import { Ficha } from '@/ui/Ficha';
import { Teclado } from '@/ui/Teclado';
import { Text } from '@/ui/Texto';

// ============================================================================
// THE PIN OF WHOEVER RUNS THE KITCHEN, ON THE DEVICE OF WHO ASKS. Card 153 of the board, on
// `0121`'s `allow_once`: a refund, a discount, money out of the till or cancelling what is paid.
//
//   const permiso = usePermiso(kitchenId);
//   const hecho = await permiso.con({ que: 'devolver', de: [refundId], monto: 8500 }, () => refund(…));
//   if (!hecho.si) return;            // she closed the sheet: nothing was done
//   …
//   {permiso.hoja}
//
// `con` does it, and only if the database says `TD038` asks for the PIN and does it again. What goes
// into the outbox answers no screen: it keeps what came back `TD038`, `pedir` asks for the PIN of
// that one, with the same id and amount it was sent with, and on `true` the outbox sends it again.
//
// ⚠️ FOR ONE ACTION: the database spends the permission with the id it names.
// ⚠️ DRAWN INSIDE THE SHEET THAT ASKS, when one is open: an iPhone does not open a second sheet
// beside the first, only within it.
// ⚠️ THE PIN IS NEVER SHOWN NOR KEPT: who asks is looking at the screen.
// NO CHECK CAN SEE THIS SHEET (ADR-035 §2.11).
// ============================================================================

export type Hecho<T> = { readonly si: true; readonly valor: T } | { readonly si: false };

interface Pedido {
  readonly permiso: Permiso;
  readonly mejorNo: (() => void) | null;
  readonly listo: (si: boolean) => void;
}

/** `aviso`: what whoever puts the PIN is told before, read while the sheet is up. */
export function usePermiso(kitchenId: string | null, aviso?: (permiso: Permiso) => string | null): {
  readonly con: <T>(permiso: Permiso, hacer: () => Promise<T>) => Promise<Hecho<T>>;
  /** `mejorNo`: it keeps waiting when the sheet is closed, and this takes it back. */
  readonly pedir: (permiso: Permiso, mejorNo?: () => void) => Promise<boolean>;
  readonly hoja: ReactNode;
} {
  const [pedido, setPedido] = useState<Pedido | null>(null);
  const abierto = useRef<Pedido | null>(null);
  const cerrar = useCallback((si: boolean) => {
    abierto.current?.listo(si);
    abierto.current = null;
    setPedido(null);
  }, []);
  // The screen left with the sheet open: whoever waits is told no.
  useEffect(() => () => abierto.current?.listo(false), []);
  const pedir = useCallback(
    (permiso: Permiso, mejorNo?: () => void) =>
      new Promise<boolean>((listo) => {
        abierto.current?.listo(false);
        abierto.current = { permiso, mejorNo: mejorNo ?? null, listo };
        setPedido(abierto.current);
      }),
    [],
  );
  const con = useCallback(
    async <T,>(permiso: Permiso, hacer: () => Promise<T>): Promise<Hecho<T>> => {
      try {
        return { si: true, valor: await hacer() };
      } catch (thrown) {
        if (!pidePin(thrown)) throw thrown;
      }
      if (!(await pedir(permiso))) return { si: false };
      return { si: true, valor: await hacer() };
    },
    [pedir],
  );
  const hoja = pedido === null || kitchenId === null ? null : <HojaPermiso kitchenId={kitchenId} permiso={pedido.permiso} aviso={aviso?.(pedido.permiso) ?? null} mejorNo={pedido.mejorNo} onListo={cerrar} />;
  return useMemo(() => ({ con, pedir, hoja }), [con, pedir, hoja]);
}

function HojaPermiso({ kitchenId, permiso, aviso, mejorNo, onListo }: { kitchenId: string; permiso: Permiso; aviso: string | null; mejorNo: (() => void) | null; onListo: (si: boolean) => void }) {
  const t = ES.permiso;
  // ⚠️ What waits is not taken back by closing the sheet, and *Cancelar* read as if it were (the walk of 2026-12-27).
  const cerrar = mejorNo === null ? t.cancelar : t.despues;
  const ancha = useHojaAncha();
  const insets = useSafeAreaInsets();
  const equipo = usePersonas(kitchenId);
  const { autorizar, busy } = useAutorizar(kitchenId);
  const [elegida, setElegida] = useState<string | null>(null);
  const [pin, setPin] = useState('');
  const [problema, setProblema] = useState<string | null>(null);

  const quienes = quienAutoriza(equipo.data);
  const quien = quienes.length === 1 ? quienes[0] : quienes.find((p) => p.id === elegida);
  const sinLeer = equipo.data === undefined && (equipo.isError || equipo.fetchStatus === 'paused');
  const texto = { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta } as const;

  async function enviar() {
    if (busy) return;
    if (quien === undefined) return setProblema(t.faltaQuien);
    if (pin.length < 4) return setProblema(t.faltaPin);
    const r = await autorizar(permiso, quien.id, pin);
    setPin('');
    if (typeof r === 'string') return setProblema(r);
    if (r.si) return onListo(true);
    setProblema(porQueNo(r, quien.nombre));
  }

  function tecla(cual: string) {
    if (busy) return;
    setProblema(null);
    setPin((antes) => (cual === 'borrar' ? antes.slice(0, -1) : (antes + cual).slice(0, 6)));
  }

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={() => onListo(false)}>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(32, 29, 22, 0.45)' }}>
        <Pressable accessibilityRole="button" accessibilityLabel={cerrar} onPress={() => onListo(false)} style={{ flexGrow: 1, minHeight: insets.top + SIZE.space }} />
        <View style={[{ flexShrink: 1, backgroundColor: PALETTE.fondo, borderTopLeftRadius: ESQUINA.hoja, borderTopRightRadius: ESQUINA.hoja }, ancha]}>
          <ScrollView bounces={false} style={{ flexGrow: 0 }} contentContainerStyle={{ padding: SIZE.space * 1.5, paddingBottom: insets.bottom + SIZE.space * 1.5, gap: SIZE.space }}>
            <Text accessibilityRole="header" style={{ ...letraTitulo(SIZE), color: PALETTE.tinta }} maxFontSizeMultiplier={TITULO_HASTA}>
              {t.titulo[permiso.que](permiso.monto === undefined ? null : formatMXN(permiso.monto))}
            </Text>
            {aviso !== null && (
              <Text accessibilityLiveRegion="polite" style={{ ...texto, fontWeight: '700' }}>
                {aviso}
              </Text>
            )}
            {equipo.data === undefined ? (
              sinLeer ? (
                <>
                  <Text style={{ ...texto, fontWeight: '600', color: PALETTE.error }}>{ES.personas.sinLeer}</Text>
                  <BotonLleno label={t.otraVez} busy={equipo.isFetching && !equipo.isPaused} onPress={() => void equipo.refetch()} />
                </>
              ) : (
                <ActivityIndicator color={PALETTE.accion} />
              )
            ) : quienes.length === 0 ? (
              <Text style={texto}>{t.nadie}</Text>
            ) : (
              <>
                <Text style={texto}>{quien === undefined ? t.quien : t.pon(quien.nombre)}</Text>
                {1 < quienes.length && (
                  <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap }}>
                    {quienes.map((p) => (
                      <Ficha
                        key={p.id}
                        texto={p.nombre}
                        on={p.id === quien?.id}
                        disabled={busy}
                        onPress={() => {
                          setElegida(p.id);
                          setPin('');
                          setProblema(null);
                        }}
                      />
                    ))}
                  </View>
                )}
                <Puntos cuantos={pin.length} mal={problema !== null} />
                {problema !== null && (
                  <Text accessibilityLiveRegion="polite" style={{ ...texto, fontWeight: '600', color: PALETTE.error, textAlign: 'center' }}>
                    {problema}
                  </Text>
                )}
                <Teclado onTecla={tecla} />
                <Intro onIntro={() => void enviar()} />
                <BotonLleno variante="principal" label={busy ? t.autorizando : t.autorizar} busy={busy} onPress={() => void enviar()} />
              </>
            )}
            <BotonLleno variante="discreto" label={cerrar} onPress={() => onListo(false)} />
            {mejorNo !== null && (
              <BotonLleno
                variante="discreto"
                label={t.mejorNo}
                busy={busy}
                onPress={() => {
                  mejorNo();
                  onListo(false);
                }}
              />
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

/** How many she has typed, and never which. */
function Puntos({ cuantos, mal }: { cuantos: number; mal: boolean }) {
  return (
    <View accessible accessibilityLabel={ES.permiso.puntos(cuantos)} style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: SIZE.space, minHeight: 32 }}>
      {Array.from({ length: Math.max(4, cuantos) }, (_, i) => (
        <View
          key={i}
          style={{
            width: 16,
            height: 16,
            borderRadius: 8,
            borderWidth: 2,
            borderColor: mal ? PALETTE.error : i < cuantos ? PALETTE.accion : PALETTE.tintaApagada,
            backgroundColor: i < cuantos ? PALETTE.accion : 'transparent',
          }}
        />
      ))}
    </View>
  );
}

/** A computer's own *Enter*. */
function Intro({ onIntro }: { onIntro: () => void }) {
  useTeclas((key) => {
    if (key !== 'Enter') return false;
    onIntro();
    return true;
  });
  return null;
}
