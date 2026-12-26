// ============================================================================
// WHEN A SCREEN MAY SAY *registrada*, ON A COMPUTER. The installed one says it once the write
// is on its disk; a tab, which keeps nothing, once the database has answered (the owner's
// ruling of 2026-12-25). Until then nothing is said, and with no answer the tab stops
// (`@/offline/Detenida`).
// ============================================================================

import { onDrain, queued } from '@/lib/connectivityMonitor';
import { EN_PESTANA } from '@/lib/navegador';
import { enDisco, outboxDb, readQueue } from '@/lib/outboxDb.web';

export function alGuardar(id: string, hecho: () => void): void {
  if (!EN_PESTANA) {
    // ⚠️ A write that found no room is not said to be recorded; `Detenida` says why.
    enDisco(id).then(hecho, () => {});
    return;
  }
  const parar = onDrain(() => {
    const fila = readQueue(outboxDb()).find((una) => una.id === id);
    if (fila !== undefined && fila.state !== 'dead') return;
    parar();
    // A write the server refused has its own notice (`@/offline/DeadLetterBanner`).
    if (fila === undefined) hecho();
  });
  // ⚠️ The commit's own drain may have been the one already running, and left this one behind.
  queued();
}
