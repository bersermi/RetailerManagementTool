import { Platform } from 'react-native';

// ============================================================================
// ENTER SAVES ONLY WHERE THERE IS A KEYBOARD WITH KEYS. ⚠️ On a phone the key that puts the keyboard away is the same one, and
// the number pad has no other: with *$500* typed for an $85 order, closing it charged the sale (found on an iPhone,
// 2026-12-27). There it only closes; her button saves. `test/teclaQueGuarda.test.ts` holds every box to it.
// ============================================================================

/** For `onSubmitEditing`: `guarda` on a computer, nothing on a phone, its browser included. */
export function conEnter(guarda: () => void): (() => void) | undefined {
  if (Platform.OS !== 'web') return undefined;
  return () => {
    if (typeof window.matchMedia !== 'function' || window.matchMedia('(pointer: fine)').matches) guarda();
  };
}
