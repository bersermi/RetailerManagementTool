// ============================================================================
// THE BUTTON THAT INSTALLS THE APP ON THIS COMPUTER. The browser makes the offer, kept by the
// page's `scripts/web/arranque.js`; a browser that makes none (Firefox, Safari) shows no button.
// ============================================================================

import { useSyncExternalStore } from 'react';

import { EN_PESTANA } from '@/lib/navegador';

const AVISO = 'wera-instalar';

interface Oferta {
  readonly prompt: () => Promise<unknown>;
}

const ventana = globalThis as unknown as { weraInstalar?: Oferta };

const suscribir = (oyente: () => void) => {
  window.addEventListener(AVISO, oyente);
  return () => window.removeEventListener(AVISO, oyente);
};

/** What the button does, or null when there is nothing to offer. */
export function useInstalar(): (() => void) | null {
  const oferta = useSyncExternalStore(suscribir, () => ventana.weraInstalar);
  if (!EN_PESTANA || oferta === undefined) return null;
  return () => {
    // An offer is good for one answer; the browser makes another when it is ready to.
    ventana.weraInstalar = undefined;
    window.dispatchEvent(new Event(AVISO));
    void oferta.prompt();
  };
}

// ⚠️ An installed app asks the browser not to erase what it keeps when the disk is short.
if (!EN_PESTANA) void globalThis.navigator.storage?.persist?.().catch(() => false);
