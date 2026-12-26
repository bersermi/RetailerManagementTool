import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { detalleDePersona, equipoDe, nombreDePersona, type Persona, type Rol } from '@/api/equipo';
import { useEquipo, usePersonas, useQuitar, useServicios } from '@/api/hooks';
import { hayEquipo } from '@/api/personas';
import { sinComputadoras, type ComputadoraRow } from '@/api/computadoras';
import { useComputadoras, useEquipo, usePuertaDeComputadora, useQuitar, useServicios } from '@/api/hooks';
import { useAuth } from '@/auth/AuthProvider';
import { podraTexto, quitarTexto } from '@/lib/ayudante';
import { detalleDeComputadora } from '@/lib/computadoras';
import { useNota } from '@/lib/NotaProvider';
import { ES } from '@/strings';
import { letraEncabezado } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { Fila } from '@/ui/Fila';
import { Grupo } from '@/ui/Grupo';
import { HojaConfirmar } from '@/ui/HojaConfirmar';
import { HojaInvitar } from '@/ui/HojaInvitar';
import { Text } from '@/ui/Texto';

// ============================================================================
// *QUIÉN TRABAJA AQUÍ* — THE OWNER'S LIST, IN HER *MI COCINA*. Plan task `10.9b-ii`, the owner's
// rulings of 2026-11-16 and 17 (G18, G19: the owner removes a helper from this list; the
// family-shell page's `teamRows` and `quitarSheet`, round 7). Each person by name and role — her own
// row *Dueña · tú* — and a helper's opening *¿Quitar a Lupita de tu cocina?*: *Su teléfono deja de
// ver tu cocina* (`@/lib/ayudante`' `quitarTexto`: and, with the card, her code to stamp). *Quitar a
// Lupita* waits for the database; then *Quitaste a Lupita de tu cocina* with *Deshacer*, 8 seconds.
//
// ⚠️ ALWAYS DRAWN SINCE `10.9b-iii`, which brings *Invitar a alguien* (`@/ui/HojaInvitar`) under the
// list: a code for one person, 24 hours. From `10.9b-ii` until then it was drawn only while someone
// else worked here — a section of one row with nothing to do (his ruling G31).
// ⚠️ THE COUNTER'S COMPUTERS (`0115`) ARE NOT PEOPLE: a row each, closed from here for good (no
// *Deshacer*: it asks for another number), and *Abrir una computadora* under them.
// ⚠️ READ ON THE OWNER'S PHONE ALONE (`useEquipo`'s `rol`): this component is the owner's
// *Mi cocina*'s, and the read is not even made for anyone else. The rules are `@/api/equipo`'s,
// pinned by `test/equipo.test.ts`. NO CHECK CAN SEE THIS SCREEN (ADR-035 §2.11): the phone is its
// instrument.
// ============================================================================

export function QuienTrabajaAqui({ kitchenId, cocina, rol }: { kitchenId: string; cocina: string; rol: Rol | null | undefined }) {
  const { session } = useAuth();
  const equipo = useEquipo(kitchenId, rol);
  const servicios = useServicios(kitchenId);
  const { quitar, deshacer, busy } = useQuitar(kitchenId);
  const { avisar } = useNota();
  const suEquipo = usePersonas(kitchenId).data;
  const [abierta, setAbierta] = useState<Persona | null>(null);
  const computadoras = useComputadoras(kitchenId, rol);
  const puerta = usePuertaDeComputadora();
  const [porCerrar, setPorCerrar] = useState<ComputadoraRow | null>(null);
  const [invitando, setInvitando] = useState(false);

  const personas = equipoDe(sinComputadoras(equipo.data, computadoras), session?.user.id ?? null);

  const seccion = { ...letraEncabezado(SIZE), color: PALETTE.tinta } as const;

  async function confirmar(persona: Persona): Promise<string | null> {
    const problema = await quitar(persona.userId);
    if (problema !== null) return problema;
    const nombre = nombreDePersona(persona);
    setAbierta(null);
    avisar(ES.equipo.quitada(nombre), () => deshacer(persona.userId), { hecho: ES.equipo.sigue(nombre), fallo: ES.equipo.noSigue });
    return null;
  }

  // ⚠️ Card 150: with the team on and somebody else in it, the list is *Equipo*'s; alone, all is as it was.
  if (suEquipo !== undefined && hayEquipo(suEquipo)) {
    return (
      <View style={{ gap: SIZE.rowGap }}>
        <Text style={seccion}>{ES.equipo.seccion}</Text>
        <Grupo>
          <FilaDeEquipo cuantas={suEquipo.personas.length} />
        </Grupo>
      </View>
    );
  }

  return (
    <View style={{ gap: SIZE.rowGap }}>
      <Text style={seccion}>{ES.equipo.seccion}</Text>
      <Grupo>
        {personas.map((persona) => (
          <Fila
            key={persona.userId}
            icono="account-outline"
            titulo={nombreDePersona(persona)}
            detalle={detalleDePersona(persona)}
            onPress={persona.quitable ? () => setAbierta(persona) : undefined}
          />
        ))}
        <Fila icono="account-plus-outline" titulo={ES.equipo.invitar} detalle={ES.equipo.invitarDetalle} onPress={() => setInvitando(true)} />
        {computadoras.map((una) => (
          <Fila
            key={una.id}
            icono="cash-register"
            titulo={ES.mostrador.nombre}
            detalle={detalleDeComputadora(una, new Date())}
            onPress={() => setPorCerrar(una)}
          />
        ))}
        <Fila icono="cash-register" titulo={ES.computadoras.abrir} detalle={ES.computadoras.abrirDetalle} onPress={() => router.push('/computadora')} />
      </Grupo>
      <HojaInvitar
        visible={invitando}
        kitchenId={kitchenId}
        cocina={cocina}
        podra={podraTexto(servicios.data)}
        onSinTelefono={
          suEquipo?.seOfrece === true
            ? () => {
                setInvitando(false);
                router.push('/persona');
              }
            : undefined
        }
        onCerrar={() => setInvitando(false)}
      />
      <HojaConfirmar
        visible={abierta !== null}
        titulo={abierta === null ? '' : ES.equipo.quitarTitulo(nombreDePersona(abierta))}
        texto={quitarTexto(servicios.data)}
        confirmar={abierta === null ? '' : ES.equipo.quitar(nombreDePersona(abierta))}
        confirmando={ES.equipo.quitando}
        cancelar={ES.equipo.cancelar}
        ocupado={busy}
        onConfirmar={() => (abierta === null ? Promise.resolve(null) : confirmar(abierta))}
        onCerrar={() => setAbierta(null)}
      />
      <HojaConfirmar
        visible={porCerrar !== null}
        titulo={ES.computadoras.cerrarTitulo}
        texto={ES.computadoras.cerrarTexto}
        confirmar={ES.computadoras.cerrar}
        confirmando={ES.computadoras.cerrando}
        cancelar={ES.computadoras.dejar}
        ocupado={puerta.busy}
        onConfirmar={async () => {
          if (porCerrar === null) return null;
          const fallo = await puerta.cerrar(porCerrar.id);
          if (fallo === null) {
            setPorCerrar(null);
            avisar(ES.computadoras.cerrada);
          }
          return fallo;
        }}
        onCerrar={() => setPorCerrar(null)}
      />
    </View>
  );
}

/** The one row that opens *Equipo*, here and in her manager's *Mi cocina*. */
export function FilaDeEquipo({ cuantas }: { cuantas: number }) {
  return (
    <Fila icono="account-group-outline" titulo={ES.personas.titulo} detalle={ES.personas.filaDetalle(ES.personas.cuantos(cuantas))} onPress={() => router.push('/equipo')} />
  );
}
