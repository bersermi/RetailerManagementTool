import {
  AppleAuthenticationButton,
  AppleAuthenticationButtonStyle,
  AppleAuthenticationButtonType,
} from 'expo-apple-authentication';
import * as WebBrowser from 'expo-web-browser';
import { Image, Pressable, Text, View } from 'react-native';

import { AVISO_URL } from '@/auth/aviso';
import { useAuth } from '@/auth/AuthProvider';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { PALETTE, SIZE } from '@/theme/palette';

// ============================================================================
// *CONTINUAR CON GOOGLE*, *CONTINUAR CON APPLE*, AND WHAT TAPPING EITHER ACCEPTS. Drawn on the
// way in (`(auth)/entrar`, `10.5-iii-a`) and, since `10.9p-ii-b`, wherever she saves her account
// — one drawing, because each provider has rules about its button.
//
// ⚠️ GOOGLE'S G IS GOOGLE'S, IN ITS COLOURS, ON WHITE (`11.10-i`, `brand/marcas/README.md`).
// ⚠️ APPLE'S BUTTON IS APPLE'S: its words in the phone's language, its colours, and on an iPhone
// only. It has no `disabled`, so `busy` stops touches around it. ⚠️ THE AVISO'S LINE UNDER THEM:
// a provider hands her name and address with no box to tick (the owner, 2026-10-12).
// ============================================================================
export function Proveedores({ busy, onGoogle, onApple }: { busy: boolean; onGoogle: () => void; onApple: () => void }) {
  const { appleAvailable } = useAuth();

  // A failure to open says nothing: the likely one is a second tap on an open page.
  function openAviso() {
    WebBrowser.openBrowserAsync(AVISO_URL).catch(() => {});
  }

  return (
    <View style={{ gap: SIZE.space }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={ES.auth.google}
        disabled={busy}
        onPress={onGoogle}
        style={{
          minHeight: SIZE.tapTarget,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: SIZE.rowGap,
          borderRadius: ESQUINA.boton,
          borderWidth: 1,
          borderColor: PALETTE.linea,
          backgroundColor: PALETTE.superficie,
          opacity: busy ? 0.6 : 1,
        }}
      >
        <Image source={require('@/marca/google/g.png')} style={{ width: SIZE.tapTarget / 2, height: SIZE.tapTarget / 2 }} accessibilityIgnoresInvertColors />
        <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.tinta }}>{ES.auth.google}</Text>
      </Pressable>

      {appleAvailable && (
        <View pointerEvents={busy ? 'none' : 'auto'} style={{ opacity: busy ? 0.6 : 1 }}>
          <AppleAuthenticationButton
            buttonType={AppleAuthenticationButtonType.CONTINUE}
            buttonStyle={AppleAuthenticationButtonStyle.BLACK}
            cornerRadius={ESQUINA.boton}
            onPress={onApple}
            style={{ width: '100%', height: SIZE.tapTarget }}
          />
        </View>
      )}

      <Pressable accessibilityRole="link" disabled={busy} onPress={openAviso} style={{ alignItems: 'center' }}>
        <Text style={{ fontSize: SIZE.smallSize, color: PALETTE.tintaApagada, textAlign: 'center' }}>
          {ES.auth.avisoGoogleLead}
          <Text style={{ textDecorationLine: 'underline', fontWeight: '600', color: PALETTE.tinta }}>{ES.auth.aviso}</Text>
        </Text>
      </Pressable>
    </View>
  );
}
