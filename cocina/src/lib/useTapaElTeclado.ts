import { useEffect, useState, type RefObject } from 'react';
import { Keyboard, type View } from 'react-native';

import { alPie } from '@/lib/teclado';

/** How much of that view's foot the keyboard covers now (`alPie`): what a button standing there goes up by. */
export function useTapaElTeclado(vista: RefObject<View | null>): number {
  const [tapa, setTapa] = useState(0);
  useEffect(() => {
    const sube = Keyboard.addListener('keyboardDidShow', (e) => vista.current?.measureInWindow((_x, y, _w, alto) => setTapa(alPie(y, alto, e.endCoordinates.screenY))));
    const baja = Keyboard.addListener('keyboardDidHide', () => setTapa(0));
    return () => {
      sube.remove();
      baja.remove();
    };
  }, [vista]);
  return tapa;
}
