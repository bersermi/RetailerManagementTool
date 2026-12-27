import type { ReactNode } from 'react';
import { Platform } from 'react-native';

import { MarcoAncho } from '@/navigation/MarcoAncho';

/**
 * What stands around every screen: nothing on an iPhone; on Android, `MarcoAncho`, which draws its menu
 * only on a tablet lying down. `Marco.web.tsx` is the computer's.
 */
export function Marco({ children }: { children: ReactNode }) {
  return Platform.OS === 'android' ? <MarcoAncho>{children}</MarcoAncho> : <>{children}</>;
}
