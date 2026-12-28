import { View } from 'react-native';

import { clockOf, conDesde, conHasta, cuartosDe, dayOf, ventanaDeHoy, type Extremo, type Ventana } from '@/lib/ventana';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { PALETTE, SIZE } from '@/theme/palette';
import { Text } from '@/ui/Texto';

// ============================================================================
// *DESDE* AND *HASTA* ON A COMPUTER (card wera-mx/pendientes#56): two lists of the quarters each may
// be, by day, chosen with the mouse or by typing the hour. ⚠️ THE SAME RULES AS THE WHEELS
// (`@/lib/ventana`): only what fits is in the list, and moving the start keeps the length.
// ============================================================================

export function HorarioAncho({ ventana, onCambio, disabled = false }: { ventana: Ventana; onCambio: (ventana: Ventana) => void; disabled?: boolean }) {
  const now = new Date();
  const suya = ventanaDeHoy(ventana, now);
  const lista = (cual: Extremo, que: string) => {
    const elegida = cual === 'desde' ? suya.start : suya.end;
    const dias = cuartosDe(cual, suya, now);
    return (
      <View style={{ flex: 1, gap: SIZE.rowGap / 2 }}>
        <Text style={{ fontSize: SIZE.smallSize, fontWeight: '600', color: PALETTE.tintaApagada }}>{que}</Text>
        <select
          aria-label={que}
          disabled={disabled}
          value={elegida.getTime()}
          onChange={(event) => {
            const at = new Date(Number(event.target.value));
            onCambio(cual === 'desde' ? conDesde(suya, at, new Date()) : conHasta(suya, at, new Date()));
          }}
          style={{
            height: SIZE.tapTarget,
            width: '100%',
            padding: `0 ${SIZE.space}px`,
            border: `1px solid ${PALETTE.linea}`,
            borderRadius: ESQUINA.campo,
            backgroundColor: PALETTE.superficie,
            color: PALETTE.tinta,
            fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
            fontSize: SIZE.bodySize,
          }}
        >
          {dias.map((cuartos) => (
            <optgroup key={cuartos[0].getTime()} label={dayOf(cuartos[0], now)}>
              {cuartos.map((at) => (
                <option key={at.getTime()} value={at.getTime()}>
                  {ES.fechas.momento(dayOf(at, now), clockOf(at))}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </View>
    );
  };
  return (
    <View style={{ flexDirection: 'row', gap: SIZE.space }}>
      {lista('desde', ES.publicar.desde)}
      {lista('hasta', ES.publicar.hasta)}
    </View>
  );
}
