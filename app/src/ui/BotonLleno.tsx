// ============================================================================
// THE FILLED BUTTON — `accionSuave` ground, an `accion` border, a word in
// weight 600. Plan task `8f`, and `R14`: `docs/CONVENTIONS.md` had it counted
// as the shape most overdue for this directory.
//
// ⚠️⚠️ THIRTEEN DRAWINGS ACROSS ELEVEN FILES WHEN `8f` COLLAPSED THEM, not the
// nine `5h.5` counted — `6a` and `6b` added three and `costos/[id]` had two
// nobody listed. They had drifted four ways, and each one was settled by count
// on the owner's ruling of 2026-09-30, *"majority wins"* (`R16`):
//
//   * THE BORDER — ten had `borderWidth: 1`; Vender's, Comprar's and
//     Desperdicio's `Cancelar` had none. They have one now.
//   * THE WORD'S ALIGNMENT — `familia/[id]` and `costos/[id]` left-aligned it;
//     the other eleven centred it. Centred.
//   * THE BUSY LOOK — seven faded to 0.6 behind a spinner; `costos/[id]`'s
//     *Compartir* greyed its ground, border and word instead. Spinner and 0.6.
//   * THE WIDTH — two of `costos/[id]`'s hug their word. That one is DECIDED
//     (a toggle beside a matrix, not a form's last act), so it is `hug`.
//
// ⚠️ `icon` IS OPTIONAL BECAUSE SIX COPIES HAD ONE AND SEVEN DID NOT, and which
// is a decided difference per screen. When busy the spinner takes the icon's
// place, or stands before the word when there is none.
//
// ⚠️ WHAT NO CHECK CAN SEE (`R9`): the border arriving on the three `Cancelar`
// answers. The instrument is the owner's phone — empty a basket on Vender.
//
// ⚠️⚠️ `variante` SINCE `8g`, THE OWNER'S RULING OF 2026-10-16 — *option 2*:
// **only the main action is solid.** `principal` is the one button that is THE
// thing to do on its screen (`accion` ground, `superficie` word); `discreto` is
// the quiet way out (`superficie` ground, a `linea` border, a `tinta` word);
// `suave` — the default, every drawing before this — stays everything else.
// Which button is a screen's main one is decided screen by screen, as the review
// reaches it, and said to him each time.
// ============================================================================

import type { NombreIcono } from '@/marca/glifos';
import { Icono } from '@/ui/Icono';
import { Texto as Text } from '@/ui/Texto';
import { ActivityIndicator, Pressable } from 'react-native';

import { useDensity } from '@/theme/DensityProvider';
import { PALETTE } from '@/theme/palette';
import { ESQUINA } from '@/theme/density';

export function BotonLleno({
  label,
  onPress,
  icon,
  busy = false,
  hug = false,
  variante = 'suave',
  off = false,
  tecla = null,
  letraHasta,
}: {
  label: string;
  onPress: () => void;
  icon?: NombreIcono;
  busy?: boolean;
  hug?: boolean;
  variante?: 'suave' | 'principal' | 'discreto';
  /**
   * ⚠️ `8l`: A STEP NOT YET ANSWERED — Te lo compro's *Siguiente*. Drawn faded
   * and inert, and said to a screen reader; the question above it is what the
   * thumb must answer first. `busy` is the other inert state, and spins.
   */
  off?: boolean;
  /** The key that does the same on a computer, at the button's end. */
  tecla?: string | null;
  /** How far its letters grow with the phone's, where the room does not (`LETRA_MAX`). */
  letraHasta?: number;
}) {
  const { scale } = useDensity();
  const ground =
    variante === 'principal' ? PALETTE.accion : variante === 'discreto' ? PALETTE.superficie : PALETTE.accionSuave;
  const edge = variante === 'discreto' ? PALETTE.linea : PALETTE.accion;
  const ink =
    variante === 'principal' ? PALETTE.superficie : variante === 'discreto' ? PALETTE.tinta : PALETTE.accion;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: busy || off }}
      disabled={busy || off}
      onPress={onPress}
      style={{
        minHeight: scale.tapTarget,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: scale.rowGap,
        paddingHorizontal: scale.space,
        paddingVertical: scale.rowGap / 2,
        borderRadius: ESQUINA.boton,
        borderWidth: 1,
        borderColor: edge,
        backgroundColor: ground,
        alignSelf: hug ? 'flex-start' : undefined,
        opacity: busy ? 0.6 : off ? 0.4 : 1,
      }}
    >
      {busy ? (
        <ActivityIndicator color={ink} />
      ) : icon ? (
        // C12.1 — the icon NEVER appears without its word.
        <Icono name={icon} size={scale.iconSize} color={ink} />
      ) : null}
      <Text
        maxFontSizeMultiplier={letraHasta}
        // Where the room does not grow, one line: a second would move what stands above it.
        numberOfLines={letraHasta === undefined ? undefined : 1}
        adjustsFontSizeToFit={letraHasta !== undefined}
        style={{
          fontSize: scale.bodySize,
          fontWeight: variante === 'principal' ? '700' : '600',
          color: ink,
          textAlign: 'center',
          flexShrink: 1,
        }}
      >
        {label}
      </Text>
      {tecla === null ? null : (
        <Text
          style={{
            paddingHorizontal: scale.rowGap / 2,
            borderWidth: 1,
            borderColor: ink,
            borderRadius: ESQUINA.chip,
            fontSize: scale.smallSize,
            fontWeight: '600',
            color: ink,
          }}
        >
          {tecla}
        </Text>
      )}
    </Pressable>
  );
}
