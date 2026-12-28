// ============================================================================
// WHAT A NEW SHOP WILL OPEN WITH, beside its name and its giro (card wera-mx/pendientes#62): Wera's catalogue
// for what she sells, each product to leave out with one tap. ⚠️ Only a computer draws it: on a phone
// there is no list here (the owner's ruling of 2026-10-14), and *Agregar del catálogo* has it.
// ============================================================================

import { SectionList, View } from 'react-native';

import type { FamilyGroup } from '@/api/starterCatalog';
import { ES } from '@/strings';
import { useDensity } from '@/theme/DensityProvider';
import { letraTitulo } from '@/theme/letra';
import { PALETTE } from '@/theme/palette';
import { Casilla } from '@/ui/Casilla';
import { Rotulo } from '@/ui/Rotulo';
import { Texto as Text } from '@/ui/Texto';
import { Vacio } from '@/ui/Vacio';

export function TusProductos({
  grupos,
  quitados,
  onToggle,
}: {
  grupos: readonly FamilyGroup[];
  quitados: ReadonlySet<string>;
  onToggle: (code: string) => void;
}) {
  const { scale } = useDensity();
  return (
    <View style={{ flex: 1, margin: scale.space * 2, padding: scale.space, gap: scale.rowGap, backgroundColor: PALETTE.superficie }}>
      <Text style={{ ...letraTitulo(scale), color: PALETTE.tinta }}>{ES.inicioAncho.tusProductos}</Text>
      {grupos.length === 0 ? (
        <Vacio line={ES.inicioAncho.eligeGiro} />
      ) : (
        <>
          <Text style={{ fontSize: scale.smallSize, color: PALETTE.tintaApagada }}>{ES.inicioAncho.tusProductosTexto}</Text>
          <SectionList
            style={{ flex: 1 }}
            sections={grupos.map((grupo) => ({ key: grupo.code, title: grupo.name, data: [...grupo.products] }))}
            extraData={quitados}
            keyExtractor={(product) => product.code}
            stickySectionHeadersEnabled={false}
            renderSectionHeader={({ section }) => (
              <View style={{ paddingTop: scale.space }}>
                <Rotulo text={`${section.title} · ${ES.starter.count(section.data.length)}`} />
              </View>
            )}
            renderItem={({ item }) => (
              <Casilla ticked={!quitados.has(item.code)} onToggle={() => onToggle(item.code)} label={item.name}>
                <Text style={{ flex: 1, fontSize: scale.bodySize, color: quitados.has(item.code) ? PALETTE.tintaApagada : PALETTE.tinta }}>{item.name}</Text>
              </Casilla>
            )}
          />
        </>
      )}
    </View>
  );
}
