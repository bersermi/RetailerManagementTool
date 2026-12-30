import { useState } from 'react';
import { Platform, Pressable, TextInput, View } from 'react-native';

import { LO_MAS } from '@/api/caja';
import { parsePesos } from '@/api/listing';
import { totalDeRenglon, type RenglonNuevo } from '@/api/pedidos';
import type { Grupo, Platillo, Platillos } from '@/api/platillos';
import { formatMXN } from '@/format/mxn';
import { hoyDe } from '@/lib/agotados';
import { conEnter } from '@/lib/conEnter';
import { newId } from '@/lib/ids';
import { CABEN, conOpcion, cuantosDice, eleccionDe, eleccionNueva, faltaElegir, gruposDe, renglonDe, renglonSuelto, type Eleccion } from '@/lib/vender';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { PALETTE, SIZE } from '@/theme/palette';
import { BotonLleno } from '@/ui/BotonLleno';
import { Campo } from '@/ui/Campo';
import { Ficha } from '@/ui/Ficha';
import { Icono } from '@/ui/Icono';
import type { Marco } from '@/ui/Paso';
import { Text } from '@/ui/Texto';

// ============================================================================
// ONE DISH AS IT IS ASKED FOR: its size, its options, how many and a note; and something that is not in her menu, by its
// name and its price. Card 140 of the board. The rules are `@/lib/vender`'s.
// ⚠️ An option there is none of today stays in sight and cannot be taken.
// NO CHECK CAN SEE THIS (ADR-035 §2.11).
// ============================================================================

const quieto = { fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada } as const;

/**
 * − how many +, and the number itself is a box: two hundred bolillos are typed, not tapped two hundred times.
 * ⚠️ Each number she types counts at once, so *Cobrar* with the keyboard still up charges what she sees; an empty box changes nothing,
 * and goes back to the number there was when she leaves it.
 */
export function Cuantos({ cantidad, nombre, hasta = CABEN, onMenos, onMas, onEscribir }: { cantidad: number; nombre: string; hasta?: number; onMenos: () => void; onMas: () => void; onEscribir: (n: number) => void }) {
  const [escrito, setEscrito] = useState<string | null>(null);
  const [enFoco, setEnFoco] = useState(false);
  const boton = (icono: 'minus' | 'plus', que: string, onPress: () => void) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${que}: ${nombre}`}
      onPress={onPress}
      style={({ pressed }) => ({
        width: SIZE.tapTarget,
        height: SIZE.tapTarget,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: ESQUINA.boton,
        borderWidth: 1,
        borderColor: PALETTE.linea,
        backgroundColor: pressed ? PALETTE.accionSuave : PALETTE.superficie,
      })}
    >
      <Icono name={icono} size={20} color={PALETTE.accion} />
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: SIZE.rowGap }}>
      {boton('minus', ES.vender.uno, onMenos)}
      <TextInput
        accessibilityLabel={`${ES.vender.cuantos}: ${nombre}`}
        value={escrito ?? String(cantidad)}
        keyboardType="number-pad"
        inputMode="numeric"
        maxLength={3}
        selectTextOnFocus
        returnKeyType="done"
        inputAccessoryViewButtonLabel={ES.publicar.listo}
        onFocus={() => setEnFoco(true)}
        onBlur={() => {
          setEnFoco(false);
          setEscrito(null);
        }}
        onChangeText={(nuevo) => {
          const solo = nuevo.replace(/\D/g, '');
          setEscrito(solo);
          const n = cuantosDice(solo);
          if (n !== null) onEscribir(Math.min(hasta, n));
        }}
        style={{
          minWidth: SIZE.tapTarget + SIZE.rowGap,
          minHeight: SIZE.tapTarget,
          paddingVertical: 0,
          paddingHorizontal: SIZE.rowGap / 2,
          textAlign: 'center',
          fontSize: SIZE.bodySize + 2,
          fontWeight: '700',
          fontVariant: ['tabular-nums'],
          color: PALETTE.tinta,
          borderRadius: ESQUINA.campo,
          borderWidth: 1,
          borderColor: enFoco ? PALETTE.accion : PALETTE.linea,
          backgroundColor: PALETTE.superficie,
          // A browser gives a box the width of twenty letters.
          ...(Platform.OS === 'web' ? { width: SIZE.tapTarget + SIZE.space } : null),
        }}
      />
      {boton('plus', ES.vender.otro, onMas)}
    </View>
  );
}

export function ElegirPlatillo({
  menu,
  platillo: p,
  renglon,
  ahora,
  onListo,
  onAtras,
  marco,
}: {
  menu: Platillos;
  platillo: Platillo;
  /** The line she is changing, or `null`: one more. */
  renglon: RenglonNuevo | null;
  ahora: Date;
  onListo: (r: RenglonNuevo) => void;
  onAtras: () => void;
  marco: Marco;
}) {
  const hoy = hoyDe(menu, ahora);
  const [e, setE] = useState<Eleccion>(() => (renglon === null ? eleccionNueva(p, hoy) : eleccionDe(menu, p, renglon)));
  const [problema, setProblema] = useState<string | null>(null);
  const [id] = useState(() => renglon?.id ?? newId());
  const grupos = gruposDe(menu, p);
  const r = renglonDe(menu, p, e, id);
  const poner = (nueva: Eleccion) => {
    setProblema(null);
    setE(nueva);
  };

  function listo() {
    const falta = faltaElegir(grupos, e);
    if (falta !== null) return setProblema(ES.vender.faltaElegir(falta.nombre));
    onListo(r);
  }

  const regla = (g: Grupo) => (g.minimo > 0 ? ES.vender.elige(g.minimo) : g.maximo === null ? ES.vender.opcional : ES.vender.hasta(g.maximo));
  const cuerpo = (
    <View style={{ gap: SIZE.space * 1.5 }}>
      {p.descripcion !== null && <Text style={quieto}>{p.descripcion}</Text>}
      {p.tamanos.length > 0 && (
        <Lista titulo={ES.vender.tamano} nota={null}>
          {p.tamanos.map((t) => (
            <Una key={t.id} texto={t.nombre} monto={formatMXN(t.precio)} on={e.tamano === t.id} unica noHay={t.noHay === hoy} onPress={() => poner({ ...e, tamano: t.id })} />
          ))}
        </Lista>
      )}
      {grupos.map((g) => (
        <Lista key={g.id} titulo={g.nombre} nota={regla(g)}>
          {g.opciones.map((o) => (
            <Una
              key={o.id}
              texto={o.nombre}
              monto={o.extra === 0 ? null : `+ ${formatMXN(o.extra)}`}
              on={e.opciones[g.id]?.includes(o.id) === true}
              unica={g.maximo === 1}
              noHay={o.noHay === hoy}
              onPress={() => poner(conOpcion(e, g, o.id))}
            />
          ))}
        </Lista>
      ))}
      <View style={{ gap: SIZE.rowGap }}>
        <Text style={{ ...quieto, fontWeight: '600' }}>{ES.vender.cuantos}</Text>
        <Cuantos cantidad={e.cantidad} nombre={p.nombre} onMenos={() => poner({ ...e, cantidad: Math.max(1, e.cantidad - 1) })} onMas={() => poner({ ...e, cantidad: Math.min(CABEN, e.cantidad + 1) })} onEscribir={(cantidad) => poner({ ...e, cantidad })} />
      </View>
      <Campo label={ES.vender.nota} placeholder={ES.vender.notaEjemplo} value={e.nota} maxLength={200} onChangeText={(nota) => poner({ ...e, nota })} />
    </View>
  );
  const pie = (
    <>
      {problema !== null && <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.error }}>{problema}</Text>}
      <BotonLleno variante="principal" label={(renglon === null ? ES.vender.agregar : ES.vender.guardar)(formatMXN(totalDeRenglon(r)))} onPress={listo} />
    </>
  );
  return marco({ titulo: p.nombre, cuerpo, pie, atras: onAtras });
}

function Lista({ titulo, nota, children }: { titulo: string; nota: string | null; children: React.ReactNode }) {
  return (
    <View style={{ gap: SIZE.rowGap }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: SIZE.rowGap }}>
        <Text accessibilityRole="header" style={{ fontSize: SIZE.bodySize, fontWeight: '700', color: PALETTE.tinta }}>
          {titulo}
        </Text>
        {nota !== null && <Text style={quieto}>{nota}</Text>}
      </View>
      <View style={{ borderRadius: ESQUINA.hoja, overflow: 'hidden', gap: 1, backgroundColor: PALETTE.linea }}>{children}</View>
    </View>
  );
}

/** One size or one option: a whole row to touch. */
function Una({ texto, monto, on, unica, noHay, onPress }: { texto: string; monto: string | null; on: boolean; unica: boolean; noHay: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole={unica ? 'radio' : 'checkbox'}
      accessibilityLabel={[texto, monto, noHay ? ES.vender.noHay.hoy : null].filter((x) => x !== null).join('. ')}
      accessibilityState={{ checked: on, disabled: noHay }}
      aria-checked={on}
      // ⚠️ One already taken can be left even once there is no more.
      disabled={noHay && !on}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: SIZE.tapTarget + 4,
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        // ⚠️ A phone draws the line of a row that wraps at its top; a browser, in its middle.
        alignContent: 'center',
        columnGap: SIZE.space,
        paddingHorizontal: SIZE.space,
        paddingVertical: SIZE.rowGap,
        backgroundColor: on || pressed ? PALETTE.accionSuave : PALETTE.superficie,
      })}
    >
      <View style={{ flexGrow: 1, flexShrink: 1, maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: SIZE.space }}>
        <Icono name={on ? 'check-circle' : 'circle-outline'} size={22} color={on ? PALETTE.accion : PALETTE.tintaApagada} />
        <Text style={{ flexShrink: 1, fontSize: SIZE.bodySize, fontWeight: on ? '700' : '500', color: noHay ? PALETTE.tintaApagada : PALETTE.tinta }}>{texto}</Text>
      </View>
      {(noHay || monto !== null) && (
        <Text style={{ fontSize: SIZE.bodySize - 1, fontWeight: '700', fontVariant: ['tabular-nums'], color: noHay ? PALETTE.marca : PALETTE.tinta }}>{noHay ? ES.vender.noHay.hoy : monto}</Text>
      )}
    </Pressable>
  );
}

/** Something that is not in her menu. */
export function AlgoSuelto({ onListo, onAtras, marco }: { onListo: (r: RenglonNuevo) => void; onAtras: () => void; marco: Marco }) {
  const [nombre, setNombre] = useState('');
  const [precio, setPrecio] = useState('');
  const [cantidad, setCantidad] = useState(1);
  const [falta, setFalta] = useState<string | null>(null);
  const cuanto = parsePesos(precio);
  function listo() {
    if (nombre.trim() === '' || cuanto === null || cuanto === 0) return setFalta(ES.vender.sueltoFalta);
    if (LO_MAS < cuanto) return setFalta(ES.vender.sueltoHasta(formatMXN(LO_MAS)));
    onListo(renglonSuelto(newId(), nombre, cuanto, cantidad));
  }
  const cuerpo = (
    <View style={{ gap: SIZE.space * 1.5 }}>
      <Campo label={ES.vender.sueltoQue} autoFocus value={nombre} maxLength={80} onChangeText={setNombre} />
      <Campo label={ES.vender.sueltoCuanto} value={precio} keyboardType="decimal-pad" inputMode="decimal" autoComplete="off" onSubmitEditing={conEnter(listo)} onChangeText={setPrecio} />
      <View style={{ gap: SIZE.rowGap }}>
        <Text style={{ ...quieto, fontWeight: '600' }}>{ES.vender.cuantos}</Text>
        <Cuantos cantidad={cantidad} nombre={nombre} onMenos={() => setCantidad(Math.max(1, cantidad - 1))} onMas={() => setCantidad(Math.min(CABEN, cantidad + 1))} onEscribir={setCantidad} />
      </View>
    </View>
  );
  const pie = (
    <>
      {falta !== null && <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.error }}>{falta}</Text>}
      <BotonLleno variante="principal" label={ES.vender.agregar(formatMXN((cuanto ?? 0) * cantidad))} onPress={listo} />
    </>
  );
  return marco({ titulo: ES.vender.suelto, cuerpo, pie, atras: onAtras });
}
