// ============================================================================
// THE SHOP'S COMPUTERS, IN *TU EQUIPO* (`0139`, card wera-mx/pendientes#50): the ones open now,
// apart from the people, and the page that opens another with the number it shows. An Encargado
// or the Dueño; the list is hidden with the roster, and the database refuses anyone else.
// ============================================================================

import { useState } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';

import { groupedNumber, onlyDigits, openerOf, type CounterRow } from '@/api/counter';
import { useCounterDoor, useCounters, useLocations } from '@/api/hooks';
import { formatMoment } from '@/format/date';
import { ES } from '@/strings';
import { useDensity } from '@/theme/DensityProvider';
import { ESQUINA, LETRA_ENORME } from '@/theme/density';
import { PALETTE } from '@/theme/palette';
import { BotonLleno } from '@/ui/BotonLleno';
import { Campo } from '@/ui/Campo';
import { Texto as Text } from '@/ui/Texto';

const WORDS = ES.members.computadoras;

/** ⚠️ `onCerrar` asks first: the question covers the whole sheet, so the sheet draws it. */
export function Computadoras({ onAbrir, onCerrar }: { onAbrir: () => void; onCerrar: (id: string) => void }) {
  const { scale } = useDensity();
  const abiertas = useCounters(true);
  return (
    <View style={{ gap: scale.rowGap }}>
      <Text style={{ fontSize: scale.bodySize, fontWeight: '600', color: PALETTE.tintaApagada }}>{WORDS.section}</Text>
      <View style={{ backgroundColor: PALETTE.superficie, borderRadius: ESQUINA.hoja, paddingHorizontal: scale.space }}>
        {abiertas.map((one) => (
          <Abierta key={one.id} one={one} onCerrar={() => onCerrar(one.id)} />
        ))}
        <Pressable accessibilityRole="button" onPress={onAbrir} style={{ minHeight: scale.tapTarget, justifyContent: 'center' }}>
          <Text style={{ fontSize: scale.bodySize, fontWeight: '700', color: PALETTE.accion }}>{`+ ${WORDS.abrir}`}</Text>
        </Pressable>
      </View>
    </View>
  );
}

function Abierta({ one, onCerrar }: { one: CounterRow; onCerrar: () => void }) {
  const { scale } = useDensity();
  // Past this, a word does not fit beside *Cerrar* and would break in the middle: the button goes under.
  const letraEnorme = useWindowDimensions().fontScale > LETRA_ENORME;
  const abrio = formatMoment(one.opened_at);
  const vendio = formatMoment(one.last_used_at);
  const chico = { fontSize: scale.smallSize, color: PALETTE.tintaApagada } as const;
  return (
    <View
      style={{
        flexDirection: letraEnorme ? 'column' : 'row',
        alignItems: letraEnorme ? 'stretch' : 'center',
        gap: letraEnorme ? 0 : scale.space,
        paddingVertical: scale.rowGap,
        borderBottomWidth: 1,
        borderBottomColor: PALETTE.linea,
      }}
    >
      <View style={{ flex: letraEnorme ? undefined : 1, gap: scale.rowGap / 4 }}>
        <Text style={{ fontSize: scale.bodySize, fontWeight: '600', color: PALETTE.tinta }}>{ES.computadora.mostrador.nombre}</Text>
        {abrio === null ? null : <Text style={chico}>{WORDS.abrio(openerOf(one.opened_by), abrio.dia, abrio.hora)}</Text>}
        <Text style={chico}>{vendio === null ? WORDS.sinVentas : WORDS.vendio(vendio.dia, vendio.hora)}</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${WORDS.cerrar}. ${ES.computadora.mostrador.nombre}`}
        onPress={onCerrar}
        style={{ minHeight: scale.tapTarget, minWidth: scale.tapTarget, alignItems: letraEnorme ? 'flex-start' : 'flex-end', justifyContent: 'center' }}
      >
        <Text style={{ fontSize: scale.bodySize, fontWeight: '700', color: PALETTE.error }}>{WORDS.cerrar}</Text>
      </Pressable>
    </View>
  );
}

/** The page *Abrir una computadora*. ⚠️ A shop has one store today; with more, it opens at the first. */
export function AbrirComputadora({ onAbierta }: { onAbierta: () => void }) {
  const { scale } = useDensity();
  const { options } = useLocations();
  const { open, busy } = useCounterDoor();
  const [typed, setTyped] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const store = options[0]?.id;
  const ready = typed.length === 6 && store !== undefined;

  async function abrir() {
    if (!ready || busy) return;
    setProblem(null);
    const failed = await open(store, typed);
    if (failed === null) onAbierta();
    else setProblem(failed);
  }

  return (
    <View style={{ backgroundColor: PALETTE.superficie, borderRadius: ESQUINA.hoja, padding: scale.space, gap: scale.space }}>
      <Campo
        cifra
        label={WORDS.numero}
        value={groupedNumber(typed)}
        onChangeText={(text) => {
          setTyped(onlyDigits(text));
          setProblem(null);
        }}
        keyboardType="number-pad"
        returnKeyType="done"
        onSubmitEditing={() => void abrir()}
        editable={!busy}
        autoFocus
      />
      <Text style={{ fontSize: scale.bodySize, color: PALETTE.tintaApagada }}>{WORDS.podra}</Text>
      {problem === null ? null : (
        <Text style={{ fontSize: scale.bodySize, fontWeight: '600', color: PALETTE.error }}>{problem}</Text>
      )}
      <BotonLleno variante="principal" label={WORDS.boton} busy={busy} off={!ready} onPress={() => void abrir()} />
    </View>
  );
}
