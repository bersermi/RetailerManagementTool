// ============================================================================
// The computer's half of `atras.ts`.
// ============================================================================

import { BackHandler } from 'react-native';

/**
 * Android's back, while something is open over the screen: `fn` closes it and answers
 * `true`, or answers `false` to let the back go on. `atras.web.ts` is the computer's: Escape.
 */
export function alVolver(fn: () => boolean): { remove(): void } {
  return BackHandler.addEventListener('hardwareBackPress', fn);
}
