// ============================================================================
// A QUEUED SEND THAT LANDED, DRAWN INTO THE CACHED READ BEFORE IT LEAVES THE
// QUEUE. Plan task `10.5b-iv-b`. Called by the drain through `@/lib/ColaProvider`
// (`setAlLlegar`); `@/api/cola`'s drain awaits it, then removes the send.
//
// ⚠️⚠️ A READ ALREADY IN FLIGHT IS CANCELLED FIRST (the review of `10.5b-iv-b`):
// `setQueryData` is a manual write, and a fetch that started before the send
// landed still writes its answer after it — the list as it was BEFORE the
// handover. With the send gone from the queue nothing would lay it over that
// list, so the order would read *por entregar* again, and with the signal lost
// before the drain's re-read that wrong list would be saved and survive a
// restart. TanStack's `cancelQueries` reverts such a fetch (5.102.8's
// `onCancel`), and the drain's end re-reads (`@/lib/ColaProvider`'s `onDrain`).
//
// ⚠️ EACH READ KEEPS ITS AGE (`updatedAt`): a manual write is stamped *now*, and
// *Sin señal. Lo que ves se leyó a las …* reads that stamp — a handover landing
// at 14:00 would have said her orders were read at 14:00 when they were read at
// 13:05, and *Ese código no está en tus apartados de las 14:00* would have lied.
//
// It talks to nothing but the cache it is handed; `test/llegada.test.ts` runs it
// against a real TanStack client with a read in flight.
// ============================================================================

import type { QueryClient } from '@tanstack/react-query';

import { apartadosKey, type Pulgar, type Reserva, type SobreElVecino } from '@/api/apartados';
import { comandasKey, conComanda, type Comandas } from '@/api/comandas';
import type { Comanda } from '@/lib/comandas';
import { conSentada, mesasConCola, mesasKey, type MesaGuardada, type Mesas } from '@/api/mesas';
import { cajaKey, sinLoQueDebe, type CajaGuardada, type Cajas } from '@/api/caja';
import { deQuePedido, esDeCaja, esDeTarjeta, reservasConCola, vecinosConCola, type Envio } from '@/api/cola';
import { COMPRAS_KEY, comprasDe, sinMontos, type Compra } from '@/api/compras';
import { MERMA_KEY, mermaDe, type Merma } from '@/api/merma';
import { INSUMOS_KEY, insumosKey, type Insumo, type Insumos } from '@/api/insumos';
import { PEDIDOS_DE_UN_DIA_KEY, pedidosKey, type Pedido, type Pedidos } from '@/api/pedidos';
import { platillosKey, type NoHay, type Platillos } from '@/api/platillos';
import { conNoHay } from '@/lib/agotados';
import { unir } from '@/lib/apartados';
import { conCaja } from '@/lib/caja';
import { conCompra, type ComprasLeidas } from '@/lib/compras';
import { conInsumo, insumosConCola } from '@/lib/insumos';
import { conMerma, type MermaLeida } from '@/lib/merma';
import { conPedido } from '@/lib/pedidos';

/** `rateNeighbour`'s answer, read by `@/api/calls` into a `Pulgar`. */
function esPulgar(value: unknown): value is Pulgar {
  return typeof value === 'object' && value !== null && typeof (value as Pulgar).arriba === 'boolean' && (value as Pulgar).dadoEn instanceof Date;
}

/** `deOtra`: whoever did it is not who is at the device now: ⚠️ what she alone is told is not drawn, and is read again right after. */
export async function dibujarLlegada(client: QueryClient, envio: Envio, respuesta: unknown, deOtra = false): Promise<void> {
  // ⚠️ `10.9e-ii`: a card's scan is about no order — the drain's end reads her card again (`@/lib/ColaProvider`).
  if (esDeTarjeta(envio)) return;
  if (envio.tipo === 'agotado') {
    const key = platillosKey(envio.usuario, envio.cocina);
    await client.cancelQueries({ queryKey: key });
    // ⚠️ The day the database kept, not this tap's: a later one from another phone wins.
    const noHay = (respuesta as NoHay | null)?.noHay ?? null;
    client.setQueryData<Platillos>(key, (menu) => (menu === undefined ? undefined : conNoHay(menu, envio.que, envio.cosa, noHay, envio.lugar ?? null)), {
      updatedAt: client.getQueryState(key)?.dataUpdatedAt,
    });
    return;
  }
  if (envio.tipo === 'comanda') {
    const key = comandasKey(envio.usuario, envio.cocina);
    await client.cancelQueries({ queryKey: key });
    client.setQueryData<Comandas>(key, (comandas) => conComanda(comandas, respuesta as Comanda), { updatedAt: client.getQueryState(key)?.dataUpdatedAt });
    return;
  }
  if (envio.tipo === 'mesa') {
    const key = mesasKey(envio.usuario, envio.cocina);
    await client.cancelQueries({ queryKey: key });
    // The tap first, for those who go along with it; then hers, as the database keeps them now.
    const guardada = respuesta as MesaGuardada;
    client.setQueryData<Mesas>(key, (mesas) => conSentada(mesas === undefined || !guardada.hecho ? mesas : mesasConCola(mesas, [envio]), guardada), {
      updatedAt: client.getQueryState(key)?.dataUpdatedAt,
    });
    return;
  }
  // Taken off, it is read again as the database keeps it: struck through, or never there.
  if (envio.tipo === 'quita') {
    void client.invalidateQueries({ queryKey: envio.que === 'compra' ? COMPRAS_KEY : MERMA_KEY });
    void client.invalidateQueries({ queryKey: INSUMOS_KEY });
    return;
  }
  if (envio.tipo === 'compra' || envio.tipo === 'merma') {
    for (const suyas of envio.tipo === 'compra' ? comprasDe(envio.usuario, envio.cocina, envio.compra.lugar) : mermaDe(envio.usuario, envio.cocina, envio.merma.lugar)) {
      await client.cancelQueries({ queryKey: suyas });
      const alDia = { updatedAt: client.getQueryState(suyas)?.dataUpdatedAt };
      if (envio.tipo === 'compra') client.setQueryData<ComprasLeidas>(suyas, (leidas) => (leidas === undefined ? undefined : conCompra(leidas, deOtra && leidas.pages[0]?.montos !== true ? sinMontos(respuesta as Compra) : (respuesta as Compra))), alDia);
      else client.setQueryData<MermaLeida>(suyas, (leidas) => (leidas === undefined ? undefined : conMerma(leidas, respuesta as Merma)), alDia);
    }
    // What came in or went out, as her list drew it while it waited: the database's own is read right after.
    const key = insumosKey(envio.usuario, envio.cocina);
    await client.cancelQueries({ queryKey: key });
    client.setQueryData<Insumos>(key, (leidos) => (leidos === undefined ? undefined : insumosConCola(leidos, [envio])), { updatedAt: client.getQueryState(key)?.dataUpdatedAt });
    return;
  }
  if (envio.tipo === 'insumo') {
    const key = insumosKey(envio.usuario, envio.cocina);
    await client.cancelQueries({ queryKey: key });
    client.setQueryData<Insumos>(key, (leidos) => (leidos === undefined ? undefined : conInsumo(leidos, respuesta as Insumo)), {
      updatedAt: client.getQueryState(key)?.dataUpdatedAt,
    });
    return;
  }
  if (esDeCaja(envio)) {
    const key = cajaKey(envio.usuario, envio.cocina);
    await client.cancelQueries({ queryKey: key });
    // ⚠️ The till as the database keeps it, whether this was written or it had been closed first.
    client.setQueryData<Cajas>(key, (leidas) => (leidas === undefined ? undefined : deOtra && leidas.aCiegas ? sinLoQueDebe(conCaja(leidas, (respuesta as CajaGuardada).caja)) : conCaja(leidas, (respuesta as CajaGuardada).caja)), {
      updatedAt: client.getQueryState(key)?.dataUpdatedAt,
    });
    return;
  }
  if (deQuePedido(envio) !== null) {
    // ⚠️ The order the database answered, not this tap: a later one from another phone wins. It may be in both lists.
    const deUnDia = client.getQueryCache().findAll({ queryKey: [...PEDIDOS_DE_UN_DIA_KEY, envio.usuario, envio.cocina] });
    const deHoy = pedidosKey(envio.usuario, envio.cocina);
    for (const key of [deHoy, ...deUnDia.map((q) => q.queryKey)]) {
      await client.cancelQueries({ queryKey: key });
      client.setQueryData<Pedidos>(key, (leidos) => (leidos === undefined ? undefined : conPedido(leidos, respuesta as Pedido, envio.tipo === 'toma' && key === deHoy)), {
        updatedAt: client.getQueryState(key)?.dataUpdatedAt,
      });
    }
    return;
  }
  await client.cancelQueries({ queryKey: apartadosKey(envio.usuario, envio.cocina) });
  const clave = (lectura: string) => apartadosKey(envio.usuario, envio.cocina, lectura);
  const suEdad = (lectura: string) => ({ updatedAt: client.getQueryState(clave(lectura))?.dataUpdatedAt });
  for (const lectura of ['hoy', 'antes']) {
    client.setQueryData<readonly Reserva[]>(
      clave(lectura),
      (reservas) => (reservas === undefined ? undefined : reservasConCola(reservas, [envio])),
      suEdad(lectura),
    );
  }
  const reservas = unir(client.getQueryData<readonly Reserva[]>(clave('antes')) ?? [], client.getQueryData<readonly Reserva[]>(clave('hoy')) ?? []);
  client.setQueryData<Readonly<Record<string, SobreElVecino>>>(
    clave('vecinos'),
    (vecinos) => {
      if (vecinos === undefined) return undefined;
      const dibujado = vecinosConCola(vecinos, [envio], reservas);
      // The thumb the database kept (`rateNeighbour`'s answer) — its moment the database's, clamped.
      if (envio.tipo !== 'pulgar' || !esPulgar(respuesta)) return dibujado;
      return { ...dibujado, [envio.reserva]: { vecino: dibujado[envio.reserva]?.vecino ?? null, pulgar: respuesta, calificarHasta: null } };
    },
    suEdad('vecinos'),
  );
}
