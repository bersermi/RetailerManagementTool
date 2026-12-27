import { useState } from 'react';
import { View } from 'react-native';

import { ES } from '@/strings';
import { SIZE } from '@/theme/palette';
import { Campo } from '@/ui/Campo';
import { Ficha } from '@/ui/Ficha';

/** Why she cancels, takes off or discounts: a few of the usual, one tap each, or her own words. `onDicho` hears each change, empty while nothing is said. */
export function Motivos({ etiqueta, motivos, onDicho }: { etiqueta: string; motivos: readonly string[]; onDicho: (porque: string) => void }) {
  const [elegido, setElegido] = useState<string | null>(null);
  const [otro, setOtro] = useState<string | null>(null);
  return (
    <View style={{ gap: SIZE.rowGap }}>
      <View accessibilityRole="radiogroup" accessibilityLabel={etiqueta} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap }}>
        {motivos.map((m) => (
          <Ficha
            key={m}
            texto={m}
            on={otro === null && elegido === m}
            disabled={false}
            onPress={() => {
              setOtro(null);
              setElegido(m);
              onDicho(m);
            }}
          />
        ))}
        <Ficha
          texto={ES.pedidos.otroMotivo}
          on={otro !== null}
          disabled={false}
          onPress={() => {
            setOtro('');
            onDicho('');
          }}
        />
      </View>
      {otro !== null && (
        <Campo
          label={ES.pedidos.otroMotivo}
          autoFocus
          maxLength={200}
          value={otro}
          onChangeText={(texto) => {
            setOtro(texto);
            onDicho(texto.trim());
          }}
        />
      )}
    </View>
  );
}
