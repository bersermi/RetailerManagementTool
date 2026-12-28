import { router } from 'expo-router';
import { View } from 'react-native';

import { juntasDe, type Caja } from '@/api/caja';
import { useJuntarCajas } from '@/api/hooks';
import { juntaTexto, parejaTexto, seSepara } from '@/lib/caja';
import { useNota } from '@/lib/NotaProvider';
import { momentOf } from '@/lib/ventana';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { PALETTE, SIZE } from '@/theme/palette';
import { Enlace } from '@/ui/Paso';
import { Text } from '@/ui/Texto';

// ============================================================================
// TWO TILLS THAT WERE ONE DRAWER, in *Caja* and in *Ventas y cortes*: asked where two may be, and said on the one they are
// once joined. Card 211 of the board, on `0147`; they are joined in `app/(cocina)/juntar-cajas`.
// ⚠️ Its callers draw neither the question nor *Separar* to who may not see what there should be: the database refuses her.
// NO CHECK CAN SEE THIS (ADR-035 §2.11); its rules are `@/lib/caja`'s.
// ============================================================================

type Pareja = readonly [Caja, Caja];

/** A door for each two. With one pair it is a question; with more, each says whose. */
export function PuertasParaJuntar({ parejas, ahora }: { parejas: readonly Pareja[]; ahora: Date }) {
  return parejas.map((dos) => (
    <Enlace
      key={`${dos[0].id}:${dos[1].id}`}
      texto={parejas.length === 1 ? ES.caja.mismoCajon : ES.caja.mismoCajonDe(parejaTexto(dos, ahora))}
      onPress={() => router.push({ pathname: '/juntar-cajas', params: { una: dos[0].id, otra: dos[1].id } })}
    />
  ));
}

/** Two of which one is closed already: nothing else on the screen says it. */
export function PudieronSerUna({ parejas, ahora }: { parejas: readonly Pareja[]; ahora: Date }) {
  if (parejas.length === 0) return null;
  return (
    <View style={{ padding: SIZE.space, paddingBottom: SIZE.rowGap, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
      <Text style={{ fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta }}>{ES.caja.fueronALaVez(parejas.map((p) => parejaTexto(p, ahora)).join('; '))}</Text>
      <PuertasParaJuntar parejas={parejas} ahora={ahora} />
    </View>
  );
}

/** What it was joined with, by whom and when; and a way back, while there is one. `yaDicho`: the sheet over it says it already. */
export function EsDeDos({ kitchenId, caja, puede, ahora, yaDicho = false }: { kitchenId: string | null; caja: Caja; puede: boolean; ahora: Date; yaDicho?: boolean }) {
  const { separar, busy } = useJuntarCajas(kitchenId);
  const { avisar } = useNota();
  if (juntasDe(caja).length === 0) return null;
  const ultima = puede ? seSepara(caja) : null;
  async function aparte(junta: string) {
    const fallo = await separar(junta);
    avisar(fallo === null ? ES.caja.juntar.separadas : ES.caja.juntar.noSeparadas(fallo));
  }
  return (
    <View>
      {!yaDicho && juntasDe(caja).map((j) => (
        <Text key={j.id} style={{ fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tinta }}>
          {juntaTexto(j, (en) => momentOf(en, ahora)).join(' ')}
        </Text>
      ))}
      {ultima !== null && <Enlace texto={busy ? ES.caja.juntar.separando : ES.caja.juntar.separar} onPress={() => void (busy ? undefined : aparte(ultima.id))} />}
    </View>
  );
}
