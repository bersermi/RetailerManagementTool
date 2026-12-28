// ============================================================================
// THE ONLY MODULE THAT BINDS THE FLUSH'S FIVE PORTS TO REAL ONES. Plan tasks
// 5c-ii-a and 5c-iii.
//
// ⚠️ IT IS DELIBERATELY UNTESTABLE, AND EVERYTHING IN IT WITH A RIGHT ANSWER IS
// IN `@/api/flush`. It reaches `@/lib/outboxDb`, which opens `expo-sqlite`, and
// `@/api/calls`, which imports the live client — so no node suite can load this
// file, and `app/vitest.config.ts` collects `test/**` only so nothing tries.
// What is left here is five one-line adapters and the decision that there is
// ONE flusher. ⚠️ THE FIFTH IS `record_failed_write`, added by `5c-iii`, and it
// is the only one of the five that CHANGES THE LEDGER — the binding is one line
// and the judgement behind it is entirely in `@/api/deadletter`.
//
// ⚠️⚠️ ONE FLUSHER PER APP, AND THAT IS WHAT MAKES SINGLE-FLIGHT MEAN ANYTHING.
// `createFlusher` holds its gate in a closure, so two flushers over one queue
// would be two drains reading the same `pending` row — the exact race the gate
// exists to refuse. Held lazily rather than at module scope for the reason
// `@/lib/store.ts` already records: a module-scope open is a file handle taken
// before the app has decided it needs one.
//
// ⚠️ NOTHING CALLS THIS YET, AND THAT IS `5c-ii-b`. The trigger — connectivity
// as one signal, the reconnect, the cadence — is the next task, and it is
// separate because the dependency behind it is a reading on two devices rather
// than a choice between two changelogs.
// ============================================================================

import { myWorkspaces, reportFailedWrite, sendQueuedWrite, sendShelfPrice } from '@/api/calls';
import { createFlusher, type Flusher } from '@/api/flush';
import { bothFlushers, createPriceFlusher } from '@/api/shelfPrice';
import { announceLanded } from '@/lib/landedWrites';
import {
  forget,
  forgetPrice,
  outboxDb,
  readPrices,
  readQueue,
  settle,
  settlePrice,
} from '@/lib/outboxDb';
import { announcePricesChanged, announcePriceSettled } from '@/lib/priceQueueEvents';
import { landed } from '@/pilot/recorder';

let instance: Flusher | undefined;

/**
 * The app's one flusher: the ledger's queue, then the prices waiting for the
 * signal (`8i`). ⚠️ One drain over both (`bothFlushers`), so the monitor still
 * has exactly one thing to call.
 */
export function flusher(): Flusher {
  if (instance === undefined) {
    const ledger = createFlusher({
      read: () => readQueue(outboxDb()),
      settle: (id, state, attempts) => settle(outboxDb(), id, state, attempts),
      forget: (id) => forget(outboxDb(), id),
      // ⚠️ TIMED FOR §5 (plan `5P-a`), and only a reply that LANDED is a
      // reading: a throw is the network or a refusal, neither of which is the
      // round trip the budget is about. `landed` is a no-op without the flag.
      send: async (kind, args) => {
        const from = performance.now();
        const data = await sendQueuedWrite(kind, args);
        landed(kind, performance.now() - from);
        // ⚠️ `8g`: AND INICIO RE-READS WHAT IT DRAWS (`@/lib/landedWrites`).
        announceLanded(kind);
        return data;
      },
      report: reportFailedWrite,
      now: () => Date.now(),
    });
    const prices = createPriceFlusher({
      read: () => readPrices(outboxDb()),
      settle: (id, state, attempts) => settlePrice(outboxDb(), id, state, attempts),
      forget: (id) => {
        forgetPrice(outboxDb(), id);
        announcePricesChanged();
      },
      send: sendShelfPrice,
      esMia: async (workspaceId) => (await myWorkspaces()).some((one) => one.id === workspaceId),
      settled: announcePriceSettled,
    });
    instance = bothFlushers(ledger, prices);
  }
  return instance;
}
