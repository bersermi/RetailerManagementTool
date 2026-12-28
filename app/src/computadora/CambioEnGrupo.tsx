// ============================================================================
// THE SAME CHANGE TO EVERY PRICE IN VIEW: up or down, by a percentage or by pesos. It writes into the
// boxes and saves nothing (`moverTodos`), so she sees each price before *Guardar*.
// ============================================================================

import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import type { CatalogEntry } from '@/api/catalog';
import { cuantoSeMueve, moverTodos, soloCifras, type Cambios, type Medida, type Sentido } from '@/api/priceTable';
import { ES } from '@/strings';
import { useDensity } from '@/theme/DensityProvider';
import { ESQUINA } from '@/theme/density';
import { PALETTE } from '@/theme/palette';
import { Texto as Text } from '@/ui/Texto';

export function CambioEnGrupo({
  filas,
  todos,
  cambios,
  onCambios,
}: {
  filas: readonly CatalogEntry[];
  /** The whole shop is in view, not a search or an aisle. */
  todos: boolean;
  cambios: Cambios;
  onCambios: (next: Cambios) => void;
}) {
  const { scale } = useDensity();
  const [sentido, setSentido] = useState<Sentido>('subir');
  const [medida, setMedida] = useState<Medida>('porciento');
  const [cuanto, setCuanto] = useState('');
  const conPrecio = filas.filter((entry) => entry.centavos !== null).length;
  const aplicar = () => onCambios(moverTodos(cambios, filas, sentido, medida, cuanto));
  const listo = cuantoSeMueve(cuanto, medida) !== null;
  const W = ES.tablaPrecios.grupo;
  if (conPrecio === 0) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: scale.rowGap, padding: scale.space, borderBottomWidth: 1, borderBottomColor: PALETTE.linea }}>
      <Text style={{ fontSize: scale.smallSize, fontWeight: '700', color: PALETTE.tinta }}>{W.cambiar(conPrecio, todos)}</Text>
      <Par opciones={['subir', 'bajar']} palabras={W.sentido} elegida={sentido} onElegir={setSentido} />
      <TextInput
        value={cuanto}
        onChangeText={(text) => setCuanto(soloCifras(text))}
        onSubmitEditing={aplicar}
        inputMode="decimal"
        accessibilityLabel={W.cuanto}
        style={{
          width: scale.tapTarget * 1.5,
          minHeight: scale.tapTarget * 0.75,
          paddingHorizontal: scale.rowGap,
          borderRadius: ESQUINA.campo,
          borderWidth: 1,
          borderColor: PALETTE.linea,
          fontSize: scale.bodySize,
          color: PALETTE.tinta,
        }}
      />
      <Par opciones={['porciento', 'pesos']} palabras={W.medida} elegida={medida} onElegir={setMedida} />
      <Chico label={W.ver} on={false} off={!listo} onPress={aplicar} />
    </View>
  );
}

function Par<K extends string>({
  opciones,
  palabras,
  elegida,
  onElegir,
}: {
  opciones: readonly K[];
  palabras: Readonly<Record<K, string>>;
  elegida: K;
  onElegir: (next: K) => void;
}) {
  return (
    <View style={{ flexDirection: 'row' }}>
      {opciones.map((una) => (
        <Chico key={una} label={palabras[una]} on={una === elegida} onPress={() => onElegir(una)} />
      ))}
    </View>
  );
}

function Chico({ label, on, off = false, onPress }: { label: string; on: boolean; off?: boolean; onPress: () => void }) {
  const { scale } = useDensity();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on, disabled: off }}
      disabled={off}
      onPress={onPress}
      style={{
        minHeight: scale.tapTarget * 0.75,
        justifyContent: 'center',
        paddingHorizontal: scale.space,
        borderRadius: ESQUINA.chip,
        borderWidth: 1,
        borderColor: on ? PALETTE.accion : PALETTE.linea,
        backgroundColor: on ? PALETTE.accionSuave : PALETTE.superficie,
        opacity: off ? 0.4 : 1,
      }}
    >
      <Text style={{ fontSize: scale.smallSize, fontWeight: on ? '800' : '600', color: on ? PALETTE.accion : PALETTE.tinta }}>{label}</Text>
    </Pressable>
  );
}
