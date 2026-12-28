import { useState } from 'react';
import { View } from 'react-native';

import { useEstadoDelMes, useKitchen, useLogoDelCartel, usePage, usePlace, useSucursales } from '@/api/hooks';
import { colorOf, kitchenInitials } from '@/api/pagina';
import { compartirPdf } from '@/lib/compartirPdf';
import { archivoDelMes, estadoHtml, mesDe, nombreDelMes } from '@/lib/estado';
import { nombreDeSucursal } from '@/lib/sucursal';
import { direccionCorta } from '@/lib/tarjeta';
import { ES } from '@/strings';
import { HUES } from '@/theme/colores';
import { ESQUINA } from '@/theme/density';
import { letraEncabezado } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { BotonLleno } from '@/ui/BotonLleno';
import { Ficha } from '@/ui/Ficha';
import { Enlace } from '@/ui/Paso';
import { Text } from '@/ui/Texto';

// ============================================================================
// *ESTADO DE CUENTA DEL MES*, AS A PDF, at the foot of *Ventas y cortes*. Card wera-mx/pendientes#201; the page is `@/lib/estado`'s.
// ⚠️ Read when she asks for it, never kept. A month with nothing charged says so, and makes no page.
// NO CHECK CAN SEE THE PAPER (ADR-035 §2.11): a phone and a browser are its instruments.
// ============================================================================

const DE_ENTRADA = [0, 1, 2];
const UN_ANIO = Array.from({ length: 13 }, (_, atras) => atras);

export function EstadoDelMes({ ahora, de }: { ahora: Date; de: string | null }) {
  const kitchen = useKitchen();
  const kitchenId = kitchen?.id ?? null;
  const pagina = usePage(kitchenId).data;
  const lugar = usePlace(kitchenId).data;
  const sucursales = useSucursales(kitchenId).data;
  const logo = useLogoDelCartel(kitchenId, pagina?.logo ?? null).data;
  const leer = useEstadoDelMes(kitchenId);
  const [atras, setAtras] = useState(0);
  const [todos, setTodos] = useState(false);
  const [haciendo, setHaciendo] = useState(false);
  const [problema, setProblema] = useState<string | null>(null);
  if (kitchen === null) return null;
  const varias = (sucursales?.lugares.length ?? 0) > 1;

  async function hacer() {
    if (haciendo || kitchen === null) return;
    setProblema(null);
    setHaciendo(true);
    const mes = mesDe(atras, ahora);
    const leido = await leer({ ...mes, lugar: de });
    if (leido === null) setProblema(ES.ventas.sinLeer);
    else if (leido.ventas.length === 0) setProblema(ES.estado.sinVentas(nombreDelMes(mes)));
    else {
      const html = estadoHtml({
        ...leido,
        nombre: kitchen.displayName,
        iniciales: kitchenInitials(kitchen.displayName),
        color: pagina === undefined ? PALETTE.accion : HUES[colorOf(pagina, kitchen.giroPrincipal)],
        logo: logo ?? null,
        // ⚠️ `usePlace` is where this phone is: of several, the month's own, or none for all of them together.
        direccion: varias ? (sucursales?.lugares.find((s) => s.id === de)?.direccion ?? null) : direccionCorta(lugar?.address ?? null),
        sucursal: (id) => nombreDeSucursal(sucursales, id),
        de,
        mes,
        hecho: ahora,
      });
      if (!(await compartirPdf(html, archivoDelMes(mes)))) setProblema(ES.estado.fallo);
    }
    setHaciendo(false);
  }

  return (
    <View style={{ gap: SIZE.rowGap }}>
      <Text accessibilityRole="header" style={{ ...letraEncabezado(SIZE), color: PALETTE.tinta }}>
        {ES.estado.delMes}
      </Text>
      <View style={{ gap: SIZE.space, padding: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
        <Text style={{ fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta }}>{ES.estado.queEs}</Text>
        <View accessibilityRole="radiogroup" accessibilityLabel={ES.estado.cual} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap }}>
          {(todos ? UN_ANIO : DE_ENTRADA).map((n) => (
            <Ficha key={n} texto={nombreDelMes(mesDe(n, ahora))} on={n === atras} disabled={haciendo} onPress={() => setAtras(n)} />
          ))}
        </View>
        {!todos && <Enlace texto={ES.estado.antes} onPress={() => setTodos(true)} />}
        {problema !== null && (
          <Text accessibilityRole="alert" style={{ fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta }}>
            {problema}
          </Text>
        )}
        <BotonLleno icon="share-variant-outline" label={haciendo ? ES.estado.preparando : ES.estado.hacer} busy={haciendo} onPress={() => void hacer()} />
      </View>
    </View>
  );
}
