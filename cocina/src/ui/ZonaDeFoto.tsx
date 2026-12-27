import type { ReactNode } from 'react';

/** Where a computer's photo may be dropped (`./ZonaDeFoto.web`). On a phone, what is inside and nothing more. */
export function ZonaDeFoto({ children }: { children: (encima: boolean) => ReactNode; onSoltar?: (uri: string) => void; disabled?: boolean }) {
  return <>{children(false)}</>;
}
