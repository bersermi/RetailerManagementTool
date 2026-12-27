import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { useDondeEsta, useGuardarSucursal, useKitchen, useSucursales } from '@/api/hooks';
import type { Sucursal } from '@/api/sucursales';
import { conEnter } from '@/lib/conEnter';
import { newId } from '@/lib/ids';
import { useNota } from '@/lib/NotaProvider';
import { ES } from '@/strings';
import { PALETTE, SIZE } from '@/theme/palette';
import { useAncha } from '@/theme/useAncha';
import { Banda } from '@/ui/Banda';
import { BotonLleno } from '@/ui/BotonLleno';
import { Campo } from '@/ui/Campo';
import { DosLados } from '@/ui/DosLados';
import { Fila } from '@/ui/Fila';
import { Grupo } from '@/ui/Grupo';
import { HojaConfirmar } from '@/ui/HojaConfirmar';
import { PantallaConPie } from '@/ui/PantallaConPie';
import { EnCaja, useAtras, type Marco } from '@/ui/Paso';
import { Text } from '@/ui/Texto';

// ============================================================================
// *SUCURSALES*, `/sucursales`: her places, which one this phone is at, and, for the owner, opening, naming and closing them.
// Card 226 of the board, on `0144`; ⚠️ off for everyone while Wera's switch `sucursales` is off.
// ⚠️ CLOSING ONE LOSES NOTHING, and is refused while something is open there: the database says what.
// NO CHECK CAN SEE THIS SCREEN (ADR-035 §2.11); which one it is at is `@/lib/sucursal`'s.
// ============================================================================

type Paso = { readonly k: 'lista' } | { readonly k: 'nueva' } | { readonly k: 'una'; readonly id: string };
const LISTA: Paso = { k: 'lista' };

export default function Sucursales() {
  const t = ES.sucursales;
  const ancha = useAncha();
  const kitchen = useKitchen();
  const kitchenId = kitchen?.id ?? null;
  const lectura = useSucursales(kitchenId);
  const { donde, elegir } = useDondeEsta(kitchenId);
  const [paso, setPaso] = useState<Paso>(LISTA);
  const alaLista = useCallback(() => setPaso(LISTA), []);
  useAtras(paso.k === 'lista' ? null : alaLista);

  const leidas = lectura.data;
  const aqui = donde.k === 'aqui' ? donde.sucursal.id : null;
  const texto = { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta } as const;
  const salir = () => (router.canGoBack() ? router.back() : router.replace('/mi-cocina'));
  const banda = <Banda titulo={t.titulo} antetitulo={kitchen?.displayName ?? null} volver={{ label: t.volver, onPress: salir }} />;

  if (kitchenId === null || leidas === undefined || (!leidas.seOfrece && leidas.lugares.length < 2)) {
    return (
      <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
        {banda}
        <View style={{ padding: SIZE.space * 2, gap: SIZE.space }}>
          {leidas !== undefined ? (
            <Text style={texto}>{t.apagado}</Text>
          ) : lectura.isError ? (
            <>
              <Text style={texto}>{t.sinLeer}</Text>
              <BotonLleno label={ES.cocina.otraVez} busy={lectura.isFetching} onPress={() => void lectura.refetch()} />
            </>
          ) : (
            <ActivityIndicator color={PALETTE.accion} />
          )}
        </View>
      </View>
    );
  }

  const cambia = leidas.cambia && leidas.seOfrece;
  const varias = 1 < leidas.lugares.length;
  const lista = (
    <>
      <Text style={texto}>{t.ayuda}</Text>
      <Grupo>
        {leidas.lugares.map((s) => {
          const detalle = [...(s.id === aqui ? [t.aqui] : []), ...(s.cerradaEn === null ? [] : [t.cerrada]), s.direccion ?? t.sinDireccion].join(' · ');
          const seAbre = cambia || (varias && s.cerradaEn === null && s.id !== aqui);
          // Whoever does not change them taps one to be at it.
          return <Fila key={s.id} icono="storefront-outline" titulo={s.nombre} detalle={detalle} onPress={seAbre ? () => (cambia ? setPaso({ k: 'una', id: s.id }) : elegir(s.id)) : undefined} />;
        })}
      </Grupo>
    </>
  );
  const abrir = cambia ? <BotonLleno variante="principal" icon="plus" label={t.abrir} onPress={() => setPaso({ k: 'nueva' })} /> : null;

  const enPantalla: Marco = ({ titulo, cuerpo, pie, atras }) => (
    <PantallaConPie banda={<Banda titulo={titulo} antetitulo={t.titulo} volver={{ label: t.volver, onPress: atras ?? alaLista }} />} pie={pie} gap={SIZE.space * 1.5}>
      {cuerpo}
    </PantallaConPie>
  );
  const una = paso.k === 'una' ? leidas.lugares.find((s) => s.id === paso.id) : undefined;
  const abierta =
    paso.k === 'nueva' ? (
      <Nueva kitchenId={kitchenId} onAtras={alaLista} marco={ancha ? EnCaja : enPantalla} />
    ) : una !== undefined ? (
      <Una key={una.id} kitchenId={kitchenId} sucursal={una} aqui={una.id === aqui} varias={varias} onElegir={() => elegir(una.id)} onAtras={alaLista} marco={ancha ? EnCaja : enPantalla} />
    ) : null;

  if (ancha) {
    return (
      <View style={{ flex: 1, backgroundColor: PALETTE.fondo, gap: SIZE.space * 1.5 }}>
        {banda}
        <DosLados izquierda={lista} derecha={abierta ?? abrir} />
      </View>
    );
  }
  return (
    abierta ?? (
      <PantallaConPie banda={banda} pie={abrir} gap={SIZE.space * 1.5}>
        {lista}
      </PantallaConPie>
    )
  );
}

function Problema({ children }: { children: string }) {
  return (
    <Text accessibilityLiveRegion="polite" style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.error }}>
      {children}
    </Text>
  );
}

function Nueva({ kitchenId, onAtras, marco }: { kitchenId: string; onAtras: () => void; marco: Marco }) {
  const t = ES.sucursales;
  const { guardar, busy } = useGuardarSucursal(kitchenId);
  const { avisar } = useNota();
  // ⚠️ Made once: a tap repeated after a lost reply opens the same one.
  const [id] = useState(newId);
  const [nombre, setNombre] = useState('');
  const [problema, setProblema] = useState<string | null>(null);

  async function abrir() {
    if (busy) return;
    if (nombre.trim() === '') return setProblema(t.faltaNombre);
    const r = await guardar(id, { nombre });
    if (typeof r === 'string') return setProblema(r);
    onAtras();
    avisar(t.quedoAbierta(r.nombre));
  }

  return marco({
    titulo: t.abrir,
    cuerpo: (
      <Campo
        label={t.nombre}
        placeholder={t.nombreEjemplo}
        autoFocus
        value={nombre}
        maxLength={60}
        autoCapitalize="sentences"
        editable={!busy}
        onSubmitEditing={conEnter(() => void abrir())}
        onChangeText={(n) => {
          setNombre(n);
          setProblema(null);
        }}
      />
    ),
    pie: (
      <>
        {problema !== null && <Problema>{problema}</Problema>}
        <BotonLleno variante="principal" label={t.abrirla} busy={busy} onPress={() => void abrir()} />
      </>
    ),
    atras: onAtras,
  });
}

function Una({ kitchenId, sucursal: s, aqui, varias, onElegir, onAtras, marco }: { kitchenId: string; sucursal: Sucursal; aqui: boolean; varias: boolean; onElegir: () => void; onAtras: () => void; marco: Marco }) {
  const t = ES.sucursales;
  const { guardar, busy } = useGuardarSucursal(kitchenId);
  const { avisar } = useNota();
  const [nombre, setNombre] = useState(s.nombre);
  const [problema, setProblema] = useState<string | null>(null);
  const [cerrando, setCerrando] = useState(false);
  const texto = { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta } as const;
  const abierta = s.cerradaEn === null;
  const cambio = nombre.trim() !== s.nombre;

  async function guardarNombre() {
    if (busy || !cambio) return;
    if (nombre.trim() === '') return setProblema(t.faltaNombre);
    const r = await guardar(s.id, { nombre });
    if (typeof r === 'string') return setProblema(r);
    avisar(t.guardada);
  }

  async function reabrir() {
    const r = await guardar(s.id, { cerrada: false });
    if (typeof r === 'string') return setProblema(r);
    avisar(t.quedoAbierta(r.nombre));
  }

  return marco({
    titulo: s.nombre,
    cuerpo: (
      <View style={{ gap: SIZE.space * 1.5 }}>
        {varias && aqui && <Text style={texto}>{t.esteTelefono}</Text>}
        <Campo
          label={t.nombre}
          value={nombre}
          maxLength={60}
          autoCapitalize="sentences"
          editable={!busy}
          onSubmitEditing={conEnter(() => void guardarNombre())}
          onChangeText={(n) => {
            setNombre(n);
            setProblema(null);
          }}
        />
        {cambio && <BotonLleno label={t.guardar} busy={busy} onPress={() => void guardarNombre()} />}
        {s.direccion !== null ? <Text style={texto}>{s.direccion}</Text> : aqui || !varias ? <BotonLleno label={t.ponerDireccion} onPress={() => router.push('/direccion')} /> : abierta && <Text style={texto}>{t.direccionLuego}</Text>}
        {varias && abierta && <BotonLleno variante="discreto" label={t.cerrar} onPress={() => setCerrando(true)} />}
        <HojaConfirmar
          visible={cerrando}
          titulo={t.cerrarTitulo(s.nombre)}
          texto={t.cerrarTexto}
          confirmar={t.cerrarSi}
          confirmando={t.cerrando}
          cancelar={t.cerrarNo}
          ocupado={busy}
          onConfirmar={async () => {
            const r = await guardar(s.id, { cerrada: true });
            if (typeof r === 'string') return r;
            setCerrando(false);
            onAtras();
            avisar(t.quedoCerrada(r.nombre));
            return null;
          }}
          onCerrar={() => setCerrando(false)}
        />
      </View>
    ),
    pie:
      problema === null && (aqui || !varias) && abierta ? null : (
        <>
          {problema !== null && <Problema>{problema}</Problema>}
          {!abierta ? (
            <BotonLleno variante="principal" label={t.abrirDeNuevo} busy={busy} onPress={() => void reabrir()} />
          ) : (
            varias &&
            !aqui && (
              <BotonLleno
                variante="principal"
                label={t.estoyAqui}
                onPress={() => {
                  onElegir();
                  onAtras();
                  avisar(t.estasEn(s.nombre));
                }}
              />
            )
          )}
        </>
      ),
    atras: onAtras,
  });
}
