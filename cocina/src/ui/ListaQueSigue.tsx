import { router } from 'expo-router';
import { View } from 'react-native';

import type { Orden } from '@/lib/apartados';
import { ES } from '@/strings';
import { letraEncabezado } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { BotonLleno } from '@/ui/BotonLleno';
import { RenglonOrden } from '@/ui/RenglonOrden';
import { Text } from '@/ui/Texto';

// ============================================================================
// *LO QUE SIGUE* BESIDE *HOY* IN A WIDE WINDOW (card wera-mx/pendientes#54): the next orders to
// hand over, where the phone draws only the next one (`@/ui/LoQueSigue`). Under the code's box,
// which hands them over; a row and the last line open *Apartados*.
// ============================================================================

const CUANTOS = 5;

export function ListaQueSigue({ ordenes, ahora }: { ordenes: readonly Orden[]; ahora: Date }) {
  if (ordenes.length === 0) return null;
  const mas = ordenes.length - CUANTOS;
  const abrir = () => router.navigate('/apartados');
  return (
    <View style={{ gap: SIZE.rowGap }}>
      <Text accessibilityRole="header" style={{ ...letraEncabezado(SIZE), color: PALETTE.tinta }}>
        {ES.loQueSigue.titulo}
      </Text>
      {ordenes.slice(0, CUANTOS).map((orden) => (
        <RenglonOrden key={orden.id} primero="hora" orden={orden} ahora={ahora} onAbrir={() => router.navigate({ pathname: '/apartados', params: { orden: orden.id, toque: String(Date.now()) } })} />
      ))}
      {mas > 0 && <BotonLleno variante="discreto" label={ES.loQueSigue.mas(mas)} onPress={abrir} />}
    </View>
  );
}
