import { useState } from 'react';
import { Text, TextInput, View } from 'react-native';

import type { Categoria, Platillo } from '@/api/platillos';
import { parsePesos } from '@/api/listing';
import { conEnter } from '@/lib/conEnter';
import { filasDe, moverPrecios, ponerATodos, type Escritos, type Medida, type Sentido } from '@/lib/cambiosDeMenu';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { PALETTE, SIZE } from '@/theme/palette';
import { BotonLleno } from '@/ui/BotonLleno';
import { Ficha } from '@/ui/Ficha';

// THE SAME CHANGE TO MANY DISHES (`@/ui/TablaDeMenu`): those she ticked, or all in view. ⚠️ It writes over the table and saves
// nothing, so each new price is seen first. ⚠️ No *Quitar* here: a dish erased leaves its sales with no dish in her numbers.

const G = ES.tablaMenu.grupo;
type Que = 'precio' | 'parte' | 'vender';

export function CambioEnGrupo({
  platillos,
  elegidos,
  categorias,
  onCambiar,
}: {
  platillos: readonly Platillo[];
  /** How many she ticked; 0, it is all in view. */
  elegidos: number;
  categorias: readonly Categoria[];
  onCambiar: (next: (antes: Escritos) => Escritos) => void;
}) {
  const [que, setQue] = useState<Que>('precio');
  const [sentido, setSentido] = useState<Sentido>('subir');
  const [medida, setMedida] = useState<Medida>('porciento');
  const [cuanto, setCuanto] = useState('');
  const mover = () => onCambiar((antes) => moverPrecios(antes, filasDe(platillos), sentido, medida, cuanto));
  const ques: readonly Que[] = categorias.length > 0 ? ['precio', 'parte', 'vender'] : ['precio', 'vender'];
  const en = ques.includes(que) ? que : 'precio';
  const grupo = { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: SIZE.rowGap } as const;
  return (
    <View style={{ gap: SIZE.rowGap, padding: SIZE.space, borderBottomWidth: 1, borderBottomColor: PALETTE.linea }}>
      <View style={grupo}>
        <Text style={{ fontSize: SIZE.bodySize - 1, fontWeight: '700', color: PALETTE.tinta }}>{G.aCuantos(platillos.length, elegidos > 0)}</Text>
        <View accessibilityRole="radiogroup" accessibilityLabel={G.que} style={grupo}>
          {ques.map((q) => (
            <Ficha key={q} texto={G.ques[q]} on={en === q} disabled={false} onPress={() => setQue(q)} />
          ))}
        </View>
      </View>
      {en === 'precio' && (
        <View style={grupo}>
          <View accessibilityRole="radiogroup" accessibilityLabel={G.sentidos} style={grupo}>
            {(['subir', 'bajar'] as const).map((s) => (
              <Ficha key={s} texto={G.sentido[s]} on={sentido === s} disabled={false} onPress={() => setSentido(s)} />
            ))}
          </View>
          <TextInput
            accessibilityLabel={G.cuanto}
            value={cuanto}
            onChangeText={setCuanto}
            onSubmitEditing={conEnter(mover)}
            submitBehavior="submit"
            selectTextOnFocus
            inputMode="decimal"
            placeholder="10"
            placeholderTextColor={PALETTE.tintaApagada}
            style={{ width: 72, minHeight: SIZE.tapTarget, textAlign: 'center', fontSize: SIZE.bodySize, color: PALETTE.tinta, borderWidth: 1, borderColor: PALETTE.linea, borderRadius: ESQUINA.campo, backgroundColor: PALETTE.superficie }}
          />
          <View accessibilityRole="radiogroup" accessibilityLabel={G.medidas} style={grupo}>
            {(['porciento', 'pesos'] as const).map((m) => (
              <Ficha key={m} texto={G.medida[m]} on={medida === m} disabled={false} onPress={() => setMedida(m)} />
            ))}
          </View>
          {(parsePesos(cuanto) ?? 0) > 0 && <BotonLleno label={G.ver} onPress={mover} />}
        </View>
      )}
      {en === 'parte' && (
        <View style={grupo}>
          {categorias.map((c) => (
            <BotonLleno key={c.id} variante="discreto" label={c.nombre} onPress={() => onCambiar((antes) => ponerATodos(antes, platillos, 'parte', c.id))} />
          ))}
          <BotonLleno variante="discreto" label={ES.platillos.ninguna} onPress={() => onCambiar((antes) => ponerATodos(antes, platillos, 'parte', null))} />
        </View>
      )}
      {en === 'vender' && (
        <View style={grupo}>
          <BotonLleno variante="discreto" label={G.dejar} onPress={() => onCambiar((antes) => ponerATodos(antes, platillos, 'activo', false))} />
          <BotonLleno variante="discreto" label={G.volver} onPress={() => onCambiar((antes) => ponerATodos(antes, platillos, 'activo', true))} />
        </View>
      )}
    </View>
  );
}
