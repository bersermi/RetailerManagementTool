import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { NOMBRE_MAXIMO, type Insumos } from '@/api/insumos';
import { PORQUES, type MermaNueva } from '@/api/merma';
import type { Platillos } from '@/api/platillos';
import { conEnter } from '@/lib/conEnter';
import { newId } from '@/lib/ids';
import { LAS_UNIDADES, enUnidad, mideDe } from '@/lib/insumos';
import { loDeSiempre, mermaDe, mermaTexto, paraTirar, queSeTiro, type MermaEscrita, type MermaVista, type Tirado } from '@/lib/merma';
import { momentOf } from '@/lib/ventana';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { PALETTE, SIZE } from '@/theme/palette';
import { BotonLleno } from '@/ui/BotonLleno';
import { Campo } from '@/ui/Campo';
import { Ficha } from '@/ui/Ficha';
import { HojaConfirmar } from '@/ui/HojaConfirmar';
import { Enlace, type Marco } from '@/ui/Paso';
import { Text } from '@/ui/Texto';

// ============================================================================
// WHAT SHE DOES WITH WHAT SHE THROWS AWAY, a step each: says what, says how much and why, and reads one and takes it back. Card
// 185 of the board, on `0142`. NO CHECK CAN SEE THIS (ADR-035 §2.11); its rules are `@/lib/merma`'.
// ============================================================================

const texto = { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta } as const;
const quieto = { fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada } as const;
const fila = { flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap } as const;

const Problema = ({ children }: { children: string }) => (
  <Text accessibilityLiveRegion="polite" style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.error }}>
    {children}
  </Text>
);

function Elige({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <View style={{ gap: SIZE.rowGap }}>
      <Text style={{ ...quieto, fontWeight: '600' }}>{titulo}</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={titulo} style={fila}>
        {children}
      </View>
    </View>
  );
}

/** What was thrown away: one tap. */
export function QueSeTiro({ insumos, menu, alFinal = null, onElegir, marco }: { insumos: Insumos; menu: Platillos | undefined; alFinal?: ReactNode; onElegir: (que: Tirado) => void; marco: Marco }) {
  const [busca, setBusca] = useState('');
  const hay = paraTirar(insumos, menu, busca);
  const primero: Tirado | null = hay.platillos.length > 0 ? { platillo: hay.platillos[0] } : hay.insumos.length > 0 ? { insumo: hay.insumos[0] } : null;
  const cuerpo = (
    <View style={{ gap: SIZE.space * 1.5 }}>
      <Campo
        label={ES.tirado.queSeTiro}
        placeholder={ES.tirado.busca}
        value={busca}
        maxLength={NOMBRE_MAXIMO}
        autoComplete="off"
        autoCorrect={false}
        onSubmitEditing={conEnter(() => (busca.trim() === '' || primero === null ? undefined : onElegir(primero)))}
        onChangeText={setBusca}
      />
      {hay.platillos.length > 0 && (
        <Elige titulo={ES.tirado.platillos}>
          {hay.platillos.map((p) => (
            <Ficha key={p.id} texto={p.nombre} on={false} disabled={false} onPress={() => onElegir({ platillo: p })} />
          ))}
        </Elige>
      )}
      {hay.insumos.length > 0 && (
        <Elige titulo={ES.tirado.insumos}>
          {hay.insumos.map((i) => (
            <Ficha key={i.id} texto={i.nombre} on={false} disabled={false} onPress={() => onElegir({ insumo: i })} />
          ))}
        </Elige>
      )}
      {primero === null && <Text style={texto}>{ES.tirado.noEsta}</Text>}
      {hay.mas > 0 && <Text style={quieto}>{ES.recetas.hayMas(hay.mas)}</Text>}
      {menu !== undefined && menu.platillos.length > 0 && <Text style={quieto}>{ES.tirado.cancelados}</Text>}
      {alFinal}
    </View>
  );
  return marco({ titulo: ES.tirado.nueva, cuerpo, pie: null, atras: null });
}

/** How much of it and why, with the usual already chosen. */
export function CuantoSeTiro({ que, lugar, lleva, onGuardar, onAtras, marco }: { que: Tirado; lugar: string; /** Whether what it is made of is written, and is taken off. */ lleva: boolean; onGuardar: (m: MermaNueva) => void; onAtras: () => void; marco: Marco }) {
  const [m, setM] = useState<MermaEscrita>(() => loDeSiempre(que));
  const [problema, setProblema] = useState<string | null>(null);
  const poner = (algo: Partial<MermaEscrita>) => {
    setProblema(null);
    setM({ ...m, ...algo });
  };
  const suya = 'insumo' in que ? que.insumo.unidad : null;
  const medidas = 'insumo' in que ? LAS_UNIDADES.filter((u) => suya === null || enUnidad(1, u, suya) !== null) : [];
  function guardar() {
    const r = mermaDe(que, m, lugar, newId());
    if ('falta' in r) return setProblema(r.falta);
    onGuardar(r.merma);
  }
  const cuerpo = (
    <View style={{ gap: SIZE.space * 1.5 }}>
      {'platillo' in que && que.platillo.tamanos.length > 1 && (
        <Elige titulo={ES.tirado.tamano}>
          {que.platillo.tamanos.map((t) => (
            <Ficha key={t.id} texto={t.nombre} on={m.tamano === t.id} disabled={false} onPress={() => poner({ tamano: t.id })} />
          ))}
        </Elige>
      )}
      <View style={{ gap: SIZE.rowGap }}>
        <Campo
          label={'platillo' in que ? ES.tirado.cuantos : ES.tirado.cuanto}
          value={m.cuanto}
          keyboardType={'platillo' in que ? 'number-pad' : 'decimal-pad'}
          mide={mideDe('platillo' in que ? null : m.unidad)}
          inputMode={'platillo' in que ? 'numeric' : 'decimal'}
          autoComplete="off"
          selectTextOnFocus
          onSubmitEditing={conEnter(guardar)}
          onChangeText={(cuanto) => poner({ cuanto })}
        />
        {medidas.length > 1 && (
          <View accessibilityRole="radiogroup" accessibilityLabel={ES.insumos.enQue} style={fila}>
            {medidas.map((u) => (
              <Ficha key={u} texto={ES.insumos.unidad[u]} on={m.unidad === u} disabled={false} onPress={() => poner({ unidad: u })} />
            ))}
          </View>
        )}
        {lleva && <Text style={quieto}>{ES.tirado.seDescuenta}</Text>}
      </View>
      <Elige titulo={ES.tirado.porque}>
        {PORQUES.map((p) => (
          <Ficha key={p} texto={ES.tirado.porques[p]} on={m.porque === p} disabled={false} onPress={() => poner({ porque: p })} />
        ))}
      </Elige>
    </View>
  );
  const pie = (
    <>
      {problema !== null && <Problema>{problema}</Problema>}
      <BotonLleno variante="principal" label={ES.tirado.guardar} onPress={guardar} />
    </>
  );
  return marco({ titulo: 'platillo' in que ? que.platillo.nombre : que.insumo.nombre, cuerpo, pie, atras: onAtras });
}

/** One of those said before, in the list. */
export function FilaDeMerma({ merma: m, ahora, primero, abierta, onAbrir }: { merma: MermaVista; ahora: Date; primero: boolean; abierta: boolean; onAbrir: () => void }) {
  const { titulo, detalle } = mermaTexto(m, ahora);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${ES.tirado.abrir(titulo)}. ${detalle}`}
      accessibilityState={{ selected: abierta }}
      onPress={onAbrir}
      style={({ pressed }) => ({ gap: 2, padding: SIZE.space, borderTopWidth: primero ? 0 : 1, borderTopColor: PALETTE.linea, opacity: pressed ? 0.6 : 1 })}
    >
      <Text style={{ ...texto, fontWeight: '600', color: m.quitada !== null ? PALETTE.tintaApagada : abierta ? PALETTE.accion : PALETTE.tinta, textDecorationLine: m.quitada !== null ? 'line-through' : 'none' }}>{titulo}</Text>
      <Text style={{ ...quieto, ...(m.espera !== undefined ? { color: PALETTE.marca } : null) }}>{detalle}</Text>
    </Pressable>
  );
}

/** One of them, whole. */
export function UnaMerma({ merma: m, ahora, busy, onQuitar, onAtras, marco }: { merma: MermaVista; ahora: Date; busy: boolean; onQuitar: () => Promise<string | null>; onAtras: () => void; marco: Marco }) {
  const [pregunta, setPregunta] = useState(false);
  const cuerpo = (
    <View style={{ gap: SIZE.space * 1.25 }}>
      <View style={{ gap: 4, padding: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
        <Text style={{ ...texto, fontWeight: '600' }}>{ES.tirado.porques[m.porque]}</Text>
        <Text style={{ ...quieto, ...(m.espera !== undefined ? { color: PALETTE.marca } : null) }}>{m.espera !== undefined ? ES.tirado.porEnviar : [momentOf(m.en, ahora), m.quien].filter((x) => x !== null).join(' · ')}</Text>
        {m.quitada !== null ? (
          <Text style={{ ...quieto, color: PALETTE.error }}>{ES.tirado.laQuito(m.quitada.quien, momentOf(m.quitada.en, ahora))}</Text>
        ) : (
          m.espera === undefined && <Text style={quieto}>{m.desconto ? ES.tirado.desconto : ES.tirado.noDesconto}</Text>
        )}
      </View>
      {m.sePuedeQuitar && (
        <View>
          <Enlace apagado texto={ES.tirado.quitar} onPress={() => setPregunta(true)} />
        </View>
      )}
      <HojaConfirmar
        visible={pregunta}
        titulo={ES.tirado.quitarTitulo}
        texto={m.espera !== undefined ? ES.tirado.quitarEsperaTexto : ES.tirado.quitarTexto}
        confirmar={ES.tirado.quitar}
        confirmando={ES.tirado.quitando}
        cancelar={ES.tirado.mejorNo}
        ocupado={busy}
        onConfirmar={async () => {
          const fallo = await onQuitar();
          if (fallo === null) setPregunta(false);
          return fallo;
        }}
        onCerrar={() => setPregunta(false)}
      />
    </View>
  );
  return marco({ titulo: queSeTiro(m), cuerpo, pie: null, atras: onAtras });
}
