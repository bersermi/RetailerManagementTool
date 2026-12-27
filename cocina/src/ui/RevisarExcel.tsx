import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, View } from 'react-native';

import type { Platillos } from '@/api/platillos';
import type { useCambiarMenu } from '@/api/useCambiarMenu';
import { valorDe, type Cambio, type Hecho, type Nuevos } from '@/lib/cambiosDeMenu';
import { newId } from '@/lib/ids';
import { noCabeEnElMenu, revisarMenu, type Archivo, type Linea, type Pregunta, type Respuestas, type Revisado } from '@/lib/menuEnExcel';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { PALETTE, SIZE } from '@/theme/palette';
import { BotonLleno } from '@/ui/BotonLleno';
import { Ficha } from '@/ui/Ficha';
import { Text } from '@/ui/Texto';

// ============================================================================
// WHAT HER EXCEL WOULD CHANGE, BEFORE IT CHANGES ANYTHING: what was beside what will be, what is asked, and what is wrong.
// The comparing is `@/lib/menuEnExcel`'s. ⚠️ It is worked out again whenever her menu moves, so a price changed on a phone while
// she reads this becomes a question, never a surprise. NO CHECK CAN SEE THIS SCREEN (ADR-035 §2.11).
// ============================================================================

const X = ES.menuEnExcel;
const sutil = { fontSize: SIZE.smallSize, color: PALETTE.tintaApagada } as const;

export function RevisarExcel({
  archivo,
  nombre,
  menu,
  ocupado,
  guardar,
  onHecho,
  onCancelar,
}: {
  archivo: Archivo;
  /** The file's own name. */
  nombre: string;
  menu: Platillos;
  ocupado: boolean;
  guardar: ReturnType<typeof useCambiarMenu>['guardar'];
  onHecho: (hecho: Hecho) => void;
  onCancelar: () => void;
}) {
  const [respuestas, setRespuestas] = useState<Respuestas>({});
  const [mal, setMal] = useState<string | null>(null);
  // ⚠️ The same new dish keeps its id each time this is worked out, and each time it is sent.
  const ids = useRef(new Map<string, string>());
  const revision = useMemo(
    () =>
      revisarMenu(archivo, menu, respuestas, (clave) => {
        const id = ids.current.get(clave) ?? newId();
        ids.current.set(clave, id);
        return id;
      }),
    [archivo, menu, respuestas],
  );
  const { cambios, nuevos, platillos, porResponder, ausentes } = revision;
  const cambian = new Set(cambios.map((c) => c.platillo)).size;
  const hay = cambian + nuevos.platillos.length > 0;
  // ⚠️ What was sent and never answered. It may be in: then her menu comes back with all of it, nothing is left to change here, and only
  // sending the same again (it changes nothing, `useCambiarMenu`) leaves her a *Deshacer*.
  const [sinRespuesta, setSinRespuesta] = useState<{ readonly cambios: readonly Cambio[]; readonly nuevos: Nuevos } | null>(null);
  const llego =
    sinRespuesta !== null &&
    !sinRespuesta.nuevos.platillos.some((n) => !menu.platillos.some((p) => p.id === n.id)) &&
    !sinRespuesta.cambios.some((c) => valorDe(menu.platillos.find((p) => p.id === c.platillo), c.tamano, c.campo) !== c.a);
  useEffect(() => {
    if (llego) void mandar(sinRespuesta);
    // Once, when it is seen to be in.
  }, [llego]);

  async function guardarlo() {
    if (ocupado) return;
    if (noCabeEnElMenu(revision, menu)) return setMal(X.noCabe);
    await mandar({ cambios, nuevos });
  }

  async function mandar(que: { readonly cambios: readonly Cambio[]; readonly nuevos: Nuevos }) {
    setMal(null);
    const salio = await guardar(que.cambios, que.nuevos);
    if (salio.tipo === 'hecho') return onHecho(salio.hecho);
    setSinRespuesta(salio.tipo === 'problema' ? que : null);
    setMal(salio.tipo === 'chocan' ? X.cambio : salio.texto);
  }

  return (
    <View style={{ flex: 1, paddingHorizontal: SIZE.space * 1.5, gap: SIZE.space }}>
      <View style={{ gap: SIZE.rowGap / 2 }}>
        <Text accessibilityRole="header" style={{ fontSize: SIZE.titleSize, fontWeight: '700', color: PALETTE.tinta }}>
          {X.titulo}
        </Text>
        <Text numberOfLines={1} style={sutil}>
          {nombre}
        </Text>
      </View>
      <View style={{ flex: 1, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
        <FlatList
          data={platillos}
          keyExtractor={(p) => p.clave}
          initialNumToRender={24}
          ListEmptyComponent={<Text style={{ padding: SIZE.space * 1.5, fontSize: SIZE.bodySize, color: PALETTE.tinta }}>{X.nada}</Text>}
          renderItem={({ item, index }) => (
            <Uno uno={item} primero={index === 0} onResponder={(clave, cual) => setRespuestas((antes) => ({ ...antes, [clave]: cual }))} />
          )}
        />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: SIZE.space, paddingBottom: SIZE.space }}>
        <View accessibilityLiveRegion="polite" style={{ flex: 1, minWidth: 260, gap: SIZE.rowGap / 2 }}>
          {(mal !== null || platillos.length > 0) && (
            <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: mal !== null ? PALETTE.error : PALETTE.tinta }}>
              {mal ?? (hay ? X.resumen(cambian, nuevos.platillos.length) : X.nadaTodavia)}
            </Text>
          )}
          {porResponder > 0 && <Text style={sutil}>{X.porResponder(porResponder)}</Text>}
          {ausentes > 0 && <Text style={sutil}>{X.ausentes(ausentes)}</Text>}
        </View>
        <BotonLleno variante="discreto" label={hay ? X.cancelar : X.cerrar} onPress={onCancelar} />
        {hay && <BotonLleno variante="principal" label={X.guardar} busy={ocupado} onPress={() => void guardarlo()} />}
      </View>
    </View>
  );
}

function Uno({ uno, primero, onResponder }: { uno: Revisado; primero: boolean; onResponder: (clave: string, cual: number) => void }) {
  return (
    <View style={{ flexDirection: 'row', gap: SIZE.space, padding: SIZE.space, borderTopWidth: primero ? 0 : 1, borderTopColor: PALETTE.linea }}>
      <View style={{ width: 260, gap: SIZE.rowGap / 2 }}>
        <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.tinta }}>{uno.nombre === '' ? X.sinNombre : uno.nombre}</Text>
        {uno.nuevo && <Text style={{ fontSize: SIZE.smallSize, fontWeight: '700', color: PALETTE.accion }}>{X.nuevo}</Text>}
      </View>
      <View style={{ flex: 1, gap: SIZE.rowGap }}>
        {uno.lineas.map((l) => (
          <Cambia key={`${l.campo}|${l.tamano ?? ''}`} linea={l} nuevo={uno.nuevo} />
        ))}
        {uno.preguntas.map((q) => (
          <Duda key={q.clave} pregunta={q} onResponder={onResponder} />
        ))}
        {uno.problemas.map((texto) => (
          <Text key={texto} style={{ fontSize: SIZE.bodySize - 1, fontWeight: '600', color: PALETTE.error }}>
            {texto}
          </Text>
        ))}
      </View>
    </View>
  );
}

function Cambia({ linea: { campo, tamano, antes, ahora, grande }, nuevo }: { linea: Linea; nuevo: boolean }) {
  const letra = { fontSize: SIZE.bodySize - 1, color: PALETTE.tinta } as const;
  const que = tamano === null ? X.campos[campo] : `${X.campos[campo]} ${tamano}`;
  return (
    <View
      accessible
      accessibilityLabel={nuevo ? `${que}: ${ahora}` : X.deA(que, antes, ahora, grande)}
      style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: SIZE.space }}
    >
      <Text style={{ ...letra, width: 150, color: PALETTE.tintaApagada }}>{que}</Text>
      {!nuevo && <Text style={{ ...letra, flexShrink: 1, color: PALETTE.tintaApagada, textDecorationLine: antes === '' ? 'none' : 'line-through' }}>{antes === '' ? X.vacio : antes}</Text>}
      <Text style={{ ...letra, flexShrink: 1, fontWeight: '700' }}>{ahora === '' ? X.vacio : ahora}</Text>
      {grande && <Text style={{ ...letra, fontWeight: '700', color: PALETTE.error }}>{X.grande}</Text>}
    </View>
  );
}

function Duda({ pregunta: { clave, texto, opciones, elegida }, onResponder }: { pregunta: Pregunta; onResponder: (clave: string, cual: number) => void }) {
  return (
    <View style={{ gap: SIZE.rowGap }}>
      <Text style={{ fontSize: SIZE.bodySize - 1, fontWeight: '600', color: PALETTE.tinta }}>{texto}</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={texto} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap }}>
        {opciones.map((opcion, i) => (
          <Ficha key={opcion} texto={opcion} on={elegida === i} disabled={false} onPress={() => onResponder(clave, i)} />
        ))}
      </View>
    </View>
  );
}
