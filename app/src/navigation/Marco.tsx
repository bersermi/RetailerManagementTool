// ============================================================================
// What stands around every screen: nothing, on a phone. `Marco.web.tsx` is the computer's menu.
// ============================================================================

import type { ReactNode } from 'react';

/** What stands around every screen: nothing, on a phone. `Marco.web.tsx` is the computer's. */
export function Marco({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
