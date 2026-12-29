import { router, useSegments } from 'expo-router';
import { View } from 'react-native';

import { useDondeEsta, useKitchen, useSucursales } from '@/api/hooks';
import { groupOf } from '@/auth/guard';
import { abiertasDe } from '@/lib/sucursal';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { PALETTE, SIZE } from '@/theme/palette';
import { useLetraGrande } from '@/theme/useLetraGrande';
import { Fila } from '@/ui/Fila';
import { Grupo } from '@/ui/Grupo';
import { PantallaConPie } from '@/ui/PantallaConPie';
import { Banda } from '@/ui/Banda';
import { Enlace } from '@/ui/Paso';
import { Text } from '@/ui/Texto';

// ============================================================================
// WHICH OF HER PLACES THIS PHONE IS AT. Card 226 of the board. ⚠️ WITH ONE PLACE NONE OF THIS IS EVER DRAWN.
// ============================================================================

/** ⚠️ OVER EVERY SCREEN, ONCE: a sale would be written at the wrong place, or at none. One tap, and it is not asked again. */
export function EligeSucursal() {
  const kitchen = useKitchen();
  const enCocina = groupOf(useSegments()) === 'cocina';
  const kitchenId = enCocina ? (kitchen?.id ?? null) : null;
  const { data } = useSucursales(kitchenId);
  const { donde, elegir } = useDondeEsta(kitchenId);
  if (kitchenId === null || donde.k !== 'falta') return null;
  return (
    <View accessibilityViewIsModal style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: PALETTE.fondo }}>
      <PantallaConPie banda={<Banda titulo={ES.sucursales.enCual} antetitulo={kitchen?.displayName ?? null} />} pie={null} gap={SIZE.space * 1.5}>
        <Text style={{ fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta }}>{ES.sucursales.enCualTexto}</Text>
        <Grupo>
          {abiertasDe(data).map((s) => (
            <Fila key={s.id} icono="storefront-outline" titulo={s.nombre} detalle={s.direccion} onPress={() => elegir(s.id)} />
          ))}
        </Grupo>
      </PantallaConPie>
    </View>
  );
}

/** On *Hoy*: where it is, and the way to another. ⚠️ Who works at one of several is told which, with no other to go to. */
export function EstasEn({ kitchenId }: { kitchenId: string }) {
  const { data } = useSucursales(kitchenId);
  const { donde } = useDondeEsta(kitchenId);
  const grande = useLetraGrande();
  if (donde.k !== 'aqui' || data === undefined) return null;
  const hayOtra = 1 < data.lugares.length;
  return (
    <View
      style={{
        flexDirection: grande ? 'column' : 'row',
        alignItems: grande ? 'flex-start' : 'center',
        columnGap: SIZE.space,
        paddingHorizontal: SIZE.space,
        paddingVertical: hayOtra ? 0 : SIZE.rowGap,
        borderRadius: ESQUINA.hoja,
        backgroundColor: PALETTE.superficie,
      }}
    >
      <Text style={{ flex: grande ? undefined : 1, paddingTop: grande && hayOtra ? SIZE.rowGap : 0, fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.tinta }}>{ES.sucursales.estasEn(donde.sucursal.nombre)}</Text>
      {hayOtra && <Enlace texto={ES.sucursales.cambiar} ayuda={ES.sucursales.cambiarAyuda} onPress={() => router.push('/sucursales')} />}
    </View>
  );
}

/** In *Mi cocina*: the owner's while Wera offers it, and whoever works at several. */
export function FilaDeSucursales({ kitchenId }: { kitchenId: string }) {
  const { data } = useSucursales(kitchenId);
  const { donde } = useDondeEsta(kitchenId);
  if (data === undefined || (data.lugares.length < 2 && !(data.seOfrece && data.cambia))) return null;
  return (
    <Fila
      icono="storefront-outline"
      titulo={ES.sucursales.titulo}
      detalle={donde.k === 'una' ? ES.sucursales.filaUna : ES.sucursales.fila(donde.k === 'aqui' ? donde.sucursal.nombre : null, data.lugares.length)}
      onPress={() => router.push('/sucursales')}
    />
  );
}
