import { useState } from 'react';
import { View } from 'react-native';

import type { LineDraft } from '@/api/listing';
import type { DelMenu } from '@/api/ofertaDelMenu';
import type { Platillos } from '@/api/platillos';
import { delMenuDe, paraElegir } from '@/lib/ofertaDelMenu';
import { ES } from '@/strings';
import { PALETTE, SIZE } from '@/theme/palette';
import { Campo } from '@/ui/Campo';
import { Ficha } from '@/ui/Ficha';
import { Enlace } from '@/ui/Paso';
import { Text } from '@/ui/Texto';

// ============================================================================
// WHICH DISH OF HER MENU IT IS, on one dish of her offer. Card 208 of the board: one line that says it when the name is the same, and
// a quiet way to say which when it is not. Every rule is `@/lib/ofertaDelMenu`'s.
// ⚠️ Drawn only while she keeps supplies (`useDelMenu`), which is all it is for. A neighbour never sees it.
// NO CHECK CAN SEE THIS (ADR-035 §2.11).
// ============================================================================

export function EsDelMenu({ line, menu, editable, onChange }: { line: LineDraft; menu: Platillos; editable: boolean; onChange: (d: DelMenu | null) => void }) {
  const T = ES.delMenu;
  const [eligiendo, setEligiendo] = useState(false);
  const [escrito, setEscrito] = useState('');
  if (line.surprise) return null;
  const suyo = delMenuDe(line, menu);
  const platillo = suyo === null ? undefined : menu.platillos.find((p) => p.id === suyo.platillo);
  const fila = { flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap } as const;
  const quieto = { fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada } as const;
  const listo = (d: DelMenu | null) => {
    onChange(d);
    setEligiendo(false);
    setEscrito('');
  };
  if (eligiendo) {
    const hay = paraElegir(menu, escrito, line.name);
    return (
      <View style={{ gap: SIZE.rowGap }}>
        <Campo label={T.cual} placeholder={T.busca} value={escrito} onChangeText={setEscrito} autoCapitalize="none" editable={editable} />
        <View accessibilityRole="radiogroup" accessibilityLabel={T.cual} style={fila}>
          {hay.map((p) => (
            <Ficha key={p.id} texto={p.nombre} on={p.id === platillo?.id} disabled={!editable} onPress={() => listo({ platillo: p.id, tamano: null })} />
          ))}
          <Ficha texto={T.ninguno} on={suyo === null} disabled={!editable} onPress={() => listo(null)} />
        </View>
        {hay.length === 0 && <Text style={quieto}>{T.noEsta}</Text>}
      </View>
    );
  }
  if (platillo === undefined || suyo === null) return line.name.trim() === '' ? null : <Enlace texto={T.pregunta} onPress={() => editable && setEligiendo(true)} />;
  return (
    <View>
      <Text style={quieto}>{T.bajan(platillo.nombre)}</Text>
      {platillo.tamanos.length > 0 && (
        <View style={{ gap: SIZE.rowGap, paddingTop: SIZE.rowGap }}>
          <Text style={quieto}>{T.tamano}</Text>
          <View accessibilityRole="radiogroup" accessibilityLabel={T.tamano} style={fila}>
            {platillo.tamanos.map((z) => (
              <Ficha key={z.id} texto={z.nombre} on={z.id === suyo.tamano} disabled={!editable} onPress={() => onChange({ platillo: platillo.id, tamano: z.id === suyo.tamano ? null : z.id })} />
            ))}
          </View>
        </View>
      )}
      <Enlace texto={T.cambiar} ayuda={`${T.cambiar}: ${platillo.nombre}`} onPress={() => editable && setEligiendo(true)} />
    </View>
  );
}
