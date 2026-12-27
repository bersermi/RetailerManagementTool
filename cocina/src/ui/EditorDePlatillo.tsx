import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Keyboard, Pressable, View, type TextInput } from 'react-native';

import { NINGUNA, newPicturePath, pathOf, porSubir } from '@/api/fotos';
import { useGuardarPlatillos } from '@/api/hooks';
import type { Kitchen } from '@/api/kitchen';
import type { Grupo as ListaGuardada, Platillo, Platillos } from '@/api/platillos';
import { conEnter } from '@/lib/conEnter';
import { elegirFoto, tomarFoto } from '@/lib/foto';
import { newId } from '@/lib/ids';
import type { Clase } from '@/lib/opciones';
import { useNota } from '@/lib/NotaProvider';
import {
  borradorDe,
  cambio,
  conLista,
  conOtroTamano,
  guardadoDe,
  nuevo,
  revisar,
  sinLista,
  sinTamano,
  tieneMas,
  trasOtroTelefono,
  type Borrador,
} from '@/lib/platillos';
import { useSenal } from '@/lib/useSenal';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { letraEncabezado } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { useLetraGrande } from '@/theme/useLetraGrande';
import { BotonLleno } from '@/ui/BotonLleno';
import { Campo } from '@/ui/Campo';
import { CampoFoto } from '@/ui/CampoFoto';
import { Formulario } from '@/ui/Formulario';
import { Ficha } from '@/ui/Ficha';
import { FilaInterruptor } from '@/ui/FilaInterruptor';
import { FilaPreciosDeLugar } from '@/ui/FilaPreciosDeLugar';
import { FilaQueLleva } from '@/ui/FilaQueLleva';
import { Grupo } from '@/ui/Grupo';
import { HojaConfirmar } from '@/ui/HojaConfirmar';
import { HojaDeOpciones, type QuePaso } from '@/ui/HojaDeOpciones';
import { Icono } from '@/ui/Icono';
import { PantallaConPie } from '@/ui/PantallaConPie';
import { SusOpciones } from '@/ui/SusOpciones';
import { Text } from '@/ui/Texto';

// ============================================================================
// ONE DISH, WRITTEN OR CHANGED. Card 129 of the board, on `0113`. Two boxes, its name and its price;
// everything else under *Más*, which opens by itself on a dish that already has something there.
// Drawn twice: a screen of its own on a phone (`/platillo`), and the box at the right of *Menú* in a
// wide window (`enCaja`), where the column that holds it is what scrolls.
//
// ⚠️ WHAT SHE TYPED STAYS when a save does not go through: no signal, a refusal, or another phone
// having changed the same dish, which she is told, with how it stands, before *Guardar* again.
// ⚠️ WITH NO SIGNAL IT IS SAID AT THE TOP, before she types. NO CHECK CAN SEE THIS (ADR-035 §2.11).
// ============================================================================

export function EditorDePlatillo({
  kitchen,
  menu,
  platillo,
  enCaja = false,
  banda = null,
  recien = null,
  onCambio,
  onListo,
}: {
  kitchen: Kitchen;
  menu: Platillos;
  /** `null` writes a new one. */
  platillo: Platillo | null;
  enCaja?: boolean;
  /** A phone's header, which scrolls with the form when the letters are very large. */
  banda?: ReactNode;
  /** The one she just saved with *Guardar y agregar otro*: said here, because the toast would cover *Guardar*. */
  recien?: string | null;
  /** Whether leaving now would lose something. */
  onCambio: (sucio: boolean) => void;
  /** Saved or taken off; `otro` is the name just saved when she wants another new one. */
  onListo: (otro: string | null) => void;
}) {
  const grande = useLetraGrande();
  const senal = useSenal();
  const { avisar } = useNota();
  const { guardar, busy } = useGuardarPlatillos(kitchen.id);
  const [inicial, setInicial] = useState<Borrador>(() => (platillo === null ? nuevo(menu, newId()) : borradorDe(platillo)));
  const [b, setB] = useState<Borrador>(inicial);
  const [mas, setMas] = useState(() => tieneMas(inicial));
  const [problema, setProblema] = useState<string | null>(null);
  const [notaFoto, setNotaFoto] = useState<string | null>(null);
  const [abierta, setAbierta] = useState(false);
  const [lista, setLista] = useState<ListaGuardada | Clase | null>(null);
  const [quitando, setQuitando] = useState(false);
  const cajaDePrecio = useRef<TextInput>(null);

  const sucio = cambio(inicial, b);
  useEffect(() => {
    onCambio(sucio);
  }, [sucio, onCambio]);

  const esNuevo = platillo === null;
  const quieto = busy || abierta;
  const rotulo = { fontSize: SIZE.smallSize, fontWeight: '600', color: PALETTE.tintaApagada } as const;
  const nota = { fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada } as const;

  const poner = (parte: Partial<Borrador>) => {
    setProblema(null);
    setB((antes) => ({ ...antes, ...parte }));
  };
  const ponerTamano = (id: string, parte: { nombre?: string; precio?: string }) =>
    poner({ tamanos: b.tamanos.map((t) => (t.id === id ? { ...t, ...parte } : t)) });

  async function foto(tomar: boolean) {
    if (quieto) return;
    setAbierta(true);
    try {
      const salio = tomar ? await tomarFoto('platillo') : await elegirFoto('platillo');
      if (salio.kind === 'tomada') {
        poner({ foto: { kind: 'nueva', path: newPicturePath(kitchen.id, newId()), archivos: salio.archivos } });
        setNotaFoto(null);
      } else if (salio.kind !== 'cancelada') {
        setNotaFoto(salio.kind === 'denegada' ? ES.foto.denegada : ES.foto.fallo);
      }
    } finally {
      setAbierta(false);
    }
  }

  async function enviar(otro: boolean) {
    if (quieto) return;
    Keyboard.dismiss();
    const falta = revisar(b);
    if (falta !== null) return setProblema(falta);
    const deAntes = pathOf(inicial.foto);
    const cambios = guardadoDe(b, menu);
    const nombre = cambios.platillos?.[0]?.nombre ?? '';
    const respuesta = await guardar(cambios, porSubir([b.foto]), deAntes !== null && deAntes !== pathOf(b.foto) ? [deAntes] : []);
    if (respuesta.kind === 'fallo') return setProblema(respuesta.problema);
    if (respuesta.kind === 'otro') {
      const { borrador, aviso } = trasOtroTelefono(b, inicial, respuesta.menu);
      setB(borrador);
      return setProblema(aviso);
    }
    if (!otro) avisar(ES.platillos.guardaste(nombre));
    setInicial(b);
    onCambio(false);
    onListo(otro ? nombre : null);
  }

  async function quitar(): Promise<string | null> {
    const laFoto = pathOf(inicial.foto);
    const respuesta = await guardar({ quitar: { platillos: [b.id] } }, [], laFoto === null ? [] : [laFoto]);
    if (respuesta.kind === 'fallo') return respuesta.problema;
    setQuitando(false);
    avisar(ES.platillos.quitaste(inicial.nombre));
    onCambio(false);
    onListo(null);
    return null;
  }

  /** ⚠️ A list just written is ticked in the dish she was writing; one taken off leaves it. */
  function trasLista({ kind, id, menu: ahora }: QuePaso) {
    setLista(null);
    if (kind === 'guardada') return poner({ grupos: b.grupos.includes(id) ? b.grupos : [...b.grupos, id] });
    setB(sinLista(b, id, ahora));
    setInicial(sinLista(inicial, id, ahora));
  }

  const campos = (
    <>
      {recien !== null && (
        <View accessibilityLiveRegion="polite" style={{ flexDirection: 'row', alignItems: 'center', gap: SIZE.rowGap }}>
          <Icono name="check-circle" size={18} color={PALETTE.accion} />
          <Text style={{ flex: 1, fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.accion }}>{ES.platillos.guardaste(recien)}</Text>
        </View>
      )}
      {senal === false && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: SIZE.rowGap, padding: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
          <Icono name="wifi-off" size={18} color={PALETTE.tintaApagada} />
          <Text style={{ ...nota, flex: 1 }}>{ES.platillos.sinSenal}</Text>
        </View>
      )}

      <Campo
        label={ES.platillos.nombre}
        placeholder={ES.platillos.nombreEjemplo}
        value={b.nombre}
        autoCapitalize="sentences"
        autoComplete="off"
        autoFocus={esNuevo}
        returnKeyType={b.tamanos.length === 0 ? 'next' : 'done'}
        submitBehavior={b.tamanos.length === 0 ? 'submit' : 'blurAndSubmit'}
        onSubmitEditing={() => cajaDePrecio.current?.focus()}
        editable={!busy}
        onChangeText={(nombre) => poner({ nombre })}
      />
      {b.tamanos.length === 0 && (
        <Campo
          ref={cajaDePrecio}
          label={ES.platillos.precio}
          placeholder={ES.platillos.precioEjemplo}
          value={b.precio}
          keyboardType="decimal-pad"
          inputMode="decimal"
          autoComplete="off"
          editable={!busy}
          // On a phone the key only closes the keyboard: she may still want *Más*. *Guardar* saves; on a computer, Enter too.
          onSubmitEditing={conEnter(() => void enviar(false))}
          onChangeText={(precio) => poner({ precio })}
        />
      )}

      {platillo !== null && <FilaPreciosDeLugar kitchenId={kitchen.id} platillo={platillo} menu={menu} />}
      {platillo !== null && <FilaQueLleva kitchenId={kitchen.id} platillo={platillo} menu={menu} />}

      {!mas ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${ES.platillos.mas}. ${ES.platillos.masDetalle}`}
          accessibilityState={{ expanded: false }}
          onPress={() => setMas(true)}
          style={{ minHeight: SIZE.tapTarget, flexDirection: 'row', alignItems: 'center', gap: SIZE.rowGap }}
        >
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontSize: SIZE.bodySize, fontWeight: '700', color: PALETTE.accion }}>{ES.platillos.mas}</Text>
            <Text style={nota}>{ES.platillos.masDetalle}</Text>
          </View>
          <Icono name="chevron-down" size={20} color={PALETTE.accion} />
        </Pressable>
      ) : (
        <>
          <CampoFoto
            label={ES.platillos.foto}
            forma="platillo"
            foto={b.foto}
            defecto={
              <View style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' }}>
                <Icono name="book-open-variant" size={24} color={PALETTE.marca} />
              </View>
            }
            nota={notaFoto}
            busy={quieto}
            onTomar={() => void foto(true)}
            onElegir={() => void foto(false)}
            onQuitar={() => poner({ foto: NINGUNA })}
          />

          <Campo
            label={ES.platillos.descripcion}
            placeholder={ES.platillos.descripcionEjemplo}
            value={b.descripcion}
            autoCapitalize="sentences"
            multiline
            editable={!busy}
            onChangeText={(descripcion) => poner({ descripcion })}
          />

          <Partes menu={menu} b={b} busy={busy} poner={poner} />

          <View style={{ gap: SIZE.rowGap }}>
            <Text style={rotulo}>{ES.platillos.tamanos}</Text>
            {b.tamanos.length === 0 && <Text style={nota}>{ES.platillos.tamanosDetalle}</Text>}
            {b.tamanos.map((t, i) => {
              const nombre = (
                <Campo
                  grows={!grande}
                  label={ES.platillos.tamano(i + 1)}
                  placeholder={ES.platillos.tamanoEjemplo}
                  value={t.nombre}
                  autoCapitalize="sentences"
                  autoComplete="off"
                  // The two that come written are replaced by typing over them.
                  selectTextOnFocus={t.nombre === ES.platillos.tamanoSugerido[i]}
                  editable={!busy}
                  onChangeText={(escrito) => ponerTamano(t.id, { nombre: escrito })}
                />
              );
              return (
                <View key={t.id} style={{ gap: SIZE.rowGap }}>
                  {grande && nombre}
                  <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: SIZE.rowGap }}>
                    {!grande && nombre}
                    <View style={grande ? { flex: 1 } : { width: 96 }}>
                      <Campo
                        label={ES.platillos.precio}
                        accessibilityLabel={ES.platillos.precioTamano(i + 1)}
                        placeholder={ES.platillos.precioEjemplo}
                        value={t.precio}
                        keyboardType="decimal-pad"
                        inputMode="decimal"
                        autoComplete="off"
                        editable={!busy}
                        onChangeText={(precio) => ponerTamano(t.id, { precio })}
                      />
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={ES.platillos.quitarTamano(i + 1)}
                      disabled={busy}
                      onPress={() => poner(sinTamano(b, t.id))}
                      style={{ minWidth: SIZE.tapTarget, minHeight: SIZE.tapTarget, alignItems: 'center', justifyContent: 'center' }}
                    >
                      <Icono name="close" size={20} color={PALETTE.tintaApagada} />
                    </Pressable>
                  </View>
                </View>
              );
            })}
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={() => poner(conOtroTamano(b, [newId(), newId()]))}
              style={{ minHeight: SIZE.tapTarget, justifyContent: 'center', alignSelf: 'flex-start' }}
            >
              <Text style={{ fontSize: SIZE.bodySize, fontWeight: '700', color: PALETTE.accion }}>
                {b.tamanos.length === 0 ? ES.platillos.ponerTamanos : ES.platillos.otroTamano}
              </Text>
            </Pressable>
          </View>

          <SusOpciones menu={menu} puestas={b.grupos} busy={busy} onPoner={(id, puesta) => poner(conLista(b, id, puesta))} onAbrir={setLista} />

          {!esNuevo && (
            <>
              <Grupo>
                <FilaInterruptor
                  icono="storefront-outline"
                  titulo={ES.platillos.seVende}
                  detalle={ES.platillos.seVendeDetalle}
                  encendido={b.activo}
                  disabled={busy}
                  onCambiar={(activo) => poner({ activo })}
                />
              </Grupo>
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                onPress={() => setQuitando(true)}
                style={{ minHeight: SIZE.tapTarget, justifyContent: 'center', alignSelf: 'flex-start' }}
              >
                <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.error }}>{ES.platillos.quitar}</Text>
              </Pressable>
            </>
          )}
        </>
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
      <BotonLleno variante="principal" label={busy ? ES.platillos.guardando : ES.platillos.guardar} busy={quieto} onPress={() => void enviar(false)} />
      {esNuevo && <BotonLleno variante="discreto" label={ES.platillos.guardarYOtro} busy={quieto} onPress={() => void enviar(true)} />}
    </>
  );

  const hoja = (
    <>
    {lista !== null && <HojaDeOpciones kitchenId={kitchen.id} menu={menu} abre={lista} onCerrar={() => setLista(null)} onListo={trasLista} />}
    <HojaConfirmar
      visible={quitando}
      titulo={ES.platillos.quitarTitulo(inicial.nombre)}
      texto={ES.platillos.quitarTexto}
      confirmar={ES.platillos.quitarlo}
      confirmando={ES.platillos.quitando}
      cancelar={ES.platillos.dejarlo}
      ocupado={busy}
      onConfirmar={quitar}
      onCerrar={() => setQuitando(false)}
    />
    </>
  );

  // ⚠️ One return: a tablet turned with this open keeps the sheets over it (`@/ui/Cuarto`).
  return (
    <View style={{ flex: 1 }}>
      {enCaja ? (
        <Formulario key="caja" bajoLaCaja={SIZE.tapTarget + SIZE.space * 2} contentContainerStyle={{ paddingBottom: SIZE.space * 3 }}>
          <View style={{ gap: SIZE.space, padding: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.banda }}>
            <Text accessibilityRole="header" style={{ ...letraEncabezado(SIZE), color: PALETTE.marca }}>
              {esNuevo ? ES.platillos.nuevo : ES.platillos.editar}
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

/** Which part of her menu it goes in: those she has, one tap each, and *Otra* to name one. With none yet, the box alone. */
function Partes({ menu, b, busy, poner }: { menu: Platillos; b: Borrador; busy: boolean; poner: (parte: Partial<Borrador>) => void }) {
  const caja = (label: string) => (
    <Campo
      label={label}
      placeholder={ES.platillos.parteEjemplo}
      value={b.parteNueva?.nombre ?? ''}
      autoCapitalize="sentences"
      autoComplete="off"
      editable={!busy}
      onChangeText={(nombre) => poner({ parteNueva: { id: b.parteNueva?.id ?? newId(), nombre } })}
    />
  );
  if (menu.categorias.length === 0) return caja(ES.platillos.parte);
  const nombrando = b.parteNueva !== null;
  return (
    <View style={{ gap: SIZE.rowGap }}>
      <Text style={{ fontSize: SIZE.smallSize, fontWeight: '600', color: PALETTE.tintaApagada }}>{ES.platillos.parte}</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={ES.platillos.parte} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap }}>
        {menu.categorias.map((c) => (
          <Ficha key={c.id} texto={c.nombre} on={!nombrando && b.parte === c.id} disabled={busy} onPress={() => poner({ parte: c.id, parteNueva: null })} />
        ))}
        <Ficha texto={ES.platillos.ninguna} on={!nombrando && b.parte === null} disabled={busy} onPress={() => poner({ parte: null, parteNueva: null })} />
        <Ficha texto={ES.platillos.otraParte} on={nombrando} disabled={busy} onPress={() => !nombrando && poner({ parteNueva: { id: newId(), nombre: '' } })} />
      </View>
      {nombrando && caja(ES.platillos.parteNueva)}
    </View>
  );
}
