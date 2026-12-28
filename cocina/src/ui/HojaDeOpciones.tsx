import { useRef, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Pressable, ScrollView, View, type TextInput } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useGuardarPlatillos } from '@/api/hooks';
import { LIMITES, type Grupo, type Platillos } from '@/api/platillos';
import { newId } from '@/lib/ids';
import {
  cambioLista,
  cuantasSePuede,
  enCuantos,
  listaDe,
  listaGuardada,
  listaNueva,
  listaTrasOtroTelefono,
  revisarLista,
  type Clase,
  type Lista,
} from '@/lib/opciones';
import { useSenal } from '@/lib/useSenal';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { letraTitulo } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { useHojaAncha } from '@/theme/useAncha';
import { TITULO_HASTA, useLetraGrande } from '@/theme/useLetraGrande';
import { BotonLleno } from '@/ui/BotonLleno';
import { Campo } from '@/ui/Campo';
import { Modal } from '@/ui/Encima';
import { Ficha } from '@/ui/Ficha';
import { FilaInterruptor } from '@/ui/FilaInterruptor';
import { Grupo as Filas } from '@/ui/Grupo';
import { Icono } from '@/ui/Icono';
import { Text } from '@/ui/Texto';

// ============================================================================
// ONE LIST OF OPTIONS, WRITTEN OR CHANGED, on a sheet over *Menú* or over the dish she was writing,
// which waits under it as she left it. Card 130 of the board; what it decides is `@/lib/opciones`.
//
// ⚠️ IT SAVES BY ITSELF, apart from the dish: the list is of all the dishes that use it, and the
// sheet says how many before she touches anything.
// ⚠️ CLOSING IT AND TAKING IT OFF ASK ON THE SHEET ITSELF: an iPhone does not stand a second sheet
// over one reliably. NO CHECK CAN SEE THIS (ADR-035 §2.11).
// ============================================================================

export type QuePaso = { readonly kind: 'guardada' | 'quitada'; readonly id: string; readonly nombre: string; readonly menu: Platillos };

export function HojaDeOpciones({
  kitchenId,
  menu,
  abre,
  onCerrar,
  onListo,
}: {
  kitchenId: string;
  menu: Platillos;
  /** One of hers, or the kind of a new one. */
  abre: Grupo | Clase;
  onCerrar: () => void;
  onListo: (paso: QuePaso) => void;
}) {
  const insets = useSafeAreaInsets();
  const ancha = useHojaAncha();
  const grande = useLetraGrande();
  const senal = useSenal();
  const { guardar, busy } = useGuardarPlatillos(kitchenId);
  const [inicial] = useState<Lista>(() => (typeof abre === 'string' ? listaNueva(menu, abre, [newId(), newId(), newId()]) : listaDe(abre)));
  const [l, setL] = useState<Lista>(inicial);
  const [problema, setProblema] = useState<string | null>(null);
  const [pregunta, setPregunta] = useState<'cerrar' | 'quitar' | null>(null);
  const cajas = useRef(new Map<string, TextInput>());
  const [enfocar, setEnfocar] = useState<string | null>(null);

  const esNueva = typeof abre === 'string';
  const platillos = esNueva ? 0 : enCuantos(menu, l.id);
  const nota = { fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada } as const;

  const poner = (parte: Partial<Lista>) => {
    setProblema(null);
    setL((antes) => ({ ...antes, ...parte }));
  };
  const ponerOpcion = (id: string, parte: { nombre?: string; extra?: string }) =>
    poner({ opciones: l.opciones.map((o) => (o.id === id ? { ...o, ...parte } : o)) });
  const caben = l.opciones.length < LIMITES.opcionesPorGrupo;

  function otra() {
    if (!caben) return;
    const id = newId();
    setEnfocar(id);
    poner({ opciones: [...l.opciones, { id, nombre: '', extra: '' }] });
  }
  /** Is there somewhere for Enter to go from this one? If not, the key says *Listo* and closes the keyboard. */
  const sigue = (i: number) => i + 1 < l.opciones.length || (caben && l.opciones[i]?.nombre.trim() !== '');
  /** Enter goes to the next option, and past the last one makes another: a list is typed without a tap. */
  function siguiente(i: number) {
    const que = l.opciones[i + 1];
    if (que !== undefined) cajas.current.get(que.id)?.focus();
    else if (l.opciones[i]?.nombre.trim() !== '') otra();
  }

  function cerrar() {
    if (busy) return;
    if (pregunta !== null) setPregunta(null);
    else if (cambioLista(inicial, l)) {
      Keyboard.dismiss();
      setPregunta('cerrar');
    } else onCerrar();
  }

  async function enviar() {
    if (busy) return;
    const falta = revisarLista(l);
    if (falta !== null) return setProblema(falta);
    Keyboard.dismiss();
    const cambios = listaGuardada(l);
    const respuesta = await guardar(cambios);
    if (respuesta.kind === 'fallo') return setProblema(respuesta.problema);
    if (respuesta.kind === 'otro') {
      const { lista, aviso } = listaTrasOtroTelefono(l, respuesta.menu);
      setL(lista);
      return setProblema(aviso);
    }
    onListo({ kind: 'guardada', id: l.id, nombre: cambios.grupos?.[0]?.nombre ?? '', menu: respuesta.menu });
  }

  async function quitar() {
    if (busy) return;
    const respuesta = await guardar({ quitar: { grupos: [l.id] } });
    if (respuesta.kind === 'fallo') {
      setPregunta(null);
      return setProblema(respuesta.problema);
    }
    onListo({ kind: 'quitada', id: l.id, nombre: inicial.nombre, menu: respuesta.menu });
  }

  const titulo =
    pregunta === 'cerrar' ? ES.platillos.salirTitulo : pregunta === 'quitar' ? ES.opciones.quitarTitulo(inicial.nombre) : esNueva ? ES.opciones.nueva[abre] : ES.opciones.cambiar;

  const pie = (
    <>
      {problema !== null && (
        <Text accessibilityLiveRegion="polite" style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.error }}>
          {problema}
        </Text>
      )}
      <BotonLleno variante="principal" label={busy ? ES.platillos.guardando : ES.opciones.guardar} busy={busy} onPress={() => void enviar()} />
      <BotonLleno variante="discreto" label={ES.opciones.cerrar} onPress={cerrar} />
    </>
  );

  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={cerrar}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: 'flex-end', paddingTop: insets.top, backgroundColor: 'rgba(32, 29, 22, 0.45)' }}>
        <Pressable accessibilityRole="button" accessibilityLabel={ES.opciones.cerrar} onPress={cerrar} style={{ flexGrow: 1, minHeight: SIZE.space * 2 }} />
        <View
          style={[
            {
              flexShrink: 1,
              backgroundColor: PALETTE.fondo,
              borderTopLeftRadius: ESQUINA.hoja,
              borderTopRightRadius: ESQUINA.hoja,
              padding: SIZE.space * 1.5,
              paddingBottom: insets.bottom + SIZE.space * 1.5,
              gap: SIZE.space,
            },
            ancha,
          ]}
        >
          <Text accessibilityRole="header" style={{ ...letraTitulo(SIZE), color: PALETTE.tinta }} maxFontSizeMultiplier={TITULO_HASTA}>
            {titulo}
          </Text>

          {pregunta !== null ? (
            <>
              <Text style={{ fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta }}>
                {pregunta === 'cerrar' ? ES.opciones.cerrarTexto : ES.opciones.quitarTexto(platillos)}
              </Text>
              {pregunta === 'cerrar' ? (
                <>
                  {/* ⚠️ What stands out is staying: the other one loses what she wrote. */}
                  <BotonLleno variante="principal" label={ES.platillos.seguir} onPress={() => setPregunta(null)} />
                  <BotonLleno variante="discreto" label={ES.platillos.salir} onPress={onCerrar} />
                </>
              ) : (
                <>
                  <BotonLleno variante="principal" label={busy ? ES.platillos.quitando : ES.opciones.quitarlas} busy={busy} onPress={() => void quitar()} />
                  <BotonLleno variante="discreto" label={ES.opciones.dejarlas} onPress={() => setPregunta(null)} />
                </>
              )}
            </>
          ) : (
            <>
              <ScrollView keyboardShouldPersistTaps="handled" style={{ flexShrink: 1 }} contentContainerStyle={{ gap: SIZE.space * 1.25, paddingBottom: SIZE.rowGap }}>
                {senal === false && <Text style={nota}>{ES.platillos.sinSenal}</Text>}
                {platillos > 0 && (
                  <Text style={{ fontSize: SIZE.bodySize - 1, lineHeight: 20, fontWeight: '600', color: PALETTE.tinta }}>{ES.opciones.enCuantos(platillos)}</Text>
                )}
                <Campo
                  label={ES.opciones.nombre}
                  placeholder={ES.opciones.nombreEjemplo}
                  value={l.nombre}
                  autoCapitalize="sentences"
                  autoComplete="off"
                  autoFocus={abre === 'elegir'}
                  returnKeyType="next"
                  submitBehavior="submit"
                  onSubmitEditing={() => siguiente(-1)}
                  editable={!busy}
                  onChangeText={(nombre) => poner({ nombre })}
                />

                <View style={{ gap: SIZE.rowGap }}>
                  {l.opciones.map((o, i) => {
                    const nombre = (
                      <Campo
                        ref={(caja) => {
                          if (caja === null) cajas.current.delete(o.id);
                          else cajas.current.set(o.id, caja);
                        }}
                        grows={!grande}
                        label={ES.opciones.opcion(i + 1)}
                        placeholder={ES.opciones.opcionEjemplo(inicial.obligatoria, i)}
                        value={o.nombre}
                        autoCapitalize="sentences"
                        autoComplete="off"
                        autoFocus={o.id === enfocar}
                        returnKeyType="next"
                        submitBehavior="submit"
                        onSubmitEditing={() => siguiente(i)}
                        editable={!busy}
                        onChangeText={(nombre) => ponerOpcion(o.id, { nombre })}
                      />
                    );
                    return (
                      <View key={o.id} style={{ gap: SIZE.rowGap }}>
                        {grande && nombre}
                        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: SIZE.rowGap }}>
                          {!grande && nombre}
                          <View style={grande ? { flex: 1 } : { width: 96 }}>
                            <Campo
                              label={ES.opciones.extra}
                              accessibilityLabel={ES.opciones.extraDe(i + 1)}
                              placeholder={ES.opciones.sinExtra}
                              value={o.extra}
                              keyboardType="decimal-pad"
                              inputMode="decimal"
                              autoComplete="off"
                              editable={!busy}
                              returnKeyType={sigue(i) ? 'next' : 'done'}
                              submitBehavior={sigue(i) ? 'submit' : 'blurAndSubmit'}
                              inputAccessoryViewButtonLabel={sigue(i) ? ES.opciones.siguiente : ES.publicar.listo}
                              onSubmitEditing={() => siguiente(i)}
                              onChangeText={(extra) => ponerOpcion(o.id, { extra })}
                            />
                          </View>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={ES.opciones.quitarOpcion(i + 1)}
                            disabled={busy || l.opciones.length === 1}
                            onPress={() => poner({ opciones: l.opciones.filter((una) => una.id !== o.id) })}
                            style={{ minWidth: SIZE.tapTarget, minHeight: SIZE.tapTarget, alignItems: 'center', justifyContent: 'center', opacity: l.opciones.length === 1 ? 0.3 : 1 }}
                          >
                            <Icono name="close" size={20} color={PALETTE.tintaApagada} />
                          </Pressable>
                        </View>
                      </View>
                    );
                  })}
                  {caben && (
                    <Pressable accessibilityRole="button" disabled={busy} onPress={otra} style={{ minHeight: SIZE.tapTarget, justifyContent: 'center', alignSelf: 'flex-start' }}>
                      <Text style={{ fontSize: SIZE.bodySize, fontWeight: '700', color: PALETTE.accion }}>{ES.opciones.otra}</Text>
                    </Pressable>
                  )}
                </View>

                <View style={{ gap: SIZE.rowGap }}>
                  <Text style={{ fontSize: SIZE.smallSize, fontWeight: '600', color: PALETTE.tintaApagada }}>{ES.opciones.cuantas}</Text>
                  <View accessibilityRole="radiogroup" accessibilityLabel={ES.opciones.cuantas} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap }}>
                    {cuantasSePuede(l).map((n) => (
                      <Ficha
                        key={String(n)}
                        texto={n === null ? ES.opciones.lasQueQuiera : String(n)}
                        on={l.cuantas === n}
                        disabled={busy}
                        onPress={() => poner({ cuantas: n })}
                      />
                    ))}
                  </View>
                  <Filas>
                    <FilaInterruptor
                      icono="check"
                      titulo={ES.opciones.obligatoria}
                      detalle={l.obligatoria ? ES.opciones.obligatoriaSi : ES.opciones.obligatoriaNo}
                      encendido={l.obligatoria}
                      disabled={busy}
                      onCambiar={(obligatoria) => poner({ obligatoria })}
                    />
                    {l.obligatoria && l.cuantas !== null && l.cuantas > 1 && (
                      <FilaInterruptor
                        icono="minus"
                        titulo={ES.opciones.menos}
                        detalle={l.menos ? ES.opciones.menosSi(l.cuantas) : ES.opciones.menosNo(l.cuantas)}
                        encendido={l.menos}
                        disabled={busy}
                        onCambiar={(menos) => poner({ menos })}
                      />
                    )}
                  </Filas>
                </View>

                {!esNueva && (
                  <Pressable
                    accessibilityRole="button"
                    disabled={busy}
                    onPress={() => {
                      Keyboard.dismiss();
                      setPregunta('quitar');
                    }}
                    style={{ minHeight: SIZE.tapTarget, justifyContent: 'center', alignSelf: 'flex-start' }}
                  >
                    <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.error }}>{ES.opciones.quitar}</Text>
                  </Pressable>
                )}
                {grande && pie}
              </ScrollView>
              {!grande && pie}
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
