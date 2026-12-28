import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { View } from 'react-native';

import { deLaCocina } from '@/api/cola';
import { PEDIDOS_DE_UN_DIA_KEY, PEDIDOS_KEY, type Pedido } from '@/api/pedidos';
import { useAuth } from '@/auth/AuthProvider';
import { mandarAutorizados, soltarEnvios, useCola } from '@/lib/cola';
import { avisoDeLaHoja, comoVuelveTexto, faltaPinTexto, laQuePide, otroDescuento, otroDescuentoTexto, porPedir, type HojaDePin, type PorPedir } from '@/lib/porAutorizar';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { PALETTE, SIZE } from '@/theme/palette';
import { usePermiso } from '@/ui/HojaPermiso';
import { Enlace } from '@/ui/Paso';
import { Text } from '@/ui/Texto';

// ============================================================================
// WHAT SHE DID THAT WAITS FOR THE PIN OF WHOEVER RUNS THE KITCHEN, over the order or the till it is about. Card 153 of the
// board. ⚠️ IT IS NOT DONE, and the card says so: neither the order nor the till is drawn as if it were.
// ⚠️ THE SHEET OPENS ON ITS OWN ONCE, where she has just tapped (`pide`); closed, or come back with the signal later, the
// card stays with its button, and she never finds a sheet she did not ask for.
// NO CHECK CAN SEE THIS (ADR-035 §2.11); its rules are `@/lib/porAutorizar`'s and `@/api/cola`'s.
// ============================================================================

// ⚠️ The app's, not a screen's (`laQuePide`).
let hoja: HojaDePin = { abierta: false, pedidas: new Set() };
const oyentes = new Set<() => void>();
const leerHoja = (): HojaDePin => hoja;
function ponerHoja(queda: HojaDePin): void {
  hoja = queda;
  for (const oye of oyentes) oye();
}
function alCambiar(oye: () => void): () => void {
  oyentes.add(oye);
  return () => void oyentes.delete(oye);
}

export function PorAutorizar({
  kitchenId,
  de,
  que,
  menos,
  suyos = [],
  pide = false,
  nota,
}: {
  kitchenId: string;
  /** Only what is about this order or till. */
  de?: string;
  /** Only the tills', or only the orders'. */
  que?: 'caja' | 'pedidos';
  /** Not this order's: it is said beside it. */
  menos?: string;
  /** Her orders as drawn, for the number each is called by and what each already has off. */
  suyos?: readonly Pedido[];
  pide?: boolean;
  /** Said in each card, under what it is for. */
  nota?: string;
}) {
  const userId = useAuth().session?.user.id ?? null;
  const cola = useCola();
  const client = useQueryClient();
  const suHoja = useSyncExternalStore(alCambiar, leerHoja, leerHoja);
  const lista = porPedir(deLaCocina(cola, userId, kitchenId)).filter(
    (p) => (de === undefined || p.de === de) && p.de !== menos && (que === undefined || (p.permiso.que === 'movimiento') === (que === 'caja')),
  );

  // ⚠️ Whoever puts the PIN is told which one it is, and of a discount another phone gave meanwhile.
  const permiso = usePermiso(kitchenId, (suyo) => {
    const p = lista.find((x) => x.permiso.de.some((id) => suyo.de.includes(id)));
    return p === undefined ? null : avisoDeLaHoja(p, suyos);
  });

  // Her orders as this draws them last, which is what the sheet says: `pedir` began before they were read again.
  const dibujados = useRef(suyos);
  useEffect(() => {
    dibujados.current = suyos;
  });

  async function pedir(p: PorPedir) {
    if (hoja.abierta) return;
    for (const queryKey of [PEDIDOS_KEY, PEDIDOS_DE_UN_DIA_KEY]) void client.invalidateQueries({ queryKey });
    ponerHoja({ abierta: true, pedidas: new Set([...hoja.pedidas, p.clave]) });
    const si = await permiso.pedir(p.permiso, () => soltarEnvios(p.envios));
    // Sent first: closed, what is still waiting is looked at again.
    if (si) mandarAutorizados(p.envios, otroDescuento(p, dibujados.current));
    ponerHoja({ ...hoja, abierta: false });
  }

  const sola = pide ? laQuePide(lista, suHoja, new Date()) : undefined;
  useEffect(() => {
    // ⚠️ `pedir` looks at it again: two screens may be up, one under the other, and only one sheet is opened.
    if (sola !== undefined) void pedir(sola);
    // Once for each, by its key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sola?.clave]);

  if (lista.length === 0) return permiso.hoja;
  return (
    <>
      {lista.map((p) => (
        <View key={p.clave} accessibilityLiveRegion="polite" style={{ gap: 2, padding: SIZE.space, paddingBottom: SIZE.rowGap, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.marcaSuave }}>
          <Text style={{ fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta }}>
            {faltaPinTexto(p, de === undefined ? (suyos.find((x) => x.id === p.de)?.folio || null) : null)}
          </Text>
          {comoVuelveTexto(p) !== null && <Text style={{ fontSize: SIZE.bodySize, lineHeight: 22, fontWeight: '700', color: PALETTE.tinta }}>{comoVuelveTexto(p)}</Text>}
          {otroDescuentoTexto(p, suyos) !== null && <Text style={{ fontSize: SIZE.bodySize, lineHeight: 22, fontWeight: '700', color: PALETTE.tinta }}>{otroDescuentoTexto(p, suyos)}</Text>}
          {nota !== undefined && <Text style={{ fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta }}>{nota}</Text>}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: SIZE.space * 2 }}>
            <Enlace texto={ES.permiso.ponerlo} onPress={() => void pedir(p)} />
            <Enlace apagado texto={ES.permiso.mejorNo} onPress={() => soltarEnvios(p.envios)} />
          </View>
        </View>
      ))}
      {permiso.hoja}
    </>
  );
}
