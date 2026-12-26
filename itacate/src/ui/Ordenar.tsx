import { Icono } from '@/ui/Icono';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { ORDENES, type Orden } from '@/lib/lista';
import { ES } from '@/strings';
import { PALETTE, SIZE } from '@/theme/palette';
import { ESQUINA } from '@/theme/density';
import { FilaInterruptor } from '@/ui/FilaInterruptor';
import { Hoja } from '@/ui/Hoja';
import { Opcion } from '@/ui/Opcion';

// ============================================================================
// *ORDENAR* — HER PICK OF THE LIST'S ORDER. Plan task `10.5-iv-a-iv`, the owner's
// answer 2 of 2026-11-05 (*"there are many restaurants in the pilot neighborhood and
// we will want the user to be able to sort"*); since `10.5-v-b` drawn as the family-
// shell page draws it: one button at the head of the list saying the order in use
// (*Ordenar: Ahora*), opening a sheet with each order and a line under it.
//
// Under the orders, *Solo cocinas con ofertas* (card wera-mx/pendientes#87), a switch, off when the list opens; while it
// is on the button says so instead of the order.
//
// ⚠️ IT DECIDES NOTHING: which orders exist, the one the list opens on and what each
// does are `@/lib/lista`'s (`ORDENES`, `ORDEN_INICIAL`, `ordenDe`), pure and pinned;
// the pick is the list's state, so it lasts while the list does. A pick closes the
// sheet: the list she came for is under it. ⚠️ NO CHECK CAN SEE IT (ADR-035 §2.11):
// the phone is its instrument.
// ============================================================================

export function Ordenar({
  orden,
  onOrden,
  soloOfertas,
  onSoloOfertas,
}: {
  orden: Orden;
  onOrden: (orden: Orden) => void;
  soloOfertas: boolean;
  onSoloOfertas: (solo: boolean) => void;
}) {
  const [abierta, setAbierta] = useState(false);
  const enUso = ES.cerca.ordenarPor(ES.cerca.orden[orden]);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={soloOfertas ? `${ES.cerca.soloOfertas.boton}. ${enUso}` : enUso}
        onPress={() => setAbierta(true)}
        hitSlop={{ top: SIZE.rowGap, bottom: SIZE.rowGap }}
        style={({ pressed }) => ({
          minHeight: SIZE.tapTarget - SIZE.rowGap * 2,
          flexDirection: 'row',
          alignItems: 'center',
          gap: SIZE.rowGap / 2 + 2,
          paddingHorizontal: SIZE.space,
          borderRadius: ESQUINA.chip,
          borderWidth: 1,
          borderColor: soloOfertas ? PALETTE.accion : PALETTE.linea,
          backgroundColor: soloOfertas ? PALETTE.accionSuave : PALETTE.superficie,
          opacity: pressed ? 0.7 : 1,
        })}
      >
        <Icono name="sort" size={16} color={PALETTE.tinta} />
        <Text style={{ fontSize: SIZE.smallSize, fontWeight: '600', color: PALETTE.tinta }}>{soloOfertas ? ES.cerca.soloOfertas.boton : enUso}</Text>
      </Pressable>
      <Hoja visible={abierta} titulo={ES.cerca.ordenar} onCerrar={() => setAbierta(false)}>
        <View style={{ gap: SIZE.rowGap }}>
          {ORDENES.map((cual) => (
            <Opcion
              key={cual}
              titulo={ES.cerca.orden[cual]}
              detalle={ES.cerca.ordenDetalle[cual]}
              elegida={cual === orden}
              onPress={() => {
                onOrden(cual);
                setAbierta(false);
              }}
            />
          ))}
          <FilaInterruptor
            icono="silverware-fork-knife"
            titulo={ES.cerca.soloOfertas.titulo}
            detalle={ES.cerca.soloOfertas.detalle}
            encendido={soloOfertas}
            onCambiar={(solo) => {
              onSoloOfertas(solo);
              setAbierta(false);
            }}
          />
        </View>
      </Hoja>
    </>
  );
}
