// ============================================================================
// THE COMPUTER'S HALF OF `lecturas.ts`. ⚠️ A TAB KEEPS NO COPY of what it read: with no
// internet it stops, so it has no use for one, and a borrowed computer is left with nothing.
// The installed one opens with no internet, so it keeps what the phone keeps.
// ============================================================================

import { EN_PESTANA } from '@/lib/navegador';
import { deviceStore, type DeviceStore } from '@/lib/store';

export function almacenDeLecturas(): DeviceStore | undefined {
  return EN_PESTANA ? undefined : deviceStore();
}
