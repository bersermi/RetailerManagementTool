// ============================================================================
// PRODUCTOS · LETREROS: which products, how their signs look, and the sheet as it comes out (cards
// wera-mx/pendientes#63 and #64). What is drawn is `@/letreros/hoja`'s; this picks.
// ============================================================================

import { useMemo, useRef, useState, type ReactNode } from 'react';
import { FlatList, Pressable, ScrollView, View, type TextInput } from 'react-native';

import type { CatalogEntry } from '@/api/catalog';
import { useCatalog } from '@/api/hooks';
import { aislesOf, inAisle } from '@/api/productPage';
import { Lamina } from '@/letreros/Lamina';
import {
  LETRAS,
  PAPELES,
  TAMANOS,
  cuantasHojas,
  letrerosDe,
  porHoja,
  type ComoSale,
  type Papel,
} from '@/letreros/hoja';
import { guardarPdf, imprimirHojas, type Salida } from '@/letreros/lienzo';
import { ES } from '@/strings';
import { useDensity } from '@/theme/DensityProvider';
import { ESQUINA } from '@/theme/density';
import { HOJA_LETRERO, PALETTE } from '@/theme/palette';
import { BotonLleno } from '@/ui/BotonLleno';
import { Buscador } from '@/ui/Buscador';
import { Casilla } from '@/ui/Casilla';
import { Pasillos } from '@/ui/Pasillos';
import { Retrato } from '@/ui/Retrato';
import { Rotulo } from '@/ui/Rotulo';
import { Separador } from '@/ui/Separador';
import { Texto as Text } from '@/ui/Texto';
import { Vacio } from '@/ui/Vacio';

export function Letreros({
  elegidos,
  onElegidos,
  como,
  onComo,
  cambiaron,
  enTres,
}: {
  elegidos: ReadonlySet<string>;
  onElegidos: (next: ReadonlySet<string>) => void;
  como: ComoSale;
  onComo: (next: ComoSale) => void;
  /** The products whose price was last saved here. */
  cambiaron: readonly string[];
  /** Room for the products, the options and the sheet side by side. */
  enTres: boolean;
}) {
  const { scale } = useDensity();
  const [typed, setTyped] = useState('');
  const [aisle, setAisle] = useState<string | null>(null);
  const todos = useCatalog('').entries;
  const buscados = useCatalog(typed).entries;
  const conPrecio = useMemo(() => inAisle(buscados, aisle).filter((entry) => entry.centavos !== null), [buscados, aisle]);
  const letreros = useMemo(() => letrerosDe(todos, elegidos), [todos, elegidos]);
  const box = useRef<TextInput>(null);
  const strip = useRef<ScrollView>(null);
  const L = ES.letreros;

  const cambiar = (id: string) => {
    const next = new Set(elegidos);
    if (!next.delete(id)) next.add(id);
    onElegidos(next);
  };
  const faltan = conPrecio.some((entry) => !elegidos.has(entry.id));

  const opciones = <Opciones como={como} onComo={onComo} />;
  const lamina = <Hojas letreros={letreros} como={como} onVaquita={() => onComo({ ...como, vaquita: !como.vaquita })} />;
  return (
    <View style={{ flex: 1, flexDirection: 'row', gap: scale.space, paddingHorizontal: scale.space }}>
      <View style={{ flex: 1 }}>
        <Buscador value={typed} onChange={setTyped} box={box} placeholder={ES.catalog.search} />
        <Pasillos aisles={aislesOf(todos)} chosen={aisle} onChoose={setAisle} strip={strip} tono={PALETTE.accion} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: scale.rowGap, paddingHorizontal: scale.space, paddingBottom: scale.rowGap }}>
          {cambiaron.length > 0 ? <Liga label={L.cambiaron(cambiaron.length)} onPress={() => onElegidos(new Set(cambiaron))} /> : null}
          {faltan ? <Liga label={L.todosEstos} onPress={() => onElegidos(new Set([...elegidos, ...conPrecio.map((entry) => entry.id)]))} /> : null}
          {elegidos.size > 0 ? <Liga label={L.ninguno} onPress={() => onElegidos(new Set())} /> : null}
        </View>
        <FlatList
          data={conPrecio}
          extraData={elegidos}
          keyExtractor={(entry) => entry.id}
          style={{ backgroundColor: PALETTE.superficie }}
          ItemSeparatorComponent={Separador}
          ListEmptyComponent={<Vacio line={ES.catalog.empty} />}
          renderItem={({ item }) => <Producto entry={item} elegido={elegidos.has(item.id)} onPress={() => cambiar(item.id)} />}
        />
      </View>
      {enTres ? (
        <>
          <ScrollView style={{ width: scale.space * 18, flexGrow: 0, flexShrink: 0 }} contentContainerStyle={{ paddingVertical: scale.space }}>{opciones}</ScrollView>
          <ScrollView style={{ width: scale.space * 27, flexGrow: 0, flexShrink: 0 }} contentContainerStyle={{ paddingVertical: scale.space }}>{lamina}</ScrollView>
        </>
      ) : (
        <ScrollView style={{ width: scale.space * 25, flexGrow: 0, flexShrink: 0 }} contentContainerStyle={{ paddingVertical: scale.space, gap: scale.space * 2 }}>
          {lamina}
          {opciones}
        </ScrollView>
      )}
    </View>
  );
}

function Producto({ entry, elegido, onPress }: { entry: CatalogEntry; elegido: boolean; onPress: () => void }) {
  const { scale } = useDensity();
  return (
    <View style={{ paddingHorizontal: scale.space, backgroundColor: elegido ? PALETTE.accionSuave : undefined }}>
      <Casilla ticked={elegido} onToggle={onPress} label={entry.name}>
        <Retrato name={entry.name} picture={entry.picture} small />
        <Text numberOfLines={1} style={{ flex: 1, fontSize: scale.bodySize, fontWeight: '600', color: PALETTE.tinta }}>{entry.name}</Text>
        <Text style={{ fontSize: scale.bodySize, fontWeight: '700', color: PALETTE.tinta }}>{entry.price}</Text>
      </Casilla>
    </View>
  );
}

function Liga({ label, onPress }: { label: string; onPress: () => void }) {
  const { scale } = useDensity();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ justifyContent: 'center', minHeight: scale.tapTarget * 0.75, paddingRight: scale.space }}>
      <Text style={{ fontSize: scale.smallSize, fontWeight: '700', color: PALETTE.accion }}>{label}</Text>
    </Pressable>
  );
}

function Opciones({ como, onComo }: { como: ComoSale; onComo: (next: ComoSale) => void }) {
  const { scale } = useDensity();
  const L = ES.letreros;
  return (
    <View style={{ gap: scale.space }}>
      <View style={{ gap: scale.rowGap }}>
        <Rotulo text={L.tamano} />
        {TAMANOS.map((uno) => (
          <Opcion key={uno} on={como.tamano === uno} onPress={() => onComo({ ...como, tamano: uno })}>
            <Text style={{ fontSize: scale.bodySize, fontWeight: '700', color: PALETTE.tinta }}>{L.tamanos[uno]}</Text>
            <Text style={{ fontSize: scale.smallSize, color: PALETTE.tintaApagada }}>
              {uno === 'lista' ? L.hastaPorHoja(porHoja(uno)) : L.porHoja(porHoja(uno))}
            </Text>
          </Opcion>
        ))}
      </View>
      <View style={{ gap: scale.rowGap }}>
        <Rotulo text={L.letra} />
        {LETRAS.map((una) => (
          <Opcion key={una} on={como.letra === una} onPress={() => onComo({ ...como, letra: una })}>
            <Text style={{ fontSize: scale.bodySize, fontWeight: '700', color: PALETTE.tinta }}>{L.letras[una]}</Text>
          </Opcion>
        ))}
      </View>
    </View>
  );
}

function Opcion({ on, onPress, children }: { on: boolean; onPress: () => void; children: ReactNode }) {
  const { scale } = useDensity();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      onPress={onPress}
      style={{
        minHeight: scale.tapTarget * 0.85,
        justifyContent: 'center',
        paddingHorizontal: scale.space,
        paddingVertical: scale.rowGap / 2,
        borderRadius: ESQUINA.chip,
        borderWidth: 1,
        borderColor: on ? PALETTE.accion : PALETTE.linea,
        backgroundColor: on ? PALETTE.accionSuave : PALETTE.superficie,
      }}
    >
      {children}
    </Pressable>
  );
}

function Hojas({ letreros, como, onVaquita }: { letreros: ReturnType<typeof letrerosDe>; como: ComoSale; onVaquita: () => void }) {
  const { scale } = useDensity();
  const [vista, setVista] = useState(0);
  const [papel, setPapel] = useState<Papel>('amarillo');
  const [sacando, setSacando] = useState<'pdf' | 'impresora' | null>(null);
  const [fallo, setFallo] = useState(false);
  const L = ES.letreros;
  const hojas = cuantasHojas(letreros.length, como.tamano);
  // Fewer signs may leave fewer sheets than the one in view.
  const hoja = Math.min(vista, hojas - 1);

  async function sacar(por: 'pdf' | 'impresora') {
    setFallo(false);
    setSacando(por);
    const salida: Salida = por === 'pdf' ? await guardarPdf(letreros, como, L.archivo) : await imprimirHojas(letreros, como, L.pestanas.letreros);
    setSacando(null);
    setFallo(salida === 'fallo');
  }

  return (
    <View style={{ gap: scale.space }}>
      {letreros.length === 0 ? (
        <View style={{ backgroundColor: PALETTE.superficie, paddingVertical: scale.space * 4 }}>
          <Vacio line={L.vacia} />
        </View>
      ) : (
        <>
          <View style={{ borderWidth: 1, borderColor: PALETTE.linea }}>
            <Lamina letreros={letreros} hoja={hoja} como={como} papel={papel} label={L.asiSale} />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Paso label={L.anterior} signo="‹" off={hoja === 0} onPress={() => setVista(hoja - 1)} />
            <Text style={{ fontSize: scale.smallSize, fontWeight: '600', color: PALETTE.tinta }}>{L.cuantos(letreros.length, hoja + 1, hojas)}</Text>
            <Paso label={L.siguiente} signo="›" off={hoja === hojas - 1} onPress={() => setVista(hoja + 1)} />
          </View>
        </>
      )}
      <BotonLleno label={L.pdf} icon="file-document-outline" variante="principal" busy={sacando === 'pdf'} off={letreros.length === 0 || sacando !== null} onPress={() => void sacar('pdf')} />
      <BotonLleno label={L.imprimir} icon="printer-outline" variante="discreto" busy={sacando === 'impresora'} off={letreros.length === 0 || sacando !== null} onPress={() => void sacar('impresora')} />
      {fallo ? <Text style={{ fontSize: scale.smallSize, color: PALETTE.error }}>{L.fallo}</Text> : null}

      <View style={{ gap: scale.rowGap }}>
        <Rotulo text={L.papel} />
        <View style={{ flexDirection: 'row', gap: scale.rowGap }}>
          {PAPELES.map((uno) => (
            <Pressable
              key={uno}
              accessibilityRole="radio"
              accessibilityLabel={L.papeles[uno]}
              accessibilityState={{ checked: papel === uno }}
              onPress={() => setPapel(uno)}
              style={{
                width: scale.tapTarget * 0.75,
                height: scale.tapTarget * 0.75,
                borderRadius: ESQUINA.chip,
                borderWidth: papel === uno ? 3 : 1,
                borderColor: papel === uno ? PALETTE.accion : PALETTE.linea,
                backgroundColor: HOJA_LETRERO.papeles[uno],
              }}
            />
          ))}
        </View>
        <Text style={{ fontSize: scale.smallSize, color: PALETTE.tintaApagada }}>{L.papelNota}</Text>
      </View>
      <Casilla ticked={como.vaquita} onToggle={onVaquita} label={L.vaquita}>
        <Text style={{ fontSize: scale.bodySize, color: PALETTE.tinta }}>{L.vaquita}</Text>
      </Casilla>
    </View>
  );
}

function Paso({ label, signo, off, onPress }: { label: string; signo: string; off: boolean; onPress: () => void }) {
  const { scale } = useDensity();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: off }}
      disabled={off}
      onPress={onPress}
      style={{ width: scale.tapTarget, height: scale.tapTarget, alignItems: 'center', justifyContent: 'center', opacity: off ? 0.3 : 1 }}
    >
      <Text style={{ fontSize: scale.titleSize, fontWeight: '700', color: PALETTE.accion }}>{signo}</Text>
    </Pressable>
  );
}
