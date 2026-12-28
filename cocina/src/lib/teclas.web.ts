// ============================================================================
// The computer's half of `teclas.ts`.
// ============================================================================

import { useContext, useEffect, useRef } from 'react';

import { Debajo } from '@/lib/debajo';

const ESCRIBE = 'input, textarea, select, [contenteditable="true"]';

export function useTeclas(fn: (key: string) => boolean): void {
  const debajo = useContext(Debajo);
  const ultima = useRef(fn);
  useEffect(() => {
    ultima.current = fn;
  });
  useEffect(() => {
    if (debajo) return undefined;
    // ⚠️ SOMEBODY WALKING THE BUTTONS WITH Tab KEEPS Enter FOR THE BUTTON SHE IS ON. After a click the
    // button clicked holds the focus too, and there Enter is the pad's: *7*, *3*, Enter is not *7*, *3*, *3*.
    let conTab = false;
    const tecla = (event: KeyboardEvent) => {
      if (event.key === 'Tab') conTab = true;
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.target instanceof Element && event.target.closest(ESCRIBE) !== null) return;
      if (event.key === 'Enter' && (conTab || event.repeat)) return;
      if (!ultima.current(event.key)) return;
      event.preventDefault();
      event.stopPropagation();
    };
    // ⚠️ ON THE WAY DOWN, before the button that holds the focus: a sheet opens with it on its first one,
    // and Enter closed the pad with nothing added.
    window.addEventListener('keydown', tecla, true);
    return () => window.removeEventListener('keydown', tecla, true);
  }, [debajo]);
}
