// ============================================================================
// ONE LABELLED BOX TO TYPE IN. Plan task `10.4b-iii-a`.
//
// ⚠️ WERA'S `Campo` (`app/src/ui/Campo.tsx`, plan `8g`) at Wera's normal size:
// its label always above it, never a placeholder that vanishes as she types,
// and `mostrable` puts an eye beside a password so she can see what she typed
// (Wera's first user could not). `grows` shares a row (*Nombre* · *Apellido*).
// Sign-in draws it now; `10.4b-iii-b`'s kitchen form draws it next. ⚠️ `10.9m`: `accion` puts one quiet link at the
// label's end (the card's *Condición* · *Quitar*); without it the field is drawn exactly as before.
// ============================================================================

import { Icono } from '@/ui/Icono';
import { useState, type Ref } from 'react';
import { Pressable, TextInput, View, type TextInputProps } from 'react-native';

import { seLeyo, type Mide } from '@/format/escrita';
import { EN_NAVEGADOR } from '@/lib/navegador';
import { ES } from '@/strings';
import { letraNumero } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { ESQUINA } from '@/theme/density';
import { TITULO_HASTA } from '@/theme/useLetraGrande';
import { Text } from '@/ui/Texto';

export function Campo({
  label,
  ref,
  grows = false,
  mostrable = false,
  accion = null,
  alto = SIZE.tapTarget,
  mide = 'pesos',
  cifra = false,
  ...input
}: TextInputProps & {
  label: string;
  ref?: Ref<TextInput>;
  grows?: boolean;
  mostrable?: boolean;
  accion?: { readonly etiqueta: string; readonly dice?: string; readonly onPress: () => void } | null;
  /** Card 75: how tall the box starts — a box for a whole menu; it still grows with what she writes. */
  alto?: number;
  /** What a box of figures holds. ⚠️ With a comma in it, its label says how it was read (`seLeyo`): *1,250* could be either. */
  mide?: Mide;
  /** A number read off another screen (`0139`): large and centred, to compare at a glance. */
  cifra?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  const secret = input.secureTextEntry === true && !(mostrable && visible);
  const leido = input.keyboardType === 'decimal-pad' ? seLeyo(input.value ?? '', mide) : null;
  // On its label and not under it: beside another box, both stay level.
  const arriba = leido === null ? label : ES.publicar.seLee(label, leido);
  return (
    <View style={{ gap: SIZE.rowGap / 2, flex: grows ? 1 : undefined }}>
      {accion === null ? (
        <Text style={{ fontSize: SIZE.smallSize, fontWeight: '600', color: PALETTE.tintaApagada }} accessibilityLiveRegion={leido === null ? 'none' : 'polite'}>{arriba}</Text>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SIZE.space }}>
          <Text style={{ fontSize: SIZE.smallSize, fontWeight: '600', color: PALETTE.tintaApagada }} accessibilityLiveRegion={leido === null ? 'none' : 'polite'}>{arriba}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={accion.dice ?? accion.etiqueta} onPress={accion.onPress} hitSlop={SIZE.rowGap}>
            <Text style={{ fontSize: SIZE.smallSize, fontWeight: '600', color: PALETTE.accion }}>{accion.etiqueta}</Text>
          </Pressable>
        </View>
      )}
      <View style={{ justifyContent: 'center' }}>
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          placeholderTextColor={PALETTE.tintaApagada}
          returnKeyType="done"
          // ⚠️ An iPhone's number pad has no key to put it away: React Native draws one over it, *Done* unless named.
          // Never `inputAccessoryViewID`: it reaches only the first box that carries it, and is lost when a box is reused.
          inputAccessoryViewButtonLabel={ES.publicar.listo}
          {...input}
          secureTextEntry={secret}
          // The six digits stay whole in the box at a phone's largest letters.
          maxFontSizeMultiplier={cifra ? TITULO_HASTA : undefined}
          style={{
            fontSize: SIZE.bodySize,
            minHeight: alto,
            // A browser writes several lines from the box's very edge.
            ...(EN_NAVEGADOR && input.multiline === true ? { paddingVertical: SIZE.rowGap } : null),
            borderWidth: 1,
            borderColor: PALETTE.linea,
            borderRadius: ESQUINA.campo,
            paddingHorizontal: SIZE.space,
            // Without it a browser draws the first line of a tall box against its edge.
            paddingVertical: input.multiline === true ? SIZE.rowGap : undefined,
            paddingRight: mostrable ? SIZE.tapTarget + SIZE.space / 2 : SIZE.space,
            backgroundColor: PALETTE.superficie,
            color: PALETTE.tinta,
            ...(cifra ? { ...letraNumero(SIZE), fontSize: SIZE.numeroSize * 1.4, lineHeight: SIZE.numeroLine * 1.4, textAlign: 'center' } : null),
          }}
        />
        {mostrable ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={visible ? ES.auth.hidePassword : ES.auth.showPassword}
            onPress={() => setVisible((v) => !v)}
            hitSlop={SIZE.rowGap}
            style={{
              position: 'absolute',
              right: 0,
              minWidth: SIZE.tapTarget,
              minHeight: SIZE.tapTarget,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icono
              name={visible ? 'eye-off-outline' : 'eye-outline'}
              size={SIZE.iconSize}
              color={PALETTE.tintaApagada}
            />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
