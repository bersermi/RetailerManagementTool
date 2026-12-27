// ============================================================================
// LEAVING A COMPUTER'S SCREEN WITH SOMETHING TYPED AND NOT SAVED: the menu, the browser's back and
// closing the window all ask first. ⚠️ The menu's guard stays while another screen stands over this
// one (a product's page): it comes back here to ask, because leaving closes both.
// ============================================================================

import { router, usePathname } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { currentTabGuard, setTabGuard, useAskBeforeLeaving, type TabGuard } from '@/navigation/salida';

export function useSalirSinGuardar(sucio: boolean, tirar: () => void) {
  const atras = useAskBeforeLeaving(sucio);
  const [irA, setIrA] = useState<{ readonly ir: () => void } | null>(null);
  const ruta = usePathname();
  const aqui = useRef(ruta);

  useEffect(() => {
    if (!sucio) return undefined;
    const mia: TabGuard = {
      onLeave: (ir) => {
        if (aqui.current !== ruta) router.back();
        setIrA({ ir });
      },
    };
    setTabGuard(mia);
    return () => {
      if (currentTabGuard() === mia) setTabGuard(null);
    };
  }, [sucio, ruta]);

  useEffect(() => {
    if (!sucio || Platform.OS !== 'web') return undefined;
    const preguntar = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', preguntar);
    return () => window.removeEventListener('beforeunload', preguntar);
  }, [sucio]);

  return {
    preguntando: atras.asking || irA !== null,
    seguir: () => {
      atras.keep();
      setIrA(null);
    },
    salir: () => {
      if (irA === null) return atras.go();
      setTabGuard(null);
      setIrA(null);
      tirar();
      irA.ir();
    },
  };
}
