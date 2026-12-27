import { useRef, useState } from 'react';
import { View } from 'react-native';

import { useTeclas } from '@/lib/teclas';
import { ES } from '@/strings';
import { PALETTE, SIZE } from '@/theme/palette';

/** The most numbers a PIN has, and the fewest. */
export const PIN_HASTA = 6;
export const PIN_DESDE = 4;

/** What a key of the pad does to it. */
const conTecla = (pin: string, tecla: string): string => (tecla === 'borrar' ? pin.slice(0, -1) : (pin + tecla).slice(0, PIN_HASTA));

/** The PIN being typed. ⚠️ `leer` is what she typed, not what is drawn yet: on a computer Enter can come before the last number is on screen. */
export function usePinEscrito() {
  const escrito = useRef('');
  const [cuantos, setCuantos] = useState(0);
  const poner = (pin: string) => {
    escrito.current = pin;
    setCuantos(pin.length);
  };
  return { cuantos, tecla: (cual: string) => poner(conTecla(escrito.current, cual)), borrar: () => poner(''), leer: () => escrito.current };
}

/** How many she has typed, and never which. */
export function Puntos({ cuantos, mal }: { cuantos: number; mal: boolean }) {
  return (
    <View accessible accessibilityLabel={ES.permiso.puntos(cuantos)} style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: SIZE.space, minHeight: 32 }}>
      {Array.from({ length: Math.max(PIN_DESDE, cuantos) }, (_, i) => (
        <View
          key={i}
          style={{
            width: 16,
            height: 16,
            borderRadius: 8,
            borderWidth: 2,
            borderColor: mal ? PALETTE.error : i < cuantos ? PALETTE.accion : PALETTE.tintaApagada,
            backgroundColor: i < cuantos ? PALETTE.accion : 'transparent',
          }}
        />
      ))}
    </View>
  );
}

/** A computer's own *Enter*. */
export function Intro({ onIntro }: { onIntro: () => void }) {
  useTeclas((key) => {
    if (key !== 'Enter') return false;
    onIntro();
    return true;
  });
  return null;
}
