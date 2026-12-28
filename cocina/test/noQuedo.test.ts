import { describe, expect, it } from 'vitest';

import { VACIA, crearDrenaje, encolar, escribirCola, leerCola, rechazosDeInsumos, vistos, type EstadoDeCola, type Nuevo } from '@/api/cola';
import { lineasDeNoQuedo, loQueNoQuedo } from '@/lib/noQuedo';
import type { DeviceStore } from '@/lib/store';

// Card 226: ⚠️⚠️ what a phone did with no signal and arrived too late is never lost without a word.

const AHORA = new Date(2026, 11, 27, 12);
const hace = (dias: number, min = 0) => new Date(AHORA.getTime() - dias * 86_400_000 + min * 60_000);
const base = { usuario: 'u', cocina: 'k' };
const cancela = (pedido: string, en: Date): Nuevo => ({ ...base, tipo: 'cancela', reserva: `${pedido}:cancela`, en, pedido, porque: 'Se fue' });
const retiro = (en: Date): Nuevo => ({ ...base, tipo: 'mueve', reserva: 'c:mueve:m', en, caja: 'c', movimiento: { id: 'm', que: 'retiro', monto: 12000, porque: 'Gas' } });

function memoria(): DeviceStore {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
}
/** Everything refused for being late, or as `error` says, at `ahora`. */
async function rechazado(nuevos: readonly Nuevo[], error: unknown = { code: '42501', message: 'cancel_order: that order is not at one of your kitchens' }, ahora = AHORA): Promise<EstadoDeCola> {
  let estado = nuevos.reduce(encolar, VACIA as EstadoDeCola);
  await crearDrenaje({ leer: () => estado, escribir: (e) => (estado = e), usuario: () => 'u', enviar: () => Promise.reject(error), llego: () => undefined, ahora: () => ahora }).drenar();
  return estado;
}

describe('226.4 · what was not kept is said on Hoy', () => {
  it('⚠️ after days with no signal: each with its day, what it was and its money, the oldest first', async () => {
    const estado = await rechazado([retiro(hace(8)), cancela('viejo', hace(9))], { code: '22023', message: 'at: more than seven days' });
    expect(estado.envios).toEqual([]);
    const lista = loQueNoQuedo(estado, 'u', 'k', undefined, AHORA);
    expect(lineasDeNoQuedo(lista, undefined)).toEqual(['Viernes 18 de diciembre: cancelar un pedido', 'Sábado 19 de diciembre: dinero que entró o salió de la caja, $120']);
    expect(loQueNoQuedo(estado, 'otra', 'k', undefined, AHORA)).toEqual([]);
    expect(loQueNoQuedo(estado, 'u', 'otra', undefined, AHORA)).toEqual([]);
  });
  it('today’s, on an order she sees, is said there and not twice; at another place by now, it is said', async () => {
    const estado = await rechazado([cancela('p', hace(0, -5))], { code: '22023', message: 'x' });
    expect(loQueNoQuedo(estado, 'u', 'k', [{ id: 'p' }], AHORA)).toEqual([]);
    expect(loQueNoQuedo(estado, 'u', 'k', undefined, AHORA)).toEqual([]);
    expect(loQueNoQuedo(estado, 'u', 'k', [{ id: 'otro' }], AHORA)).toHaveLength(1);
  });
  it('⚠️ it is there after a restart and days later, until she has read it; and its own screen says it only that day', async () => {
    const store = memoria();
    escribirCola(store, await rechazado([cancela('viejo', hace(9))], { code: '22023', message: 'x' }), AHORA);
    const luego = new Date(AHORA.getTime() + 5 * 86_400_000);
    const leida = leerCola(store);
    const lista = loQueNoQuedo(leida, 'u', 'k', [], luego);
    expect(lista).toHaveLength(1);
    const yaVista = escribirCola(store, vistos(leida, lista), luego);
    expect(loQueNoQuedo(yaVista, 'u', 'k', [], luego)).toEqual([]);
    expect(yaVista.rechazos).toEqual([]);
    expect(rechazosDeInsumos(leida, 'u', 'k', luego)).toEqual([]);
  });
  it('the same thing done several times is one line', async () => {
    const estado = await rechazado([cancela('a', hace(9)), cancela('b', hace(9))], { code: '22023', message: 'x' });
    expect(lineasDeNoQuedo(loQueNoQuedo(estado, 'u', 'k', [], AHORA), undefined)).toEqual(['Viernes 18 de diciembre: cancelar un pedido (2 veces)']);
  });
  it('⚠️ what she bought and threw away at a place that is not hers any more is said, with what it was', async () => {
    const compra: Nuevo = { ...base, tipo: 'compra', reserva: 'x:compra', en: hace(9), compra: { id: 'x', lugar: 'b', proveedor: null, renglones: [], total: 45000, iva: null } };
    const merma: Nuevo = { ...base, tipo: 'merma', reserva: 'y:merma', en: hace(8), merma: { id: 'y', lugar: 'b', insumo: 'i', platillo: null, tamano: null, nombre: 'Jitomate', cantidad: 2, unidad: 'kg', porque: null } as never };
    const estado = await rechazado([compra, merma], { code: '42501', message: 'save_purchase: you do not work at that place' });
    expect(estado.envios).toEqual([]);
    expect(lineasDeNoQuedo(loQueNoQuedo(estado, 'u', 'k', [], AHORA), undefined)).toEqual(['Viernes 18 de diciembre: una compra, $450', 'Sábado 19 de diciembre: Jitomate, que se tiró']);
  });
  it('⚠️ and at once, not a day later: it is on no screen of its own', async () => {
    const compra: Nuevo = { ...base, tipo: 'compra', reserva: 'x:compra', en: hace(0, -1), compra: { id: 'x', lugar: 'b', proveedor: null, renglones: [], total: 45000, iva: null } };
    const estado = await rechazado([compra], { code: '22023', message: 'x' });
    expect(loQueNoQuedo(estado, 'u', 'k', undefined, AHORA)).toHaveLength(1);
  });
  it('⚠️ and a supply that is not there holds back nothing behind it', async () => {
    const merma: Nuevo = { ...base, tipo: 'merma', reserva: 'y:merma', en: hace(8), merma: { id: 'y', lugar: 'b', insumo: 'i', platillo: null, tamano: null, nombre: 'Jitomate', cantidad: 2, unidad: 'kg', porque: null } as never };
    const estado = await rechazado([merma, cancela('viejo', hace(8))], { code: '42501', message: 'save_waste: there is no such supply' });
    expect(estado.envios.map((e) => e.tipo)).not.toContain('merma');
  });
});
