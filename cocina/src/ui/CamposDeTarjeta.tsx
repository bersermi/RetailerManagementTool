import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';

import { CONDICION_MAX, PREMIO_MAX } from '@/api/tarjeta';
import { tarjetaIntacta, type tarjetaPropuesta } from '@/lib/propuestas';
import { previaDe, textoDeDias, type Borrador } from '@/lib/tarjeta';
import { ES } from '@/strings';
import { PALETTE, SIZE } from '@/theme/palette';
import { Campo } from '@/ui/Campo';
import { FilaDeRueda } from '@/ui/FilaDeRueda';
import { HojaDias } from '@/ui/HojaDias';
import { HojaAlDia, HojaPlazo, HojaSellos } from '@/ui/HojasDeTarjeta';
import { Propuesta } from '@/ui/Propuesta';
import { Text } from '@/ui/Texto';

// ============================================================================
// WHAT HER CARD ASKS, and the sheets its rows open: *Tu tarjeta de lealtad*'s
// (`(cocina)/preparar-tarjeta`), and a computer's sign-up's beside her kitchen's
// (`@/ui/CocinaNueva`, card wera-mx/pendientes#59). The draft is the screen's.
// ============================================================================

type Hoja =
  | { readonly cual: 'sellos' | 'alDia' | 'plazo' }
  | { readonly cual: 'escribir'; readonly inicial: number | null; readonly desdePrimero: boolean };

export function CamposDeTarjeta({
  borrador,
  propuesta,
  onCambio,
}: {
  borrador: Borrador;
  /** Her trade's proposal, the first time; `null` once she has a card. */
  propuesta: ReturnType<typeof tarjetaPropuesta> | null;
  onCambio: (parte: Partial<Borrador>) => void;
}) {
  const [hoja, setHoja] = useState<Hoja | null>(null);
  const [enfocarCondicion, setEnfocarCondicion] = useState(false);
  // ⚠️ One function for the sheets' life: `HojaRueda` asks its driver to leave through it (`10.9o`).
  const cerrarHoja = useCallback(() => setHoja(null), []);

  return (
    <>
      {propuesta !== null && tarjetaIntacta(borrador) && (
        <Propuesta
          texto={ES.propuesta.tarjeta(propuesta.sellos ?? 0, propuesta.premio, textoDeDias(propuesta.dias ?? 0))}
          onUsar={() => onCambio(propuesta)}
        />
      )}
      <View style={{ gap: 4 }}>
        <Campo
          label={ES.prepararTarjeta.premio}
          placeholder={ES.prepararTarjeta.premioEjemplo}
          value={borrador.premio}
          maxLength={PREMIO_MAX}
          autoCapitalize="sentences"
          autoComplete="off"
          onChangeText={(premio) => onCambio({ premio })}
        />
        <Text style={{ alignSelf: 'flex-end', fontSize: SIZE.smallSize - 1, color: PALETTE.tintaApagada }}>
          {ES.prepararTarjeta.cuenta(borrador.premio.length, PREMIO_MAX)}
        </Text>
      </View>
      <FilaDeRueda
        titulo={ES.prepararTarjeta.sellos}
        valor={borrador.sellos === null ? ES.prepararTarjeta.elige : ES.prepararTarjeta.sellosN(borrador.sellos)}
        falta={borrador.sellos === null}
        onPress={() => setHoja({ cual: 'sellos' })}
      />
      <FilaDeRueda titulo={ES.prepararTarjeta.alDia} valor={ES.prepararTarjeta.alDiaN(borrador.alDia)} onPress={() => setHoja({ cual: 'alDia' })} />
      <FilaDeRueda
        titulo={ES.prepararTarjeta.dias}
        valor={borrador.dias === null ? ES.prepararTarjeta.elige : textoDeDias(borrador.dias)}
        nota={borrador.dias === null || borrador.dias === 0 ? null : borrador.desdePrimero ? ES.prepararTarjeta.delPrimero : ES.prepararTarjeta.delUltimo}
        falta={borrador.dias === null}
        onPress={() => setHoja({ cual: 'plazo' })}
      />
      {borrador.condicion === null ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={ES.prepararTarjeta.agregarCondicion}
          onPress={() => {
            setEnfocarCondicion(true);
            onCambio({ condicion: '' });
          }}
          hitSlop={SIZE.rowGap}
          style={{ alignSelf: 'flex-start', minHeight: SIZE.tapTarget - 8, justifyContent: 'center' }}
        >
          <Text style={{ fontSize: SIZE.smallSize + 1, fontWeight: '600', color: PALETTE.accion }}>{ES.prepararTarjeta.agregarCondicion}</Text>
        </Pressable>
      ) : (
        <View style={{ gap: 4 }}>
          <Campo
            label={ES.prepararTarjeta.condicion}
            accion={{ etiqueta: ES.prepararTarjeta.quitar, onPress: () => onCambio({ condicion: null }) }}
            placeholder={ES.prepararTarjeta.condicionEjemplo}
            value={borrador.condicion}
            maxLength={CONDICION_MAX}
            autoCapitalize="sentences"
            autoComplete="off"
            autoFocus={enfocarCondicion}
            onChangeText={(condicion) => onCambio({ condicion })}
          />
          <Text style={{ alignSelf: 'flex-end', fontSize: SIZE.smallSize - 1, color: PALETTE.tintaApagada }}>
            {ES.prepararTarjeta.cuenta(borrador.condicion.length, CONDICION_MAX)}
          </Text>
        </View>
      )}
      {hoja?.cual === 'sellos' && (
        <HojaSellos
          sellos={borrador.sellos}
          alDia={borrador.alDia}
          premio={previaDe(borrador).premio}
          onCerrar={cerrarHoja}
          onListo={(sellos) => {
            setHoja(null);
            onCambio({ sellos });
          }}
        />
      )}
      {hoja?.cual === 'alDia' && (
        <HojaAlDia
          alDia={borrador.alDia}
          sellos={borrador.sellos}
          onCerrar={cerrarHoja}
          onListo={(alDia) => {
            setHoja(null);
            onCambio({ alDia });
          }}
        />
      )}
      {hoja?.cual === 'plazo' && (
        <HojaPlazo
          dias={borrador.dias}
          desdePrimero={borrador.desdePrimero}
          onCerrar={cerrarHoja}
          onListo={(dias, desdePrimero) => {
            setHoja(null);
            onCambio({ dias, desdePrimero });
          }}
          onEscribir={(inicial, desdePrimero) => setHoja({ cual: 'escribir', inicial, desdePrimero })}
        />
      )}
      {hoja?.cual === 'escribir' && (
        <HojaDias
          inicial={hoja.inicial}
          desdePrimero={hoja.desdePrimero}
          onCerrar={cerrarHoja}
          onListo={(dias) => {
            setHoja(null);
            onCambio({ dias, desdePrimero: hoja.desdePrimero });
          }}
        />
      )}
    </>
  );
}
