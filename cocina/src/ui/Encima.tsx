import { Modal as DeReactNative, View, type ModalProps } from 'react-native';

import { tocado, useBloqueado } from '@/lib/turno';

/**
 * Every sheet's window. ⚠️ THE PHONE DRAWS IT OVER EVERYTHING, so when the kitchen's own device asks who it
 * is (`@/ui/QuienEres`) it is put away, with what was typed still in it, and comes back after. ⚠️ And a tap in it
 * is somebody using the device. `test/turno.test.ts` holds every sheet to it.
 */
export function Modal({ visible = true, children, ...props }: ModalProps) {
  const bloqueado = useBloqueado();
  return (
    <DeReactNative visible={visible && !bloqueado} {...props}>
      <View
        style={{ flex: 1 }}
        onStartShouldSetResponderCapture={() => {
          tocado();
          return false;
        }}
      >
        {children}
      </View>
    </DeReactNative>
  );
}
