import { useEffect, useState, type ReactNode } from 'react';
import { Keyboard, Pressable, View } from 'react-native';

import type { Rol } from '@/api/equipo';
import { useGuardarPersona } from '@/api/hooks';
import {
  NOMBRE_HASTA,
  PUESTOS,
  avisoDePin,
  borradorDePersona,
  cambioPersona,
  conPuesto,
  personaPayload,
  pinSugerido,
  queHace,
  revisarPersona,
  seQuita,
  soloDigitos,
  type BorradorDePersona,
  type Equipo,
  type Miembro,
} from '@/api/personas';
import { conEnter } from '@/lib/conEnter';
import { newId } from '@/lib/ids';
import { useNota } from '@/lib/NotaProvider';
import { useSenal } from '@/lib/useSenal';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { letraEncabezado } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { BotonLleno } from '@/ui/BotonLleno';
import { Campo } from '@/ui/Campo';
import { Formulario } from '@/ui/Formulario';
import { Ficha } from '@/ui/Ficha';
import { FilaInterruptor } from '@/ui/FilaInterruptor';
import { Grupo } from '@/ui/Grupo';
import { HojaConfirmar } from '@/ui/HojaConfirmar';
import { Icono } from '@/ui/Icono';
import { PantallaConPie } from '@/ui/PantallaConPie';
import { Text } from '@/ui/Texto';

// ============================================================================
// ONE PERSON OF HER TEAM: her name, what she does and her PIN. Card 150 of the board, on `0120`.
// On a phone it is a screen (`/persona`), in a wide window the box beside the list (`/equipo`).
//
// ⚠️ A NEW ONE COMES WITH A PIN ALREADY WRITTEN, four digits out of chance, so adding somebody is a
// name and one tap. It is said once more when it is saved, and never again: nobody can read it back.
// ⚠️ WHO HAS HER OWN ACCOUNT has her name there; here, only her posts and her PIN. Of the owner and
// the manager, only the PIN: they do every post's work.
// ⚠️ REMOVING ONE WITH AN ACCOUNT SAYS WHAT IS LOST: what her phone has not sent yet.
// NO CHECK CAN SEE THIS SCREEN (ADR-035 §2.11).
// ============================================================================

export function EditorDePersona({
  kitchenId,
  equipo,
  rol,
  miembro,
  enCaja = false,
  banda = null,
  onCambio,
  onListo,
}: {
  kitchenId: string;
  equipo: Equipo;
  rol: Rol | null | undefined;
  /** `null` writes a new one. */
  miembro: Miembro | null;
  enCaja?: boolean;
  /** A phone's header, which scrolls with the form when the letters are very large. */
  banda?: ReactNode;
  /** Whether leaving now would lose something. */
  onCambio: (sucio: boolean) => void;
  /** Saved or taken off. */
  onListo: () => void;
}) {
  const t = ES.personas;
  const senal = useSenal();
  const { avisar } = useNota();
  const { guardar, quitar, busy } = useGuardarPersona(kitchenId);
  const [inicial] = useState<BorradorDePersona>(() => borradorDePersona(miembro, newId()));
  const [b, setB] = useState<BorradorDePersona>(() => (miembro === null ? { ...inicial, pin: pinSugerido(Math.random) } : inicial));
  // ⚠️ What is kept already, when her data went and her PIN did not: the next press compares with it.
  const [guardado, setGuardado] = useState<Miembro | null>(miembro);
  const [problema, setProblema] = useState<string | null>(null);
  const [quitando, setQuitando] = useState(false);

  const esNueva = miembro === null;
  // The PIN that came written is not something she would lose.
  const sucio = esNueva ? cambioPersona(inicial, { ...b, pin: '' }) : cambioPersona(inicial, b);
  useEffect(() => {
    onCambio(sucio);
  }, [sucio, onCambio]);

  const conNombre = miembro === null || !miembro.conCuenta;
  const deEquipo = miembro === null || miembro.nivel === 'staff' || !miembro.conCuenta;
  const nota = { fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada } as const;
  const rotulo = { fontSize: SIZE.smallSize, fontWeight: '600', color: PALETTE.tintaApagada } as const;
  const aviso = miembro === null ? null : avisoDePin(miembro);

  const poner = (parte: Partial<BorradorDePersona>) => {
    setProblema(null);
    setB((antes) => ({ ...antes, ...parte }));
  };

  async function enviar() {
    if (busy) return;
    Keyboard.dismiss();
    const falta = revisarPersona(b, miembro, equipo);
    if (falta !== null) return setProblema(falta);
    const persona = personaPayload(b, guardado);
    if (persona === null && b.pin === '') return onListo();
    const respuesta = await guardar(persona, b.pin, guardado);
    if (respuesta.kind === 'fallo') return setProblema(respuesta.problema);
    const { nombre } = respuesta.miembro;
    if (respuesta.kind === 'sinPin') {
      setGuardado(respuesta.miembro);
      return setProblema(t.faltoPin(nombre, respuesta.problema));
    }
    avisar(esNueva ? t.agregaste(nombre, b.pin) : b.pin !== '' ? t.cambiastePin(nombre, b.pin) : t.guardaste(nombre));
    onCambio(false);
    onListo();
  }

  async function quitarla(): Promise<string | null> {
    if (miembro === null) return null;
    const fallo = await quitar(miembro);
    if (fallo !== null) return fallo;
    setQuitando(false);
    avisar(t.quitaste(miembro.nombre));
    onCambio(false);
    onListo();
    return null;
  }

  const campos = (
    <>
      {senal === false && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: SIZE.rowGap, padding: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
          <Icono name="wifi-off" size={18} color={PALETTE.tintaApagada} />
          <Text style={{ ...nota, flex: 1 }}>{t.sinSenal}</Text>
        </View>
      )}

      {conNombre ? (
        <Campo
          label={t.nombre}
          placeholder={t.nombreEjemplo}
          value={b.nombre}
          maxLength={NOMBRE_HASTA}
          autoCapitalize="words"
          autoComplete="off"
          autoFocus={esNueva}
          editable={!busy}
          onSubmitEditing={conEnter(() => void enviar())}
          onChangeText={(nombre) => poner({ nombre })}
        />
      ) : (
        <View style={{ gap: 2 }}>
          <Text style={{ fontSize: SIZE.bodySize, fontWeight: '700', color: PALETTE.tinta }}>{miembro.nombre}</Text>
          {miembro.nivel !== 'staff' && <Text style={nota}>{queHace(miembro)}</Text>}
          {!miembro.yo && <Text style={nota}>{t.conCuenta}</Text>}
        </View>
      )}

      <View style={{ gap: SIZE.rowGap }}>
        {aviso !== null && <Text style={{ fontSize: SIZE.smallSize, lineHeight: 19, fontWeight: '600', color: PALETTE.error }}>{aviso}</Text>}
        <Campo
          label={miembro?.conPin === true ? t.pinNuevo : t.pin}
          accion={{ etiqueta: t.otroPin, onPress: () => !busy && poner({ pin: pinSugerido(Math.random) }) }}
          placeholder={miembro?.conPin === true ? t.pinDejar : undefined}
          value={b.pin}
          keyboardType="number-pad"
          inputMode="numeric"
          autoComplete="off"
          editable={!busy}
          onSubmitEditing={conEnter(() => void enviar())}
          onChangeText={(escrito) => poner({ pin: soloDigitos(escrito) })}
        />
        <Text style={nota}>{miembro?.yo === true ? t.pinTuyo : miembro?.conPin === true && aviso === null ? t.pinYa : miembro?.conCuenta === true ? t.pinOpcional : t.pinDetalle}</Text>
      </View>

      {deEquipo && !b.encargada && (
        <View style={{ gap: SIZE.rowGap }}>
          <Text style={rotulo}>{t.puestosTitulo}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap }}>
            {PUESTOS.map((p) => (
              <Ficha
                key={p}
                papel="checkbox"
                texto={t.puestos[p].nombre}
                on={b.puestos.includes(p)}
                disabled={busy}
                onPress={() => poner(conPuesto(b, p, !b.puestos.includes(p)))}
              />
            ))}
          </View>
          {/* What the chosen ones do, so the words arrive when they mean something. */}
          <View accessibilityLiveRegion="polite" style={{ gap: 2 }}>
            {b.puestos.length === 0 ? (
              <Text style={nota}>{t.puestosDetalle}</Text>
            ) : (
              b.puestos.map((p) => (
                <Text key={p} style={nota}>
                  {t.puestoHace(t.puestos[p].nombre, t.puestos[p].detalle)}
                </Text>
              ))
            )}
          </View>
        </View>
      )}

      {conNombre && rol === 'owner' && (
        <Grupo>
          <FilaInterruptor
            icono="account-tie-outline"
            titulo={t.encargada}
            detalle={t.encargadaDetalle}
            encendido={b.encargada}
            disabled={busy}
            onCambiar={(encargada) => poner({ encargada })}
          />
        </Grupo>
      )}

      {miembro !== null && seQuita(miembro, rol) && (
        <Pressable
          accessibilityRole="button"
          disabled={busy}
          onPress={() => setQuitando(true)}
          style={{ minHeight: SIZE.tapTarget, justifyContent: 'center', alignSelf: 'flex-start' }}
        >
          <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.error }}>{t.quitar}</Text>
        </Pressable>
      )}
    </>
  );

  const pie = (
    <>
      {problema !== null && (
        <Text accessibilityLiveRegion="polite" style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.error }}>
          {problema}
        </Text>
      )}
      <BotonLleno variante="principal" label={busy ? t.guardando : t.guardar} busy={busy} onPress={() => void enviar()} />
    </>
  );

  const hoja = miembro !== null && (
    <HojaConfirmar
      visible={quitando}
      titulo={t.quitarTitulo(miembro.nombre)}
      texto={miembro.conCuenta ? t.quitarConCuenta : t.quitarSinCuenta}
      confirmar={t.quitarla}
      confirmando={t.quitando}
      cancelar={t.dejarla}
      ocupado={busy}
      quedarse={miembro.conCuenta}
      onConfirmar={quitarla}
      onCerrar={() => setQuitando(false)}
    />
  );

  // ⚠️ One return: a tablet turned with this open keeps the sheets over it (`@/ui/Cuarto`).
  return (
    <View style={{ flex: 1 }}>
      {enCaja ? (
        <Formulario key="caja" bajoLaCaja={SIZE.tapTarget + SIZE.space * 2} contentContainerStyle={{ paddingBottom: SIZE.space * 3 }}>
          <View style={{ gap: SIZE.space, padding: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.banda }}>
            <Text accessibilityRole="header" style={{ ...letraEncabezado(SIZE), color: PALETTE.marca }}>
              {esNueva ? t.nueva : t.editar}
            </Text>
            {campos}
            {pie}
          </View>
        </Formulario>
      ) : (
        <PantallaConPie key="pantalla" bajoLaCaja={SIZE.tapTarget + SIZE.space * 2} banda={banda} pie={pie} gap={SIZE.space * 1.25}>
          {campos}
        </PantallaConPie>
      )}
      {hoja}
    </View>
  );
}

/** *¿Salir sin guardar?* */
export function SalirDePersona({ visible, onSalir, onSeguir }: { visible: boolean; onSalir: () => void; onSeguir: () => void }) {
  const t = ES.personas;
  return (
    <HojaConfirmar
      visible={visible}
      titulo={t.salirTitulo}
      texto={t.salirTexto}
      confirmar={t.salir}
      confirmando={t.salir}
      cancelar={t.seguir}
      ocupado={false}
      quedarse
      onConfirmar={async () => {
        onSalir();
        return null;
      }}
      onCerrar={onSeguir}
    />
  );
}
