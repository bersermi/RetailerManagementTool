import { useState } from 'react';
import { Pressable, View } from 'react-native';

import {
  AL_DIA,
  PLAZO_SUGERIDO,
  SELLOS,
  SELLOS_SUGERIDOS,
  diasParaCompletar,
  ejemploDeDias,
  enFrase,
  plazosCon,
  textoDeDias,
} from '@/lib/tarjeta';
import { ES } from '@/strings';
import { PALETTE, SIZE } from '@/theme/palette';
import { ESQUINA } from '@/theme/density';
import { HojaRueda } from '@/ui/HojaRueda';
import { Rueda, Ruedas } from '@/ui/Rueda';
import { Text } from '@/ui/Texto';

// ============================================================================
// THE CARD'S THREE WHEELS — how many stamps, how many a day, and when they are erased (counted from her last stamp or
// her first). Plan task `10.9o`, the owner's rulings of 2026-12-12, as the approved page draws them
// (https://claude.ai/artifact/Kv8evieWUqSFyb48HULx3w, version 3). Under each, what the choice does, said as it turns.
// ⚠️ OPENING ONE CHOOSES NOTHING (G34): where she has chosen none the wheel starts on a hint, and only *Listo* takes it.
// ============================================================================

/** *¿Cuántos sellos?* — 4 to 12. */
export function HojaSellos({
  sellos,
  alDia,
  premio,
  onCerrar,
  onListo,
}: {
  sellos: number | null;
  alDia: number;
  premio: string;
  onCerrar: () => void;
  onListo: (sellos: number) => void;
}) {
  const [i, setI] = useState(() => SELLOS.indexOf(sellos ?? SELLOS_SUGERIDOS));
  const R = ES.prepararTarjeta.rueda;
  const junta = R.junta(SELLOS[i]);
  return (
    <HojaRueda
      titulo={ES.prepararTarjeta.sellos}
      onCerrar={onCerrar}
      onListo={() => onListo(SELLOS[i])}
      vivo={{
        linea: (
          <>
            {junta.antes}
            <Text style={{ fontWeight: '700' }}>{junta.cuanto}</Text>
            {R.yTeDan(enFrase(premio))}
          </>
        ),
        nota: R.tarda(diasParaCompletar(SELLOS[i], alDia), alDia),
      }}
    >
      <Ruedas>
        <Rueda etiqueta={ES.prepararTarjeta.sellos} opciones={SELLOS.map((n) => ({ texto: String(n) }))} indice={i} onCambio={setI} />
      </Ruedas>
    </HojaRueda>
  );
}

/** *¿Cuántos puede juntar al día?* — 1 to 12, or no limit. */
export function HojaAlDia({
  alDia,
  sellos,
  onCerrar,
  onListo,
}: {
  alDia: number;
  sellos: number | null;
  onCerrar: () => void;
  onListo: (alDia: number) => void;
}) {
  const [i, setI] = useState(() => AL_DIA.indexOf(alDia));
  const de = sellos ?? SELLOS_SUGERIDOS;
  return (
    <HojaRueda
      titulo={ES.prepararTarjeta.alDia}
      onCerrar={onCerrar}
      onListo={() => onListo(AL_DIA[i])}
      vivo={{
        linea: <Text style={{ fontWeight: '700' }}>{ES.condiciones.alDia(AL_DIA[i])}</Text>,
        // Said of her stamps only once she chose them: 8 is the wheel's hint, not hers.
        nota: sellos === null ? null : ES.prepararTarjeta.rueda.completa(de, diasParaCompletar(de, AL_DIA[i])),
      }}
    >
      <Ruedas>
        <Rueda etiqueta={ES.prepararTarjeta.alDia} opciones={AL_DIA.map((n) => ({ texto: ES.prepararTarjeta.alDiaN(n) }))} indice={i} onCambio={setI} />
      </Ruedas>
    </HojaRueda>
  );
}

/** *¿Cuándo se borran sus sellos?* — from her last stamp or her first; the days on the wheel, or typed (`@/ui/HojaDias`). */
export function HojaPlazo({
  dias,
  desdePrimero,
  onCerrar,
  onListo,
  onEscribir,
}: {
  dias: number | null;
  desdePrimero: boolean;
  onCerrar: () => void;
  onListo: (dias: number, desdePrimero: boolean) => void;
  onEscribir: (dias: number | null, desdePrimero: boolean) => void;
}) {
  const [plazos] = useState(() => plazosCon(dias));
  const [i, setI] = useState(() => plazos.indexOf(dias ?? PLAZO_SUGERIDO));
  const [primero, setPrimero] = useState(desdePrimero);
  const plazo = plazos[i];
  const nunca = plazo === 0;
  const vivo = nunca ? null : ES.prepararTarjeta.hojaDias.vivo(plazo, primero);
  return (
    <HojaRueda
      titulo={ES.prepararTarjeta.dias}
      onCerrar={onCerrar}
      onListo={() => onListo(plazo, !nunca && primero)}
      arriba={
        <View accessibilityRole="radiogroup" accessibilityLabel={ES.prepararTarjeta.desdeCuando} style={{ flexDirection: 'row', gap: SIZE.rowGap }}>
          <Desde texto={ES.prepararTarjeta.desdeUltimo} on={!nunca && !primero} disabled={nunca} onPress={() => setPrimero(false)} />
          <Desde texto={ES.prepararTarjeta.desdePrimero} on={!nunca && primero} disabled={nunca} onPress={() => setPrimero(true)} />
        </View>
      }
      vivo={
        vivo === null
          ? { linea: ES.prepararTarjeta.rueda.nunca, nota: null }
          : {
              linea: (
                <>
                  {vivo.antes}
                  <Text style={{ fontWeight: '700' }}>{vivo.cuanto}</Text>
                  {vivo.despues}
                </>
              ),
              nota: ejemploDeDias(plazo, primero, new Date()),
            }
      }
      pie={{ texto: ES.prepararTarjeta.rueda.escribir, onPress: () => onEscribir(nunca ? null : plazo, !nunca && primero) }}
    >
      <Ruedas>
        <Rueda etiqueta={ES.prepararTarjeta.dias} opciones={plazos.map((d) => ({ texto: textoDeDias(d) }))} indice={i} onCambio={setI} />
      </Ruedas>
    </HojaRueda>
  );
}

/** One of the two ways of counting. */
function Desde({ texto, on, disabled, onPress }: { texto: string; on: boolean; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={texto}
      accessibilityState={{ checked: on, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        minHeight: SIZE.tapTarget - 4,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 6,
        paddingVertical: 4,
        borderRadius: ESQUINA.boton,
        borderWidth: on ? 1.5 : 1,
        borderColor: on ? PALETTE.accion : PALETTE.linea,
        backgroundColor: on || pressed ? PALETTE.accionSuave : PALETTE.superficie,
        opacity: disabled ? 0.5 : 1,
      })}
    >
      <Text style={{ fontSize: SIZE.smallSize + 1, textAlign: 'center', fontWeight: on ? '700' : '600', color: on ? PALETTE.accion : PALETTE.tinta }}>{texto}</Text>
    </Pressable>
  );
}
