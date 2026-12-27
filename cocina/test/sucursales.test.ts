import { describe, expect, it } from 'vitest';

import { pedidoNuevoOf, takeOrderArgs, type PedidoNuevo } from '@/api/pedidos';
import { conSucursal, savePlaceArgs, sucursalGuardadaFrom, sucursalesFrom, type Sucursales } from '@/api/sucursales';
import { pedidoTomado } from '@/lib/pedidos';
import { deEstaSucursal, dondeEsta, escuchar, guardarSucursal, leerSucursal } from '@/lib/sucursal';
import type { DeviceStore } from '@/lib/store';

// Card 226: a kitchen with more than one place, on `0144`.

const LUGAR = { id: 'a', name: 'Centro', closed_at: null, street: 'Eligio Ancona', street_number: '12', colonia: 'Santa María' };
const leidas = (...places: readonly object[]): Sucursales => sucursalesFrom({ offered: true, changes: true, places }) as Sucursales;
const cerrada = { ...LUGAR, id: 'b', name: 'Norte', closed_at: '2026-12-20T10:00:00Z' };
const norte = { ...cerrada, closed_at: null, street: null, street_number: null, colonia: null };

describe('226.1 · the places, as the database says them', () => {
  it('reads each, with its address in one line, and what it cannot read is not one place', () => {
    expect(leidas(LUGAR, norte).lugares.map((s) => [s.id, s.nombre, s.direccion, s.cerradaEn])).toEqual([['a', 'Centro', 'Eligio Ancona 12, Santa María', null], ['b', 'Norte', null, null]]);
    for (const mal of [null, {}, { offered: true }, { offered: true, places: [{ name: 'x' }] }]) expect(sucursalesFrom(mal)).toBeUndefined();
  });
  it('sends only what changes', () => {
    expect(savePlaceArgs('k', 'b', { nombre: ' Norte ' })).toEqual({ p_workspace_id: 'k', p_place: { id: 'b', name: 'Norte' } });
    expect(savePlaceArgs('k', 'b', { cerrada: true }).p_place).toEqual({ id: 'b', closed: true });
  });
  it('one not saved says why, and a reason it does not know is still a no', () => {
    expect(sucursalGuardadaFrom({ saved: false, why: 'caja' })).toEqual({ kind: 'no', porque: 'caja' });
    expect(sucursalGuardadaFrom({ saved: false, why: 'otra' })).toEqual({ kind: 'no', porque: null });
    expect(sucursalGuardadaFrom({ saved: true })).toBeUndefined();
    const guardada = sucursalGuardadaFrom({ saved: true, place: norte });
    expect(guardada?.kind === 'guardada' && conSucursal(leidas(LUGAR), guardada.sucursal).lugares.map((s) => s.id)).toEqual(['a', 'b']);
  });
});

describe('226.2 · which one this phone is at', () => {
  it('⚠️ with one place, or not read, nothing is asked and nothing is told apart', () => {
    expect(dondeEsta(undefined, 'a')).toEqual({ k: 'una' });
    expect(dondeEsta(leidas(LUGAR), null)).toEqual({ k: 'una' });
  });
  it('with several it is asked once; one closed, or no longer hers, is asked again', () => {
    expect(dondeEsta(leidas(LUGAR, norte), null)).toEqual({ k: 'falta' });
    expect(dondeEsta(leidas(LUGAR, norte), 'b')).toMatchObject({ k: 'aqui', sucursal: { id: 'b' } });
    expect(dondeEsta(leidas(LUGAR, norte), 'z')).toEqual({ k: 'falta' });
  });
  it('⚠️ who works at one of several is never asked, and what she does is of that one', () => {
    const una = (s: object) => sucursalesFrom({ offered: true, changes: false, several: true, places: [s] });
    expect(dondeEsta(una(LUGAR), null)).toMatchObject({ k: 'aqui', sucursal: { id: 'a' } });
    expect(dondeEsta(una(cerrada), null)).toMatchObject({ k: 'aqui', sucursal: { id: 'b' } });
    expect(dondeEsta(sucursalesFrom({ offered: true, several: false, places: [LUGAR] }), null)).toEqual({ k: 'una' });
  });
  it('with every one of hers closed there is still one, and no door with nothing to choose', () => {
    expect(dondeEsta(leidas({ ...LUGAR, closed_at: cerrada.closed_at }, cerrada), 'b')).toMatchObject({ k: 'aqui', sucursal: { id: 'b' } });
    expect(dondeEsta(leidas({ ...LUGAR, closed_at: cerrada.closed_at }, cerrada), null)).toMatchObject({ k: 'aqui', sucursal: { id: 'a' } });
  });
  it('with one left open it is that one, and still told apart from the closed one', () => {
    expect(dondeEsta(leidas(LUGAR, cerrada), 'b')).toMatchObject({ k: 'aqui', sucursal: { id: 'a' } });
  });
  it('what is of another place is out of sight; what does not say whose it is stays', () => {
    const cosas = [{ l: 'a' }, { l: 'b' }, { l: undefined }];
    expect(deEstaSucursal(cosas, 'a', (x) => x.l)).toEqual([{ l: 'a' }, { l: undefined }]);
    expect(deEstaSucursal(cosas, null, (x) => x.l)).toBe(cosas);
  });
  it('is kept on the phone, per kitchen, and said at once', () => {
    const m = new Map<string, string>();
    const store: DeviceStore = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
    let veces = 0;
    const callar = escuchar(() => (veces += 1));
    guardarSucursal(store, 'k', 'b');
    callar();
    guardarSucursal(store, 'k2', 'a');
    expect([leerSucursal(store, 'k'), leerSucursal(store, 'k2'), leerSucursal(store, 'k3'), veces]).toEqual(['b', 'a', null, 1]);
  });
});

describe('226.3 · ⚠️ a sale says where it was made', () => {
  const nuevo: PedidoNuevo = { id: 'o', folio: null, canal: 'mostrador', comer: 'aqui', nombre: null, nota: null, paraLas: null, en: '2026-12-27T12:00:00.000Z', renglones: [{ id: 'l', platillo: null, tamanoId: null, nombre: 'Tamal', tamano: null, precio: 2000, cantidad: 1, nota: null, elecciones: [] }] };
  it('kept on the phone with it, and sent with it: it is written there though this phone is at another by then', () => {
    const suyo = { ...nuevo, lugar: 'b' };
    expect(pedidoNuevoOf(JSON.parse(JSON.stringify(suyo)))).toEqual(suyo);
    expect(takeOrderArgs('k', suyo).p_order).toMatchObject({ location_id: 'b' });
    expect(pedidoTomado(suyo).lugar).toBe('b');
  });
  it('and with one place it says nothing, as before', () => {
    expect('location_id' in takeOrderArgs('k', nuevo).p_order).toBe(false);
    expect('lugar' in pedidoTomado(nuevo)).toBe(false);
  });
});
