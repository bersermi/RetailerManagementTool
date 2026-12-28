import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { letraTitulo } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { TITULO_HASTA } from '@/theme/useLetraGrande';
import { ESQUINA } from '@/theme/density';
import { useHojaAncha } from '@/theme/useAncha';
import { BotonLleno } from '@/ui/BotonLleno';
import { Modal } from '@/ui/Encima';
import { Text } from '@/ui/Texto';

// ============================================================================
// A SHEET THAT ASKS ONCE BEFORE SOMETHING SHE CANNOT TAKE BACK BY HERSELF. Plan task `10.9b-ii`:
// *¿Quitar a Lupita de tu cocina?* (the family-shell page's `quitarSheet`) and *¿Salir de Fonda Doña
// Mari?* — the owner's sheet's shape, *Cuéntanos*' parts (React Native's `Modal`, no Reanimated).
// `onConfirmar` answers a sentence when it did not happen, drawn on the sheet, which stays open;
// `null` and the caller closes it. ⚠️ `quedarse`: leaving loses what she wrote, so the button that
// stands out is the one that stays (*Seguir escribiendo*), never the one that loses it. The words are the caller's, from `src/strings.ts`.
// ============================================================================

export function HojaConfirmar({
  visible,
  titulo,
  texto,
  confirmar,
  confirmando,
  cancelar,
  ocupado,
  quedarse = false,
  onConfirmar,
  onCerrar,
}: {
  visible: boolean;
  titulo: string;
  texto: string;
  confirmar: string;
  confirmando: string;
  cancelar: string;
  ocupado: boolean;
  quedarse?: boolean;
  onConfirmar: () => Promise<string | null>;
  onCerrar: () => void;
}) {
  const ancha = useHojaAncha();
  const insets = useSafeAreaInsets();
  const [problema, setProblema] = useState<string | null>(null);
  // Each time it opens, nothing from the last refusal is left on it.
  useEffect(() => {
    if (visible) setProblema(null);
  }, [visible]);

  async function confirmarlo() {
    if (ocupado) return;
    setProblema(null);
    const fallo = await onConfirmar();
    if (fallo !== null) setProblema(fallo);
  }

  const si = <BotonLleno variante={quedarse ? 'discreto' : 'principal'} label={ocupado ? confirmando : confirmar} busy={ocupado} onPress={() => void confirmarlo()} />;
  const no = <BotonLleno variante={quedarse ? 'principal' : 'discreto'} label={cancelar} onPress={onCerrar} />;

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={onCerrar}>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(32, 29, 22, 0.45)' }}>
        <Pressable accessibilityRole="button" accessibilityLabel={cancelar} onPress={onCerrar} style={{ flexGrow: 1, minHeight: insets.top + SIZE.space * 2 }} />
        <View
          style={[
            {
              flexShrink: 1,
              backgroundColor: PALETTE.fondo,
              borderTopLeftRadius: ESQUINA.hoja,
              borderTopRightRadius: ESQUINA.hoja,
            },
            ancha,
          ]}
        >
          {/* It scrolls only when very large letters make it taller than the phone. */}
          <ScrollView bounces={false} style={{ flexGrow: 0 }} contentContainerStyle={{ padding: SIZE.space * 1.5, paddingBottom: insets.bottom + SIZE.space * 1.5, gap: SIZE.space }}>
            <Text accessibilityRole="header" style={{ ...letraTitulo(SIZE), color: PALETTE.tinta }} maxFontSizeMultiplier={TITULO_HASTA}>
              {titulo}
            </Text>
            <Text style={{ fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta }}>{texto}</Text>
            {problema !== null && <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.error }}>{problema}</Text>}
            {quedarse ? no : si}
            {quedarse ? si : no}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
