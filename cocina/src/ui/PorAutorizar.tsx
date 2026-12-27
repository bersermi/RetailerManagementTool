import { useEffect, useRef } from 'react';
import { Text, View } from 'react-native';

import { deLaCocina } from '@/api/cola';
import type { Pedido } from '@/api/pedidos';
import { useAuth } from '@/auth/AuthProvider';
import { mandarAutorizados, soltarEnvios, useCola } from '@/lib/cola';
import { PIDE_SOLO_MS, faltaPinTexto, porPedir, type PorPedir } from '@/lib/porAutorizar';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { PALETTE, SIZE } from '@/theme/palette';
import { usePermiso } from '@/ui/HojaPermiso';
import { Enlace } from '@/ui/Paso';

// ============================================================================
// WHAT SHE DID THAT WAITS FOR THE PIN OF WHOEVER RUNS THE KITCHEN, over the order or the till it is about. Card 153 of the
// board. ⚠️ IT IS NOT DONE, and the card says so: neither the order nor the till is drawn as if it were.
// ⚠️ THE SHEET OPENS ON ITS OWN ONCE, where she has just tapped (`pide`); closed, or come back with the signal later, the
// card stays with its button, and she never finds a sheet she did not ask for.
// NO CHECK CAN SEE THIS (ADR-035 §2.11); its rules are `@/lib/porAutorizar`'s and `@/api/cola`'s.
// ============================================================================

/** Asked for on their own since the app opened, by whichever screen saw them first. */
const pedidos = new Set<string>();

export function PorAutorizar({
  kitchenId,
  de,
  que,
  menos,
  suyos = [],
  pide = false,
}: {
  kitchenId: string;
  /** Only what is about this order or till. */
  de?: string;
  /** Only the tills', or only the orders'. */
  que?: 'caja' | 'pedidos';
  /** Not this order's: it is said beside it. */
  menos?: string;
  /** Her orders as drawn, for the number each is called by. */
  suyos?: readonly Pedido[];
  pide?: boolean;
}) {
  const userId = useAuth().session?.user.id ?? null;
  const cola = useCola();
  const permiso = usePermiso(kitchenId);
  const abierta = useRef(false);
  const lista = porPedir(deLaCocina(cola, userId, kitchenId)).filter(
    (p) => (de === undefined || p.de === de) && p.de !== menos && (que === undefined || (p.permiso.que === 'movimiento') === (que === 'caja')),
  );

  async function pedir(p: PorPedir) {
    pedidos.add(p.clave);
    abierta.current = true;
    const si = await permiso.pedir(p.permiso);
    abierta.current = false;
    if (si) mandarAutorizados(p.envios);
  }

  const sola = pide ? lista.find((p) => !pedidos.has(p.clave) && Date.now() - p.en.getTime() < PIDE_SOLO_MS) : undefined;
  useEffect(() => {
    // ⚠️ Looked at again here: two screens may be up, one under the other, and only one sheet is opened.
    if (sola !== undefined && !abierta.current && !pedidos.has(sola.clave)) void pedir(sola);
    // Once for each, by its key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sola?.clave]);

  if (lista.length === 0) return permiso.hoja;
  return (
    <>
      {lista.map((p) => (
        <View key={p.clave} accessibilityLiveRegion="polite" style={{ gap: 2, padding: SIZE.space, paddingBottom: SIZE.rowGap, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.marcaSuave }}>
          <Text style={{ fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta }}>
            {faltaPinTexto(p, de === undefined ? (suyos.find((x) => x.id === p.de)?.folio ?? null) : null)}
          </Text>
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
