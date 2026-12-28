import { Fragment, type ReactElement } from 'react';

import { useDeQuienEs } from '@/lib/persona';

/**
 * Every screen, begun anew when another person enters the kitchen's own device: ⚠️ what the last one typed and did not save is in no
 * box the next one opens. The same one coming back finds it as it was. Each navigator hands its screens here (`screenLayout`);
 * `test/turno.test.ts` holds them to it.
 */
export function DeCadaQuien({ children }: { children: ReactElement }) {
  return <Fragment key={useDeQuienEs()}>{children}</Fragment>;
}
