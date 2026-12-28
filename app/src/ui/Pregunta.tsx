// ============================================================================
// THE QUESTION ASKED BEFORE WORK IS THROWN AWAY — a centred box over a veil,
// *Seguir aquí* above *Salir y borrar*. Plan task `8g`, the owner's rulings of
// 2026-10-20 (*"wording is fine, go ahead with the fixes"*).
//
// ⚠️ `R14`: drawn by Desperdicio (*Te lo compro*), the product and supplier
// forms and Ajustes, so it lives here from its first day. Its look is
// `VaciarCarrito`'s — the box the owner asked for on 2026-09-24, *"a separate
// box in the center of the screen with its scrim"* — so the app asks every
// question of this kind the same way.
//
// ⚠️ THE SAFE ANSWER IS ON TOP AND IS WHAT THE VEIL MEANS: a tap outside keeps
// her where she is. Only the red button throws anything away.
//
// ⚠️ THE BOX IS NEVER TALLER THAN THE SCREEN, AND WHAT DOES NOT FIT SCROLLS: at an
// iPhone's largest letters the title and both buttons stood outside it, and a
// question with no way to answer it holds the whole app (seen 2026-12-27).
// ============================================================================

import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useDensity } from '@/theme/DensityProvider';
import { PALETTE } from '@/theme/palette';
import { useAncha } from '@/theme/useAncha';
import { HOJA_ANCHO } from '@/theme/ventana';
import { Boton } from '@/ui/Boton';
import { BotonLleno } from '@/ui/BotonLleno';
import { Frase } from '@/ui/Frase';
import { Texto as Text } from '@/ui/Texto';
import { Velo } from '@/ui/Velo';
import { ESQUINA } from '@/theme/density';

export function Pregunta({
  shown,
  title,
  body,
  keep,
  go,
  onKeep,
  onGo,
}: {
  shown: boolean;
  title: string;
  body: string;
  keep: string;
  go: string;
  onKeep: () => void;
  onGo: () => void;
}) {
  const { scale } = useDensity();
  const ancha = useAncha();
  const insets = useSafeAreaInsets();
  if (!shown) return null;
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}>
      <Velo onPress={onKeep} label={keep} />
      <View
        pointerEvents="box-none"
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: scale.space * 2,
          paddingTop: Math.max(insets.top, scale.space * 2),
          paddingBottom: Math.max(insets.bottom, scale.space * 2),
        }}
      >
        <View
          style={{
            width: '100%',
            maxWidth: ancha ? HOJA_ANCHO : undefined,
            borderRadius: ESQUINA.hoja,
            backgroundColor: PALETTE.fondo,
            flexShrink: 1,
            overflow: 'hidden',
          }}
        >
          <ScrollView
            bounces={false}
            style={{ flexGrow: 0 }}
            contentContainerStyle={{ padding: scale.space * 1.5, gap: scale.space }}
          >
            <Frase text={title} />
            <Text style={{ fontSize: scale.smallSize, color: PALETTE.tintaApagada, textAlign: 'center' }}>{body}</Text>
            <View style={{ gap: scale.rowGap }}>
              <BotonLleno label={keep} onPress={onKeep} variante="discreto" />
              <Boton label={go} tone={PALETTE.error} onPress={onGo} lleno />
            </View>
          </ScrollView>
        </View>
      </View>
    </View>
  );
}
