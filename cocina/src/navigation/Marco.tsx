import type { ReactNode } from 'react';
import { Platform } from 'react-native';

import { useMostrador } from '@/lib/useMostrador';
import { MarcoAncho } from '@/navigation/MarcoAncho';
import { PieDelMostrador } from '@/ui/PieDelMostrador';
import { ConQuien } from '@/ui/QuienEres';

/**
 * What stands around every screen: on an iPhone, only who is at the kitchen's own device; on Android, `MarcoAncho`
 * too, which draws its menu only on a tablet lying down. `Marco.web.tsx` is the computer's.
 */
export function Marco({ children }: { children: ReactNode }) {
  const mostrador = useMostrador(true);
  return (
    <ConQuien>
      {Platform.OS === 'android' ? <MarcoAncho enVezDeMiCocina={mostrador === null ? null : <PieDelMostrador estado={mostrador.estado} />}>{children}</MarcoAncho> : children}
    </ConQuien>
  );
}
