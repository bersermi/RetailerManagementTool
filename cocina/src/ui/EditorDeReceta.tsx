import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { NOMBRE_MAXIMO, type CambiosDeInsumos, type Insumo, type Insumos } from '@/api/insumos';
import { INSUMOS_POR_RECETA, type LoQueLleva, type RecetaNueva } from '@/api/recetas';
import { conEnter } from '@/lib/conEnter';
import { newId } from '@/lib/ids';
import { LAS_UNIDADES, enUnidad, mideDe, paraAgregar } from '@/lib/insumos';
import { escritoDe, paraElegir, recetaGuardada, renglonDe, sePideCuanto, type Parte, type Renglon } from '@/lib/recetas';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { PALETTE, SIZE } from '@/theme/palette';
import { useLetraGrande } from '@/theme/useLetraGrande';
import { BotonLleno } from '@/ui/BotonLleno';
import { Campo } from '@/ui/Campo';
import { Ficha } from '@/ui/Ficha';
import { Icono } from '@/ui/Icono';
import { Enlace, type Marco } from '@/ui/Paso';
import { Text } from '@/ui/Texto';

// ============================================================================
// WHAT ONE OF THEM TAKES: a dish, a size or an option. Card 206 of the board; what it decides is `@/lib/recetas`'.
//
// ⚠️ ONLY WHAT SHE KEEPS BY QUANTITY ASKS HOW MUCH, and left empty it is not a mistake: the supply is named, and does not go down.
// ⚠️ A NEW SUPPLY IS MADE HERE, and so is keeping its quantity: she never leaves what she is writing to do it in *Insumos*. Both
// are saved at once, apart from *Guardar*: they are of her list, not of this dish.
// NO CHECK CAN SEE THIS (ADR-035 §2.11).
// ============================================================================

const quieto = { fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada } as const;
const fila = { flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap } as const;

export function EditorDeReceta({
  parte,
  titulo,
  lleva,
  insumos,
  busy,
  onInsumos,
  onGuardar,
  onCambio,
  onAtras,
  marco,
}: {
  parte: Parte;
  titulo: string;
  lleva: readonly LoQueLleva[];
  insumos: Insumos;
  busy: boolean;
  onInsumos: (c: CambiosDeInsumos) => Promise<string | null>;
  onGuardar: (r: RecetaNueva) => Promise<string | null>;
  /** Whether leaving now would lose something. */
  onCambio: (sucio: boolean) => void;
  onAtras: (() => void) | null;
  marco: Marco;
}) {
  const [inicial] = useState(() => escritoDe(lleva, insumos));
  const [renglones, setRenglones] = useState<readonly Renglon[]>(inicial);
  const [busca, setBusca] = useState('');
  const [problema, setProblema] = useState<string | null>(null);
  const [midiendo, setMidiendo] = useState<string | null>(null);

  const sucio = JSON.stringify(renglones) !== JSON.stringify(inicial);
  useEffect(() => {
    onCambio(sucio);
  }, [sucio, onCambio]);

  const poner = (otros: readonly Renglon[]) => {
    setProblema(null);
    setRenglones(otros);
  };
  const cambiar = (id: string, algo: Partial<Renglon>) => poner(renglones.map((r) => (r.insumo === id ? { ...r, ...algo } : r)));

  function agregar(i: Insumo) {
    if (renglones.length >= INSUMOS_POR_RECETA) return setProblema(ES.recetas.muchos(INSUMOS_POR_RECETA));
    setBusca('');
    poner([...renglones, renglonDe(i)]);
  }

  async function nuevoInsumo(nombre: string) {
    if (busy) return;
    if (nombre.length > NOMBRE_MAXIMO) return setProblema(ES.insumos.muyLargo(`${nombre.slice(0, 20)}…`));
    if (renglones.length >= INSUMOS_POR_RECETA) return setProblema(ES.recetas.muchos(INSUMOS_POR_RECETA));
    const nuevos = paraAgregar(insumos, [nombre], newId);
    const suyo = nuevos[0];
    if (suyo === undefined) return;
    const fallo = await onInsumos({ insumos: nuevos, minimos: [] });
    if (fallo !== null) return setProblema(fallo);
    setBusca('');
    poner([...renglones.filter((r) => r.insumo !== suyo.id), renglonDe({ ...suyo, usadoEn: [], lugares: [] })]);
  }

  async function llevarCantidad(i: Insumo, unidad: (typeof LAS_UNIDADES)[number]) {
    if (busy) return;
    const fallo = await onInsumos({ insumos: [{ id: i.id, nombre: i.nombre, unidad, porCantidad: true, guardado: i.guardado }], minimos: [] });
    if (fallo !== null) return setProblema(fallo);
    setMidiendo(null);
    cambiar(i.id, renglonDe({ ...i, unidad, porCantidad: true }));
  }

  async function guardar() {
    if (busy) return;
    const que = recetaGuardada(parte, renglones, insumos);
    if ('falta' in que) return setProblema(que.falta);
    setProblema(await onGuardar(que.receta));
  }

  const { cuales, faltan, nuevo } = paraElegir(insumos, renglones, busca);
  const cuerpo = (
    <View style={{ gap: SIZE.space * 1.25 }}>
      {parte.enCuantos > 1 && <Text style={quieto}>{ES.recetas.enCuantos(parte.nombre, parte.enCuantos)}</Text>}
      {renglones.length > 0 && (
        <View style={{ borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
          {renglones.map((r, n) => {
            const i = insumos.insumos.find((x) => x.id === r.insumo);
            if (i === undefined) return null;
            return (
              <UnRenglon
                key={r.insumo}
                insumo={i}
                renglon={r}
                primero={n === 0}
                busy={busy}
                midiendo={midiendo === i.id}
                onMedir={() => setMidiendo(midiendo === i.id ? null : i.id)}
                onUnidad={(u) => void llevarCantidad(i, u)}
                onCambio={(algo) => cambiar(i.id, algo)}
                onQuitar={() => poner(renglones.filter((x) => x.insumo !== i.id))}
              />
            );
          })}
        </View>
      )}
      <View style={{ gap: SIZE.rowGap }}>
        <Campo
          label={ES.recetas.agregar}
          placeholder={ES.recetas.agregarEjemplo}
          value={busca}
          autoCapitalize="sentences"
          autoComplete="off"
          autoCorrect={false}
          onSubmitEditing={conEnter(() => (cuales.length === 1 && cuales[0] !== undefined ? agregar(cuales[0]) : nuevo !== null ? void nuevoInsumo(nuevo) : undefined))}
          onChangeText={(t) => {
            setBusca(t);
            setProblema(null);
          }}
        />
        {nuevo !== null && <Enlace texto={ES.recetas.nuevo(nuevo)} onPress={() => void nuevoInsumo(nuevo)} />}
        {cuales.length > 0 && (
          <View style={fila}>
            {cuales.map((i) => (
              <Ficha key={i.id} texto={i.nombre} papel="checkbox" on={false} disabled={busy} onPress={() => agregar(i)} />
            ))}
          </View>
        )}
        {faltan > 0 && <Text style={quieto}>{ES.recetas.hayMas(faltan)}</Text>}
      </View>
    </View>
  );
  const pie = (
    <>
      {problema !== null && (
        <Text accessibilityLiveRegion="polite" style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.error }}>
          {problema}
        </Text>
      )}
      <BotonLleno variante="principal" busy={busy} label={busy ? ES.insumos.guardando : ES.insumos.guardarCambio} onPress={() => void guardar()} />
    </>
  );
  return marco({ titulo, cuerpo, pie, atras: onAtras });
}

function UnRenglon({
  insumo: i,
  renglon: r,
  primero,
  busy,
  midiendo,
  onMedir,
  onUnidad,
  onCambio,
  onQuitar,
}: {
  insumo: Insumo;
  renglon: Renglon;
  primero: boolean;
  busy: boolean;
  midiendo: boolean;
  onMedir: () => void;
  onUnidad: (u: (typeof LAS_UNIDADES)[number]) => void;
  onCambio: (algo: Partial<Renglon>) => void;
  onQuitar: () => void;
}) {
  const grande = useLetraGrande();
  const pide = sePideCuanto(i);
  const suya = i.unidad;
  const medidas = pide && suya !== null ? LAS_UNIDADES.filter((u) => enUnidad(1, u, suya) !== null) : [];
  const enQue = r.unidad !== null && medidas.includes(r.unidad) ? r.unidad : suya;
  return (
    <View style={{ gap: SIZE.rowGap / 2, paddingLeft: SIZE.space, paddingBottom: SIZE.space, borderTopWidth: primero ? 0 : 1, borderTopColor: PALETTE.linea }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text style={{ flex: 1, fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.tinta }}>{i.nombre}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={ES.recetas.quitar(i.nombre)}
          disabled={busy}
          onPress={onQuitar}
          style={{ minWidth: SIZE.tapTarget, minHeight: SIZE.tapTarget, alignItems: 'center', justifyContent: 'center' }}
        >
          <Icono name="close" size={20} color={PALETTE.tintaApagada} />
        </Pressable>
      </View>
      <View style={{ gap: SIZE.rowGap, paddingRight: SIZE.space }}>
        {pide ? (
          <>
            <View style={{ flexDirection: grande ? 'column' : 'row', alignItems: grande ? 'stretch' : 'flex-end', gap: SIZE.rowGap }}>
              <View style={grande ? null : { width: 96 }}>
                <Campo
                  label={ES.recetas.cuanto}
                  accessibilityLabel={ES.recetas.cuantoDe(i.nombre)}
                  value={r.escrito}
                  keyboardType="decimal-pad"
                  mide={mideDe(enQue)}
                  inputMode="decimal"
                  autoComplete="off"
                  editable={!busy}
                  onChangeText={(escrito) => onCambio({ escrito, unidad: enQue })}
                />
              </View>
              <View accessibilityRole="radiogroup" accessibilityLabel={ES.recetas.enQue(i.nombre)} style={{ ...fila, flexShrink: 1 }}>
                {medidas.map((u) => (
                  <Ficha key={u} texto={ES.insumos.unidad[u]} on={u === enQue} disabled={busy} onPress={() => onCambio({ unidad: u })} />
                ))}
              </View>
            </View>
            {r.escrito.trim() === '' && <Text style={quieto}>{ES.recetas.sinCantidad}</Text>}
          </>
        ) : (
          <>
            <Text style={quieto}>{ES.recetas.soloNombre}</Text>
            {midiendo ? (
              <View style={{ gap: SIZE.rowGap }}>
                <Text style={{ ...quieto, fontWeight: '600' }}>{ES.recetas.llevarEn(i.nombre)}</Text>
                <View accessibilityRole="radiogroup" accessibilityLabel={ES.recetas.llevarEn(i.nombre)} style={fila}>
                  {LAS_UNIDADES.map((u) => (
                    <Ficha key={u} texto={ES.insumos.unidad[u]} on={false} disabled={busy} onPress={() => onUnidad(u)} />
                  ))}
                </View>
              </View>
            ) : (
              <Enlace texto={ES.recetas.llevar} ayuda={ES.recetas.llevarDe(i.nombre)} onPress={onMedir} />
            )}
          </>
        )}
      </View>
    </View>
  );
}
