import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text } from 'react-native';

import { useFase } from '@/api/hooks';
import { useAhora } from '@/lib/useAhora';
import { ES } from '@/strings';
import { PALETTE, SIZE } from '@/theme/palette';
import { HojaGuardar } from '@/ui/HojaGuardar';

// `10.9p-iii`: the last days before she needs an account, in one line under the head of *Mis cocinas* and *Tú*. It
// opens the sheet that saves it, and covers nothing. Nothing at all before then, or once she has saved it.
export function BandaGuardar() {
  const fase = useFase(useAhora(60_000));
  const [guardando, setGuardando] = useState(false);
  if (fase.kind !== 'banda') return null;
  const texto = ES.muro.banda(fase.dias);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${texto}. ${ES.muro.guardar}`}
        onPress={() => setGuardando(true)}
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: SIZE.rowGap,
          minHeight: SIZE.tapTarget,
          paddingHorizontal: SIZE.space * 1.5,
          paddingVertical: SIZE.rowGap,
          backgroundColor: PALETTE.marcaSuave,
          opacity: pressed ? 0.75 : 1,
        })}
      >
        <Text style={{ flex: 1, fontSize: SIZE.smallSize, fontWeight: '700', color: PALETTE.tinta }}>{texto}</Text>
        <Text style={{ fontSize: SIZE.smallSize, fontWeight: '700', color: PALETTE.accion }}>{ES.muro.guardar}</Text>
      </Pressable>
      <HojaGuardar
        visible={guardando}
        detalle={ES.guardar.detalle}
        tras="tu"
        onCerrar={() => setGuardando(false)}
        onGuardada={() => {
          setGuardando(false);
          router.push({ pathname: '/guardar', params: { modo: 'listo' } });
        }}
      />
    </>
  );
}
