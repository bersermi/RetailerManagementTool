import { TextInput, View } from 'react-native';

import type { LineDraft } from '@/api/listing';
import type { Grupo } from '@/api/platillos';
import { conOpcion, eligeDe, sonMasQue, type Elige } from '@/lib/guisados';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { PALETTE, SIZE } from '@/theme/palette';
import { useLetraGrande } from '@/theme/useLetraGrande';
import { Casilla } from '@/ui/Casilla';
import { Ficha } from '@/ui/Ficha';
import { Text } from '@/ui/Texto';

// ============================================================================
// *¿ELIGEN ALGO AL APARTAR?* — on one dish of her offer. Card 133 of the board: *No* until she touches it, or one of
// the lists of her menu; then its options, each ticked off or given how many there are. A box left empty is *los que
// haya*: the count is an extra, never a question. Every rule is `@/lib/guisados`'.
// ============================================================================

export function EligeGuisado({
  line,
  listas,
  hoy,
  editable,
  onChange,
}: {
  line: LineDraft;
  /** The lists of her menu she may ask from. */
  listas: readonly Grupo[];
  /** Today at her kitchen, `YYYY-MM-DD`. */
  hoy: string;
  editable: boolean;
  onChange: (elige: Elige | null) => void;
}) {
  const T = ES.guisados;
  const grande = useLetraGrande();
  const elige = line.elige ?? null;
  if (line.surprise || (listas.length === 0 && elige === null)) return null;
  const suelta = elige !== null && !listas.some((g) => g.id === elige.lista);
  return (
    <View style={{ gap: SIZE.rowGap }}>
      <Text style={{ fontSize: SIZE.smallSize, fontWeight: '600', color: PALETTE.tintaApagada }}>{T.pregunta}</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={T.pregunta} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap }}>
        <Ficha texto={T.no} on={elige === null} disabled={!editable} onPress={() => onChange(null)} />
        {suelta && <Ficha texto={elige.pregunta} on disabled={!editable} onPress={() => {}} />}
        {listas.map((g) => (
          <Ficha
            key={g.id}
            texto={g.nombre}
            on={elige?.lista === g.id}
            disabled={!editable}
            onPress={() => elige?.lista !== g.id && onChange(eligeDe(g, hoy))}
          />
        ))}
      </View>
      {elige !== null && (
        <>
          {elige.opciones.map((o, i) => (
            <View key={`${o.id ?? ''}${o.nombre}`}>
              <View style={{ flexDirection: grande ? 'column' : 'row', alignItems: grande ? 'stretch' : 'center', gap: SIZE.rowGap }}>
                <View style={{ flex: grande ? undefined : 1 }}>
                  <Casilla ticked={o.va} label={o.aviso === null ? o.nombre : `${o.nombre}. ${T.aviso[o.aviso]}`} disabled={!editable} onToggle={() => onChange(conOpcion(elige, i, { va: !o.va }))}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: SIZE.bodySize, color: PALETTE.tinta }}>{o.nombre}</Text>
                      {o.aviso !== null && <Text style={{ fontSize: SIZE.smallSize, color: PALETTE.tintaApagada }}>{T.aviso[o.aviso]}</Text>}
                    </View>
                  </Casilla>
                </View>
                {o.va && (
                  <TextInput
                    accessibilityLabel={T.cuantosDe(o.nombre)}
                    value={o.cuantos}
                    onChangeText={(cuantos) => onChange(conOpcion(elige, i, { cuantos }))}
                    placeholder={T.losQueHaya}
                    placeholderTextColor={PALETTE.tintaApagada}
                    keyboardType="number-pad"
                    inputAccessoryViewButtonLabel={ES.publicar.listo}
                    maxLength={3}
                    editable={editable}
                    style={{
                      width: grande ? undefined : 116,
                      minHeight: SIZE.tapTarget,
                      paddingHorizontal: SIZE.rowGap,
                      fontSize: SIZE.bodySize - 1,
                      textAlign: 'center',
                      borderWidth: 1,
                      borderColor: PALETTE.linea,
                      borderRadius: ESQUINA.campo,
                      backgroundColor: PALETTE.superficie,
                      color: PALETTE.tinta,
                    }}
                  />
                )}
              </View>
              <DeMas platos={sonMasQue(line, o)} />
            </View>
          ))}
          <Text style={{ fontSize: SIZE.smallSize, color: PALETTE.tintaApagada }}>{T.nota}</Text>
        </>
      )}
    </View>
  );
}

function DeMas({ platos }: { platos: number | null }) {
  if (platos === null) return null;
  return (
    <Text accessibilityLiveRegion="polite" style={{ fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.marca }}>
      {ES.guisados.sonMas(platos)}
    </Text>
  );
}
