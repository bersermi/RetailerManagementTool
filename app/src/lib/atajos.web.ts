// ============================================================================
// The computer's half of `atajos.ts`.
// ============================================================================

import { useIsFocused } from 'expo-router';
import { useEffect, useRef, type RefObject } from 'react';
import type { TextInput } from 'react-native';

import type { Atajo } from '@/lib/atajos';

const ESCRIBE = 'input, textarea, select, [contenteditable="true"]';

export function useAtajos(activo: boolean, caja: RefObject<TextInput | null>, fn: (atajo: Atajo) => boolean): void {
  const enFrente = useIsFocused();
  const listo = activo && enFrente;
  const ultima = useRef(fn);
  useEffect(() => {
    ultima.current = fn;
  });

  useEffect(() => {
    if (listo) caja.current?.focus();
  }, [listo, caja]);

  useEffect(() => {
    if (!enFrente) return undefined;
    let conTab = false;
    const mouse = () => {
      conTab = false;
    };
    const tecla = (event: KeyboardEvent) => {
      if (event.key === 'Tab') conTab = true;
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
      // ⚠️ F12 IS THE BROWSER'S KEY FOR ITS OWN TOOLS, and a hand that asks for the total at the wrong
      // moment must not be given those: at a counter it is always taken.
      if (event.key === 'F12') {
        event.preventDefault();
        conTab = false;
      }
      if (!listo) return;
      const box = caja.current as unknown as HTMLElement | null;
      const campo = event.target instanceof Element ? event.target.closest(ESCRIBE) : null;
      const donde = campo === null ? 'fuera' : campo === box ? 'buscador' : 'otra';
      if (event.repeat && (event.key === 'Enter' || event.key === 'F12')) {
        event.preventDefault();
        return;
      }
      // The total is on the screen and the hand is on nothing: the next Enter is the sale's.
      if (event.key === 'F12' && document.activeElement instanceof HTMLElement) document.activeElement.blur();
      if (ultima.current({ key: event.key, donde, conTab })) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      // The letter itself is not touched: moving the cursor first is what puts it in the box.
      if (donde === 'fuera' && event.key.length === 1 && event.key !== ' ') box?.focus();
    };
    window.addEventListener('keydown', tecla, true);
    window.addEventListener('pointerdown', mouse, true);
    return () => {
      window.removeEventListener('keydown', tecla, true);
      window.removeEventListener('pointerdown', mouse, true);
    };
  }, [enFrente, listo, caja]);
}
