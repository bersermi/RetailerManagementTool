import { View } from 'react-native';

import { deLaCocina, escaneosEnCola, rechazosDeTarjeta } from '@/api/cola';
import type { CardRow, KitchenCardRow } from '@/api/tarjeta';
import { useAuth } from '@/auth/AuthProvider';
import { useCola } from '@/lib/cola';
import { lineaDe, resultadoDe, tarjetaErrorMessage } from '@/lib/tarjeta';
import { clockOf } from '@/lib/ventana';
import { ES } from '@/strings';
import { letraEncabezado } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { ESQUINA } from '@/theme/density';
import { Icono } from '@/ui/Icono';
import { Text } from '@/ui/Texto';

// ============================================================================
// *HOY*, UNDER THE CODE: each stamp and reward of today, the scans still on this phone and the ones
// that went late and gave nothing. *Sellar*'s since `10.9e-ii`; its own piece since card
// wera-mx/pendientes#55, when the card's screen began to list it in a wide window.
// ============================================================================

export function SellosDeHoy({ kitchenId, card, leyendo, ahora }: { kitchenId: string | null; card: KitchenCardRow | undefined; leyendo: boolean; ahora: Date }) {
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const cola = useCola();
  const envios = deLaCocina(cola, userId, kitchenId);
  const enCola = escaneosEnCola(envios);
  const rechazos = rechazosDeTarjeta(cola, userId, kitchenId, ahora);
  const lineas = (card?.today ?? []).map(lineaDe);
  return (
    <View style={{ gap: SIZE.rowGap }}>
      <Text style={{ ...letraEncabezado(SIZE), color: PALETTE.tinta }}>{ES.sellar.hoy}</Text>
      <View style={{ borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie, overflow: 'hidden' }}>
        {enCola.map((e) => (
          <Renglon
            key={`cola:${e.reserva}`}
            icono="cloud-upload-outline"
            arriba={e.tipo === 'sello' ? ES.sellar.enCola.sello : ES.sellar.enCola.premio}
            abajo={ES.sellar.enCola.detalle(clockOf(new Date(e.en)))}
          />
        ))}
        {rechazos.map((r) => (
          <Renglon
            key={`no:${r.reserva}`}
            icono="alert-circle-outline"
            color={PALETTE.error}
            arriba={
              r.tipo === 'premio'
                ? ES.sellar.noSeDio.premio(clockOf(new Date(r.escaneo ?? r.en)))
                : ES.sellar.noSeDio.sello(clockOf(new Date(r.escaneo ?? r.en)))
            }
            abajo={
              r.resultado !== undefined
                ? (resultadoDe({ result: r.resultado as CardRow['result'], name: r.nombre ?? null })?.texto ?? '')
                : tarjetaErrorMessage({ code: r.codigo, message: r.mensaje })
            }
          />
        ))}
        {lineas.map((l) => (
          <Renglon key={l.clave} icono={l.entregar ? 'gift-outline' : 'stamper'} arriba={`${l.quien} · ${l.que}`} abajo={l.detalle} resaltar={l.entregar} />
        ))}
        {enCola.length === 0 && rechazos.length === 0 && lineas.length === 0 && (
          <Text style={{ fontSize: SIZE.smallSize, lineHeight: 18, color: PALETTE.tintaApagada, padding: SIZE.space }}>{leyendo ? ES.tarjeta.leyendo : ES.sellar.nadieHoy}</Text>
        )}
      </View>
    </View>
  );
}

function Renglon({
  icono,
  arriba,
  abajo,
  color = PALETTE.accion,
  resaltar = false,
}: {
  icono: 'cloud-upload-outline' | 'alert-circle-outline' | 'gift-outline' | 'stamper';
  arriba: string;
  abajo: string;
  color?: string;
  resaltar?: boolean;
}) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: SIZE.space,
        padding: SIZE.space,
        borderTopWidth: 1,
        borderTopColor: PALETTE.linea,
        marginTop: -1,
        backgroundColor: resaltar ? PALETTE.marcaSuave : PALETTE.superficie,
      }}
    >
      <Icono name={icono} size={SIZE.iconSize} color={resaltar ? PALETTE.marca : color} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontSize: SIZE.bodySize - 1, fontWeight: '600', color: PALETTE.tinta }}>{arriba}</Text>
        {abajo !== '' && <Text style={{ fontSize: SIZE.smallSize - 0.5, lineHeight: 18, color: PALETTE.tintaApagada }}>{abajo}</Text>}
      </View>
    </View>
  );
}
