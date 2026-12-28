import { Stack, router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, Pressable, View, type TextInput } from 'react-native';

import { delLugar } from '@/api/domicilio';
import { useDomicilio, useDondeEsta, useGuardarDomicilio, useKitchen, usePoderes, useSuRol } from '@/api/hooks';
import { llevaSuLugar } from '@/api/poderes';
import { alVolver } from '@/lib/atras';
import { conEnter } from '@/lib/conEnter';
import { COLONIA_HASTA, COMOS, ZONAS_HASTA, borradorDe, cambio, conRenglon, ofreceGratis, revisar, type Borrador, type Domicilio, type Renglon } from '@/lib/domicilio';
import { newId } from '@/lib/ids';
import { useNota } from '@/lib/NotaProvider';
import { useSenal } from '@/lib/useSenal';
import { ES } from '@/strings';
import { letraEncabezado } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { useLetraGrande } from '@/theme/useLetraGrande';
import { Banda } from '@/ui/Banda';
import { BotonLleno } from '@/ui/BotonLleno';
import { Campo } from '@/ui/Campo';
import { DejarDeUsar } from '@/ui/DejarDeUsar';
import { FilaOpcion } from '@/ui/FilaOpcion';
import { Grupo } from '@/ui/Grupo';
import { HojaConfirmar } from '@/ui/HojaConfirmar';
import { Icono } from '@/ui/Icono';
import { PantallaConPie } from '@/ui/PantallaConPie';
import { Text } from '@/ui/Texto';

// ============================================================================
// *A DOMICILIO*, `/domicilio`: what she charges to deliver. Card 213 of the board, on `0152`; ⚠️ off for everyone while
// Wera's switch `domicilio` is off. ⚠️ ONE QUESTION, FIVE ANSWERS: three of them ask for nothing else, or for one amount,
// so who is starting is done in two taps; the lists are only for who charges by them.
// ⚠️ LEAVING WITH SOMETHING CHANGED ASKS FIRST; what is read meanwhile changes nothing under her.
// NO CHECK CAN SEE THIS SCREEN (ADR-035 §2.11).
// ============================================================================

const salir = () => (router.canGoBack() ? router.back() : router.replace('/mi-cocina'));

export default function ADomicilio() {
  const t = ES.domicilio;
  const kitchen = useKitchen();
  const kitchenId = kitchen?.id ?? null;
  const domicilio = useDomicilio(kitchenId);
  const suRol = useSuRol(kitchenId);
  const rol = suRol.data;
  const lleva = llevaSuLugar(rol, usePoderes(kitchenId), 'menu');
  const { donde } = useDondeEsta(kitchenId);
  const [sucio, setSucio] = useState(false);
  const [saliendo, setSaliendo] = useState(false);
  const [base, setBase] = useState<Domicilio | null>(null);
  const onCambio = useCallback((algo: boolean) => setSucio(algo), []);

  const leido = delLugar(domicilio.data, donde);
  if (leido !== undefined && !sucio && (base?.version !== leido.version || base.lugarId !== leido.lugarId)) setBase(leido);

  const volver = () => (sucio ? setSaliendo(true) : salir());
  useEffect(() => {
    if (!sucio || saliendo) return undefined;
    const sub = alVolver(() => {
      setSaliendo(true);
      return true;
    });
    return () => sub.remove();
  }, [sucio, saliendo]);

  const texto = { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta } as const;
  const banda = <Banda titulo={t.titulo} antetitulo={donde.k === 'aqui' ? donde.sucursal.nombre : (kitchen?.displayName ?? null)} volver={{ label: t.volver, onPress: volver }} />;
  const sinLeer = (domicilio.isError && domicilio.data === undefined) || (suRol.isError && rol === undefined);

  return (
    <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
      <Stack.Screen options={{ gestureEnabled: !sucio }} />
      {kitchen !== null && base !== null && domicilio.data?.seOfrece === true && lleva ? (
        <Editor key={`${kitchen.id}:${base.version}`} kitchenId={kitchen.id} antes={base} duena={rol === 'owner'} banda={banda} onCambio={onCambio} onListo={salir} />
      ) : (
        <>
          {banda}
          <View style={{ padding: SIZE.space * 2, gap: SIZE.space }}>
            {sinLeer ? (
              <>
                <Text style={texto}>{t.sinLeer}</Text>
                <BotonLleno
                  label={ES.cocina.otraVez}
                  busy={domicilio.isFetching || suRol.isFetching}
                  onPress={() => {
                    void domicilio.refetch();
                    void suRol.refetch();
                  }}
                />
              </>
            ) : domicilio.data === undefined || rol === undefined || kitchen === null ? (
              <ActivityIndicator color={PALETTE.accion} />
            ) : (
              <Text style={texto}>{!domicilio.data.seOfrece ? t.apagado : lleva ? t.sinLeer : t.noPuedes}</Text>
            )}
          </View>
        </>
      )}
      <HojaConfirmar
        visible={saliendo}
        titulo={t.salirTitulo}
        texto={t.salirTexto}
        confirmar={t.salir}
        confirmando={t.salir}
        cancelar={t.seguir}
        ocupado={false}
        quedarse
        onConfirmar={async () => {
          setSaliendo(false);
          setSucio(false);
          salir();
          return null;
        }}
        onCerrar={() => setSaliendo(false)}
      />
    </View>
  );
}

function Editor({
  kitchenId,
  antes,
  duena,
  banda,
  onCambio,
  onListo,
}: {
  kitchenId: string;
  antes: Domicilio;
  duena: boolean;
  banda: React.ReactNode;
  onCambio: (sucio: boolean) => void;
  onListo: () => void;
}) {
  const t = ES.domicilio;
  const senal = useSenal();
  const { avisar } = useNota();
  const { guardar, poner, busy } = useGuardarDomicilio(kitchenId);
  const [b, setB] = useState<Borrador>(() => conRenglon(borradorDe(antes), newId()));
  const [problema, setProblema] = useState<string | null>(null);
  const [deOtra, setDeOtra] = useState<Domicilio | null>(null);
  /** The line just added: its box opens ready to write in. */
  const [nuevo, setNuevo] = useState<string | null>(null);

  const sucio = cambio(borradorDe(antes), b);
  useEffect(() => {
    onCambio(sucio);
  }, [sucio, onCambio]);

  const cambiar = (parte: Partial<Borrador>) => {
    setProblema(null);
    setB((x) => conRenglon({ ...x, ...parte }, newId()));
  };

  async function enviar() {
    if (busy) return;
    Keyboard.dismiss();
    const r = revisar(b, antes);
    if ('falta' in r) return setProblema(r.falta);
    if (!sucio) return onListo();
    const hecho = await guardar(r.domicilio);
    if (hecho.kind === 'fallo') return setProblema(hecho.problema);
    if (hecho.kind === 'cambio') return setDeOtra(hecho.domicilio);
    avisar(t.guardaste);
    onCambio(false);
    onListo();
  }

  const texto = { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta } as const;
  const nota = { fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada } as const;
  const encabezado = { ...letraEncabezado(SIZE), color: PALETTE.tinta } as const;
  const dinero = { keyboardType: 'decimal-pad', inputMode: 'decimal', autoComplete: 'off', editable: !busy, onSubmitEditing: conEnter(() => void enviar()) } as const;
  const lista = b.como === 'colonia' ? 'colonias' : b.como === 'distancia' ? 'distancias' : null;
  const renglones = lista === null ? [] : b[lista];
  const ponerRenglon = (id: string, parte: Partial<Renglon>) => lista !== null && cambiar({ [lista]: renglones.map((r) => (r.id === id ? { ...r, ...parte } : r)) });
  function agregar() {
    if (lista === null || ZONAS_HASTA <= renglones.length) return;
    const id = newId();
    setNuevo(id);
    cambiar({ [lista]: [...renglones, { id, que: '', costo: '' }] });
  }

  return (
    <PantallaConPie
      gap={SIZE.space * 2}
      // *Agregar otra* whole, over the number pad.
      bajoLaCaja={SIZE.tapTarget + SIZE.space * 2}
      banda={banda}
      pie={
        <>
          {problema !== null && (
            <Text accessibilityLiveRegion="polite" style={{ ...texto, color: PALETTE.error }}>
              {problema}
            </Text>
          )}
          {senal === false && <Text style={nota}>{t.sinSenal}</Text>}
          {deOtra !== null ? (
            <>
              <Text accessibilityLiveRegion="polite" style={{ ...texto, fontWeight: '600', color: PALETTE.error }}>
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
      }
    >
      <View style={{ gap: SIZE.rowGap }}>
        <Text accessibilityRole="header" style={encabezado}>
          {t.pregunta}
        </Text>
        <View accessibilityRole="radiogroup" accessibilityLabel={t.pregunta}>
          <Grupo sinIconos>
            {COMOS.map((c) => (
              <FilaOpcion key={c} titulo={t.como[c]} elegida={b.como === c} disabled={busy} onElegir={() => cambiar({ como: c })} />
            ))}
          </Grupo>
        </View>
        {b.como === 'cotizar' && <Text style={nota}>{t.cotizarDetalle}</Text>}
      </View>

      {b.como === 'fijo' && <Campo label={t.costo} placeholder={t.ejemplo} value={b.costo} {...dinero} onChangeText={(costo) => cambiar({ costo })} />}

      {lista !== null && (
        <View style={{ gap: SIZE.space }}>
          <View style={{ gap: 2 }}>
            <Text accessibilityRole="header" style={encabezado}>
              {t.lista[lista].titulo}
            </Text>
            <Text style={nota}>{t.lista[lista].detalle}</Text>
          </View>
          {renglones.map((r, i) => (
            <RenglonDeZona
              key={r.id}
              renglon={r}
              n={i + 1}
              lista={lista}
              busy={busy}
              enfocar={r.id === nuevo}
              solo={renglones.length === 1 && r.que === '' && r.costo === ''}
              onCambiar={(parte) => ponerRenglon(r.id, parte)}
              onQuitar={() => cambiar({ [lista]: renglones.filter((x) => x.id !== r.id) })}
              onOtra={agregar}
            />
          ))}
          {renglones.length < ZONAS_HASTA && <BotonLleno icon="plus" label={t.lista[lista].agregar} onPress={agregar} />}
        </View>
      )}

      {b.como !== null && (
        <View style={{ gap: SIZE.space }}>
          <Text accessibilityRole="header" style={encabezado}>
            {t.siQuieres}
          </Text>
          <Campo label={t.minimo} placeholder={t.ninguno} value={b.minimo} {...dinero} onChangeText={(minimo) => cambiar({ minimo })} />
          {ofreceGratis(b.como) && <Campo label={t.gratisDesde} placeholder={t.nunca} value={b.gratisDesde} {...dinero} onChangeText={(gratisDesde) => cambiar({ gratisDesde })} />}
        </View>
      )}
      {duena && !sucio && antes.como !== null && <DejarDeUsar kitchenId={kitchenId} servicio="domicilio" />}
    </PantallaConPie>
  );
}

/** A neighbourhood or a distance beside what it costs. On a computer, Enter goes to its amount and from there to one line more. */
function RenglonDeZona({
  renglon,
  n,
  lista,
  busy,
  enfocar,
  solo,
  onCambiar,
  onQuitar,
  onOtra,
}: {
  renglon: Renglon;
  n: number;
  lista: 'colonias' | 'distancias';
  busy: boolean;
  enfocar: boolean;
  /** The only line, and nothing in it: there is nothing to take off. */
  solo: boolean;
  onCambiar: (parte: Partial<Renglon>) => void;
  onQuitar: () => void;
  onOtra: () => void;
}) {
  const t = ES.domicilio;
  const d = t.lista[lista];
  const grande = useLetraGrande();
  const cajaDeCosto = useRef<TextInput>(null);
  const distancia = lista === 'distancias';
  const nombre = (
    <Campo
      grows={!grande}
      label={d.que}
      accessibilityLabel={d.queN(n)}
      placeholder={d.queEjemplo}
      value={renglon.que}
      maxLength={distancia ? 6 : COLONIA_HASTA}
      autoFocus={enfocar}
      autoComplete="off"
      autoCapitalize="words"
      editable={!busy}
      {...(distancia ? ({ keyboardType: 'decimal-pad', inputMode: 'decimal' } as const) : ({ returnKeyType: 'next', submitBehavior: 'submit' } as const))}
      onSubmitEditing={() => cajaDeCosto.current?.focus()}
      onChangeText={(que) => onCambiar({ que })}
    />
  );
  return (
    <View style={{ gap: SIZE.rowGap }}>
      {grande && nombre}
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: SIZE.rowGap }}>
        {!grande && nombre}
        <View style={grande || distancia ? { flex: 1 } : { width: 96 }}>
          <Campo
            ref={cajaDeCosto}
            label={t.costoCorto}
            accessibilityLabel={d.costoN(n)}
            placeholder={t.porVer}
            value={renglon.costo}
            keyboardType="decimal-pad"
            inputMode="decimal"
            autoComplete="off"
            editable={!busy}
            onSubmitEditing={conEnter(onOtra)}
            onChangeText={(costo) => onCambiar({ costo })}
          />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={d.quitarN(n)}
          accessibilityState={{ disabled: busy || solo }}
          disabled={busy || solo}
          onPress={onQuitar}
          style={{ minWidth: SIZE.tapTarget, minHeight: SIZE.tapTarget, alignItems: 'center', justifyContent: 'center', opacity: solo ? 0 : 1 }}
        >
          <Icono name="close" size={20} color={PALETTE.tintaApagada} />
        </Pressable>
      </View>
    </View>
  );
}
