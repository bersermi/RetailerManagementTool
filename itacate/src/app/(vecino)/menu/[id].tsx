import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { apiErrorMessage } from '@/api/errors';
import { useCocinas, usePlatillos } from '@/api/hooks';
import { cocinaDe, parametro } from '@/lib/paginas';
import { ES } from '@/strings';
import { PALETTE } from '@/theme/palette';
import { Banda } from '@/ui/Banda';
import { MenuCompleto } from '@/ui/MenuCompleto';
import { PaginaVacia } from '@/ui/PaginaVacia';

// ============================================================================
// A KITCHEN'S WHOLE MENU — ITS ROUTE. Card 132 of the board, pushed by *Ver todo el menú* on her page, which has
// already asked for it: this reads the same answer from memory.
// ============================================================================

export default function MenuDeLaCocina() {
  const id = parametro(useLocalSearchParams<{ id: string }>().id);
  const cocinas = useCocinas();
  const cocina = cocinaDe(cocinas.data, id);
  const menu = usePlatillos(cocina?.id ?? null);

  if (cocina === null) {
    if (cocinas.data === undefined && cocinas.isPending) return <PaginaVacia texto={ES.pagina.menuCargando} esperando />;
    if (cocinas.data === undefined && cocinas.isError) return <PaginaVacia texto={apiErrorMessage(cocinas.error)} />;
    return <PaginaVacia texto={ES.pagina.yaNoEsta} />;
  }
  if (menu.data === undefined) return <PaginaVacia texto={menu.isError ? apiErrorMessage(menu.error) : ES.pagina.menuCargando} esperando={!menu.isError} />;
  if (menu.data.platillos.length === 0) return <PaginaVacia texto={ES.pagina.menuSinNada} />;

  return (
    <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
      <Banda
        titulo={ES.pagina.menu}
        antetitulo={cocina.name}
        volver={{ label: ES.pagina.volver, onPress: () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/cocina/[id]', params: { id: cocina.id } })) }}
      />
      <MenuCompleto cocinaId={cocina.id} menu={menu.data} />
    </View>
  );
}
