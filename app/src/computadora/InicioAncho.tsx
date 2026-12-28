// ============================================================================
// INICIO ON A COMPUTER, in two sides (card wera-mx/pendientes#62, the page the owner approved on 2026-12-25).
// Which band stands where is `enDosLados`'s; the bands are the phone's own, drawn by `index.tsx`.
// ============================================================================

import { router, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import type { Role } from '@/api/members';
import { MAS_RAPIDO, enDosLados, veTodoElInicio, type InicioBlock } from '@/navigation/inicio';
import { ES } from '@/strings';
import { useDensity } from '@/theme/DensityProvider';
import { ESQUINA } from '@/theme/density';
import { PALETTE } from '@/theme/palette';
import { LADO_DE_INICIO } from '@/theme/ventana';
import { Icono } from '@/ui/Icono';
import { Rotulo } from '@/ui/Rotulo';
import { Texto as Text } from '@/ui/Texto';

export function InicioAncho({ role, bloque }: { role: Role | null; bloque: (block: InicioBlock) => ReactNode }) {
  const { scale } = useDensity();
  const { izquierda, derecha } = enDosLados(role);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: scale.space }}>
      <View style={{ flex: 1, gap: scale.space }}>
        {izquierda.filter((block) => block !== 'mas').map(bloque)}
        {veTodoElInicio(role) ? <MasRapido /> : null}
        {bloque('mas')}
      </View>
      <View style={{ width: LADO_DE_INICIO, gap: scale.space }}>{derecha.map(bloque)}</View>
    </View>
  );
}

function MasRapido() {
  const { scale } = useDensity();
  return (
    <View style={{ gap: scale.rowGap }}>
      <Rotulo text={ES.inicioAncho.rapido} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: scale.rowGap }}>
        {MAS_RAPIDO.map(({ key, icon, route }) => (
          <Pressable
            key={key}
            accessibilityRole="button"
            onPress={() => router.push(route as Href)}
            style={{
              flexGrow: 1,
              flexBasis: scale.space * 15,
              flexDirection: 'row',
              alignItems: 'center',
              gap: scale.space,
              padding: scale.space,
              borderRadius: ESQUINA.hoja,
              backgroundColor: PALETTE.superficie,
            }}
          >
            <Icono name={icon} size={scale.iconSize} color={PALETTE.marca} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: scale.bodySize, fontWeight: '700', color: PALETTE.tinta }}>{ES.inicioAncho.puertas[key].titulo}</Text>
              <Text style={{ fontSize: scale.smallSize, color: PALETTE.tintaApagada }}>{ES.inicioAncho.puertas[key].texto}</Text>
            </View>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
