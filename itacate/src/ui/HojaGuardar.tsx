import { Text } from 'react-native';

import type { Tras } from '@/lib/guardar';
import { ES } from '@/strings';
import { PALETTE, SIZE } from '@/theme/palette';
import { BotonLleno } from '@/ui/BotonLleno';
import { Hoja } from '@/ui/Hoja';
import { OpcionesDeGuardar } from '@/ui/OpcionesDeGuardar';

// `10.9p-ii-b`: *Guarda tu cuenta* as a sheet — from *Tú*, and over her prize. *Ahora no* only closes it: nothing is
// kept against her, and her row in *Tú* stays. (Before *Apartar* it is a step of that sheet, `@/ui/HojaApartar`.)
export function HojaGuardar({
  visible,
  titulo = ES.guardar.titulo,
  detalle,
  tras,
  onCerrar,
  onGuardada,
}: {
  visible: boolean;
  /** Over a prize, what she won. */
  titulo?: string;
  detalle: string;
  tras: Tras;
  onCerrar: () => void;
  onGuardada: () => void;
}) {
  return (
    <Hoja visible={visible} titulo={titulo} onCerrar={onCerrar}>
      <Text style={{ fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta }}>{detalle}</Text>
      <OpcionesDeGuardar tras={tras} onGuardada={onGuardada} onSalir={onCerrar} />
      <BotonLleno variante="discreto" label={ES.guardar.ahoraNo} onPress={onCerrar} />
    </Hoja>
  );
}
