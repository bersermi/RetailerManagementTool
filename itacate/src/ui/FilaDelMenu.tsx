import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import type { GrupoDelMenu, PlatilloDelMenu } from '@/api/platillos';
import { formatMXN } from '@/format/mxn';
import { cuandoSeSirve, eligeTexto, extraTexto, precioTexto, tieneMas } from '@/lib/platillos';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { PALETTE, SIZE } from '@/theme/palette';
import { Foto } from '@/ui/Foto';
import { Icono } from '@/ui/Icono';

// ============================================================================
// ONE DISH OF A KITCHEN'S MENU. Card 132 of the board: its name, its words, its price, a small photo
// when it has one, and *Hoy ya no hay* in place of nothing. ⚠️ IT UNFOLDS WHERE IT IS — the photo large, its
// sizes and what it lets her choose — so nothing opens over the page, and a computer and a phone are read alike.
// A dish with a name and a price has nothing to unfold and is no button.
//
// ⚠️ IT IS TO READ: no choice here is taken. Wera Cocina draws this same row
// (`cocina/src/vecinos/ui/FilaDelMenu.tsx`, held to this file by `cocina/test/vecinos.test.ts`).
// NO CHECK CAN SEE THIS SCREEN (ADR-035 §2.11).
// ============================================================================

const CUADRO = 64;
const GRANDE = 4 / 3;
/** The large photo's widest, so a tablet or a computer still shows the prices under it. */
const ANCHO_GRANDE = 420;

export function FilaDelMenu({
  cocinaId,
  platillo,
  grupos,
  abierto,
  onAlternar,
  primero,
}: {
  cocinaId: string;
  platillo: PlatilloDelMenu;
  /** The groups it asks for, in its order. */
  grupos: readonly GrupoDelMenu[];
  abierto: boolean;
  onAlternar: () => void;
  /** The first row of its sheet: a `linea` goes between rows, never around them. */
  primero: boolean;
}) {
  const mas = tieneMas(platillo, grupos);
  const cuando = cuandoSeSirve(platillo);
  const apagado = platillo.noHay ? PALETTE.tintaApagada : PALETTE.tinta;
  const chico = { fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada } as const;

  const cabeza = (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: SIZE.space }}>
      <View style={{ flex: 1, gap: SIZE.rowGap / 4 }}>
        <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: apagado }}>{platillo.nombre}</Text>
        {platillo.descripcion !== null && (
          <Text numberOfLines={mas && !abierto ? 2 : undefined} style={chico}>
            {platillo.descripcion}
          </Text>
        )}
        {cuando !== null && <Text style={chico}>{cuando}</Text>}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: SIZE.space, rowGap: SIZE.rowGap / 2 }}>
          <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: apagado }}>{precioTexto(platillo)}</Text>
          {platillo.noHay && <NoHay />}
        </View>
      </View>
      {platillo.foto !== null && !abierto && (
        <View style={{ width: CUADRO, height: CUADRO, borderRadius: ESQUINA.hoja, overflow: 'hidden', backgroundColor: PALETTE.linea }}>
          <Foto path={platillo.foto} cocinaId={cocinaId} size="chica" />
        </View>
      )}
      {mas && <Icono name={abierto ? 'chevron-up' : 'chevron-down'} size={SIZE.iconSize - 4} color={PALETTE.tintaApagada} />}
    </View>
  );

  return (
    <View style={{ paddingVertical: SIZE.space, borderTopWidth: primero ? 0 : 1, borderTopColor: PALETTE.linea, gap: SIZE.space }}>
      {mas ? (
        <Pressable
          accessibilityRole="button"
          // Said here, or a screen reader spells the arrow's glyph too.
          accessibilityLabel={[platillo.nombre, platillo.descripcion, cuando, precioTexto(platillo), platillo.noHay ? ES.pagina.menuNoHay : null].filter((t) => t !== null).join('. ')}
          accessibilityState={{ expanded: abierto }}
          onPress={onAlternar}
          style={({ pressed }) => ({ minHeight: SIZE.tapTarget, justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}
        >
          {cabeza}
        </Pressable>
      ) : (
        <View accessible>{cabeza}</View>
      )}

      {abierto && platillo.foto !== null && (
        <View style={{ width: '100%', maxWidth: ANCHO_GRANDE, aspectRatio: GRANDE, borderRadius: ESQUINA.hoja, overflow: 'hidden', backgroundColor: PALETTE.linea }}>
          <Foto path={platillo.foto} cocinaId={cocinaId} size="grande" />
        </View>
      )}
      {abierto && platillo.tamanos.length > 0 && (
        <Lista titulo={ES.pagina.menuTamanos} regla={null}>
          {platillo.tamanos.map((t) => (
            <Renglon key={t.id} nombre={t.nombre} monto={formatMXN(t.precio)} noHay={t.noHay} />
          ))}
        </Lista>
      )}
      {abierto &&
        grupos.map((g) => (
          <Lista key={g.id} titulo={g.nombre} regla={eligeTexto(g)}>
            {g.opciones.map((o) => (
              <Renglon key={o.id} nombre={o.nombre} monto={extraTexto(o)} noHay={o.noHay} />
            ))}
          </Lista>
        ))}
    </View>
  );
}

function NoHay() {
  return (
    <View style={{ paddingHorizontal: SIZE.rowGap, paddingVertical: SIZE.rowGap / 4, borderRadius: ESQUINA.chip, backgroundColor: PALETTE.fondo }}>
      <Text style={{ fontSize: SIZE.smallSize, fontWeight: '600', color: PALETTE.tinta }}>{ES.pagina.menuNoHay}</Text>
    </View>
  );
}

function Lista({ titulo, regla, children }: { titulo: string; regla: string | null; children: ReactNode }) {
  return (
    <View style={{ gap: SIZE.rowGap / 2 }}>
      <View accessible style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: SIZE.rowGap }}>
        <Text style={{ fontSize: SIZE.smallSize, fontWeight: '700', color: PALETTE.tinta }}>{titulo}</Text>
        {regla !== null && <Text style={{ fontSize: SIZE.smallSize, color: PALETTE.tintaApagada }}>{regla}</Text>}
      </View>
      {children}
    </View>
  );
}

function Renglon({ nombre, monto, noHay }: { nombre: string; monto: string | null; noHay: boolean }) {
  return (
    <View accessible style={{ flexDirection: 'row', alignItems: 'center', gap: SIZE.space, paddingLeft: SIZE.space }}>
      <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: SIZE.rowGap }}>
        <Text style={{ flexShrink: 1, fontSize: SIZE.bodySize, color: noHay ? PALETTE.tintaApagada : PALETTE.tinta }}>{nombre}</Text>
        {noHay && <NoHay />}
      </View>
      {monto !== null && <Text style={{ fontSize: SIZE.bodySize, color: noHay ? PALETTE.tintaApagada : PALETTE.tinta }}>{monto}</Text>}
    </View>
  );
}
