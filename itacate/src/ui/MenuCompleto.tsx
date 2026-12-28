import { useState } from 'react';
import { Keyboard, Pressable, ScrollView, SectionList, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { MenuDePlatillos } from '@/api/platillos';
import { CON_BUSCADOR, buscarEn, gruposDe, seccionesDe } from '@/lib/platillos';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { PALETTE, SIZE } from '@/theme/palette';
import { FilaDelMenu } from '@/ui/FilaDelMenu';
import { Icono } from '@/ui/Icono';

// ============================================================================
// THE WHOLE MENU OF A KITCHEN, under the bar its route draws. Card 132 of the board: her categories to go
// straight to one, a search, and every dish (`@/ui/FilaDelMenu`).
//
// ⚠️ A LIST THAT DRAWS WHAT IS NEAR (`SectionList`), because a menu may hold four hundred dishes with their
// photos. ⚠️ THE CATEGORIES CUT THE LIST, they do not scroll it: on a slow phone a jump to a row nobody has
// measured lands somewhere else. Typing searches the whole menu, whatever category was picked.
// Wera Cocina draws this same part (`cocina/src/vecinos/ui/MenuCompleto.tsx`). NO CHECK CAN SEE THIS SCREEN
// (ADR-035 §2.11).
// ============================================================================

export function MenuCompleto({ cocinaId, menu }: { cocinaId: string; menu: MenuDePlatillos }) {
  const insets = useSafeAreaInsets();
  const [busca, setBusca] = useState('');
  const [categoria, setCategoria] = useState<string | null>(null);
  const [abierto, setAbierto] = useState<string | null>(null);

  const todas = seccionesDe(menu);
  const buscando = busca.trim() !== '';
  // A category picked and since taken off her menu is the whole menu again, never an empty screen.
  const elegida = todas.some((s) => s.id === categoria) ? categoria : null;
  const secciones = buscando ? buscarEn(menu, busca) : todas.filter((s) => elegida === null || s.id === elegida);
  const conTitulo = todas.filter((s) => s.titulo !== null);

  return (
    <SectionList
      style={{ flex: 1 }}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      stickySectionHeadersEnabled={false}
      contentContainerStyle={{ paddingHorizontal: SIZE.space * 1.5, paddingBottom: insets.bottom + SIZE.space * 3 }}
      sections={secciones.map((s) => ({ key: s.id, titulo: s.titulo, data: s.platillos }))}
      keyExtractor={(p) => p.id}
      extraData={abierto}
      ListHeaderComponent={
        <View style={{ gap: SIZE.space, paddingTop: SIZE.rowGap }}>
          <Text style={{ fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada }}>{ES.pagina.menuParaLeer}</Text>
          {menu.platillos.length >= CON_BUSCADOR && (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: SIZE.rowGap,
                paddingLeft: SIZE.space,
                minHeight: SIZE.tapTarget,
                borderRadius: ESQUINA.campo,
                borderWidth: 1,
                borderColor: PALETTE.linea,
                backgroundColor: PALETTE.superficie,
              }}
            >
              <Icono name="magnify" size={SIZE.iconSize} color={PALETTE.tintaApagada} />
              <TextInput
                value={busca}
                onChangeText={setBusca}
                placeholder={ES.pagina.menuBuscar}
                placeholderTextColor={PALETTE.tintaApagada}
                accessibilityLabel={ES.pagina.menuBuscar}
                autoCorrect={false}
                autoCapitalize="none"
                returnKeyType="done"
                onSubmitEditing={() => Keyboard.dismiss()}
                style={{ flex: 1, minHeight: SIZE.tapTarget, fontSize: SIZE.bodySize, color: PALETTE.tinta }}
              />
              {busca !== '' && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={ES.pagina.menuBorrar}
                  onPress={() => setBusca('')}
                  style={{ width: SIZE.tapTarget, height: SIZE.tapTarget, alignItems: 'center', justifyContent: 'center' }}
                >
                  <Icono name="close" size={SIZE.iconSize - 4} color={PALETTE.tintaApagada} />
                </Pressable>
              )}
            </View>
          )}
          {!buscando && conTitulo.length > 1 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: SIZE.rowGap }}>
              <Ficha texto={ES.pagina.menuTodo} elegida={elegida === null} onPress={() => setCategoria(null)} />
              {conTitulo.map((s) => (
                <Ficha key={s.id} texto={s.titulo ?? ''} elegida={elegida === s.id} onPress={() => setCategoria(s.id)} />
              ))}
            </ScrollView>
          )}
          {buscando && secciones.length === 0 && (
            <Text style={{ paddingVertical: SIZE.space, fontSize: SIZE.bodySize, color: PALETTE.tintaApagada }}>{ES.pagina.menuNada(busca.trim())}</Text>
          )}
        </View>
      }
      renderSectionHeader={({ section }) =>
        section.titulo === null ? (
          <View style={{ height: SIZE.space }} />
        ) : (
          <Text accessibilityRole="header" style={{ marginTop: SIZE.space * 1.5, marginBottom: SIZE.rowGap, fontSize: SIZE.bodySize, fontWeight: '700', color: PALETTE.marca }}>
            {section.titulo}
          </Text>
        )
      }
      renderItem={({ item, index, section }) => {
        const ultimo = index === section.data.length - 1;
        return (
          <View
            style={{
              paddingHorizontal: SIZE.space,
              backgroundColor: PALETTE.superficie,
              ...(index === 0 && { borderTopLeftRadius: ESQUINA.hoja, borderTopRightRadius: ESQUINA.hoja }),
              ...(ultimo && { borderBottomLeftRadius: ESQUINA.hoja, borderBottomRightRadius: ESQUINA.hoja }),
            }}
          >
            <FilaDelMenu
              cocinaId={cocinaId}
              platillo={item}
              grupos={gruposDe(menu, item)}
              abierto={abierto === item.id}
              onAlternar={() => setAbierto((antes) => (antes === item.id ? null : item.id))}
              primero={index === 0}
            />
          </View>
        );
      }}
    />
  );
}

function Ficha({ texto, elegida, onPress }: { texto: string; elegida: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: elegida }}
      onPress={onPress}
      style={{
        minHeight: SIZE.tapTarget - SIZE.rowGap,
        justifyContent: 'center',
        paddingHorizontal: SIZE.space,
        borderRadius: ESQUINA.chip,
        borderWidth: 1,
        borderColor: elegida ? PALETTE.tinta : PALETTE.linea,
        backgroundColor: elegida ? PALETTE.tinta : PALETTE.superficie,
      }}
    >
      <Text style={{ fontSize: SIZE.smallSize, fontWeight: '600', color: elegida ? PALETTE.superficie : PALETTE.tinta }}>{texto}</Text>
    </Pressable>
  );
}
