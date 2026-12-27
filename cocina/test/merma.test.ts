// Card 185: what she throws away, between the phone and `0142` (`@/api/merma`), what waits of it (`@/api/cola`) and what *Merma*
// draws (`@/lib/merma`). The database's half is `supabase/tests/0142_…`.
import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';

import { VACIA, crearDrenaje, desenlaceDe, encolar, escribirCola, leerCola, llamadaDe, mermaEnCola } from '@/api/cola';
import { insumosFrom, insumosKey, type Insumos } from '@/api/insumos';
import { dibujarLlegada } from '@/api/llegada';
import { mermaFrom, mermaKey, mermaNuevaOf, saveWasteArgs, unaMermaFrom, type MermaNueva } from '@/api/merma';
import { shouldPersistKey } from '@/api/persist';
import type { Platillo, Platillos } from '@/api/platillos';
import { porEnviarTexto } from '@/lib/apartados';
import { aqui, insumosConCola } from '@/lib/insumos';
import { loDeSiempre, mermaConCola, mermaDe, mermaTexto, paraTirar, queSeTiro, type MermaEscrita, type MermaLeida, type Tirado } from '@/lib/merma';
import type { DeviceStore } from '@/lib/store';

const las = (h: number) => new Date(2026, 11, 27, h);
const lugares = (q: string | null) => [{ location_id: 'l1', state: 'hay', at: las(9).toISOString(), by: 'Ana', ...(q === null ? {} : { minimum: null, needs_count: false, quantity: q, real: q, counted_at: las(9).toISOString(), before: null }) }];
const insumos = insumosFrom({
  offered: true, changes: true, buys: false,
  supplies: [
    { id: 'i1', name: 'Masa', unit: 'kg', by_quantity: true, away: false, places: lugares('3') },
    { id: 'i2', name: 'Servilletas', unit: null, by_quantity: false, away: false, places: lugares(null) },
  ],
}) as Insumos;
const [masa, servilletas] = insumos.insumos;
const platillo = (id: string, nombre: string, tamanos: readonly string[] = [], activo = true) => ({ id, nombre, activo, tamanos: tamanos.map((t) => ({ id: t, nombre: t, precio: 1, noHay: null })) }) as unknown as Platillo;
const torta = platillo('d1', 'Torta', ['Chica', 'Grande']);
const sopa = platillo('d2', 'Sopa de fideo');
const menu = { platillos: [torta, sopa, platillo('d3', 'Mole', [], false)] } as unknown as Platillos;

const dice = (que: Tirado, algo: Partial<MermaEscrita> = {}) => mermaDe(que, { ...loDeSiempre(que), ...algo }, 'l1', 'm1');
const hecha = (que: Tirado, algo: Partial<MermaEscrita> = {}): MermaNueva => {
  const r = dice(que, algo);
  if ('falta' in r) throw new Error(r.falta);
  return r.merma;
};
const FILA = { id: 'm9', location_id: 'l1', at: '2026-12-27T10:00:00.123456+00:00', supply_id: null, dish_id: 'd1', size_id: 'Grande', name: 'Torta Grande', quantity: '3', unit: null, reason: 'sobro', took: true, by: 'Mari', cancelled_at: null, cancelled_by: null, may_cancel: true };
const pagina = (waste: readonly object[], parte: object = {}) => mermaFrom({ offered: true, all: true, waste, ...parte })!;
const espera = (merma: MermaNueva, estado = VACIA) => encolar(estado, { tipo: 'merma', usuario: 'u1', cocina: 'k1', reserva: `${merma.id}:merma`, en: las(10), merma });

describe('what she writes', () => {
  it('⚠️ the thing alone is enough: one of a dish, left over; a supply, gone bad, with nothing said of how much', () => {
    expect(hecha({ platillo: sopa })).toMatchObject({ platillo: 'd2', insumo: null, nombre: 'Sopa de fideo', cantidad: 1, unidad: null, porque: 'sobro' });
    expect(hecha({ insumo: servilletas })).toMatchObject({ insumo: 'i2', platillo: null, cantidad: null, unidad: null, porque: 'echado_a_perder' });
    // Measured by the kilo, and not said how much: no unit is sent alone.
    expect(hecha({ insumo: masa })).toMatchObject({ cantidad: null, unidad: null });
  });
  it('a dish of several sizes asks which; one of a single size does not', () => {
    expect(dice({ platillo: torta })).toEqual({ falta: 'Di de qué tamaño.' });
    expect(hecha({ platillo: torta }, { tamano: 'Grande', cuanto: '3' })).toMatchObject({ tamano: 'Grande', nombre: 'Torta Grande', cantidad: 3 });
    expect(hecha({ platillo: platillo('d4', 'Agua', ['Vaso']) })).toMatchObject({ tamano: 'Vaso' });
  });
  it('what is not right is said, and nothing is sent', () => {
    for (const cuanto of ['', '0', '1.5', '1000', 'dos']) expect(dice({ platillo: sopa }, { cuanto })).toEqual({ falta: 'Escribe cuántos, del 1 al 999.' });
    for (const cuanto of ['0', 'mucho']) expect(dice({ insumo: masa }, { cuanto })).toEqual({ falta: 'Escribe cuánto, como 2 o 2.5, o déjalo vacío.' });
    expect(dice({ insumo: servilletas }, { cuanto: '2' })).toEqual({ falta: 'Di en qué se mide.' });
  });
  it('is found by part of its name, with or without accents; what she does not sell is not offered', () => {
    expect(paraTirar(insumos, menu, '')).toMatchObject({ platillos: [torta, sopa], insumos: [masa, servilletas], mas: 0 });
    expect(paraTirar(insumos, menu, 'MÁSA')).toMatchObject({ platillos: [], insumos: [masa] });
    expect(paraTirar(insumos, undefined, 'mole')).toEqual({ platillos: [], insumos: [], mas: 0 });
  });
  it('goes by the names `0142` reads', () => {
    expect(saveWasteArgs('k1', hecha({ insumo: masa }, { cuanto: '1.5' }), las(10), las(11))).toEqual({
      p_workspace_id: 'k1', p_waste: { id: 'm1', location_id: 'l1', supply_id: 'i1', name: 'Masa', quantity: '1.5', unit: 'kg', reason: 'echado_a_perder', at: las(10).toISOString(), sent: las(11).toISOString() },
    });
  });
});

describe('what was thrown away', () => {
  it('read whole; one that is of nothing, or of a reason it does not know, is the whole unread', () => {
    expect(unaMermaFrom(FILA)).toMatchObject({ platillo: 'd1', tamano: 'Grande', cantidad: 3, porque: 'sobro', desconto: true, quitada: null });
    expect(mermaFrom({ offered: true, all: true, waste: [{ ...FILA, dish_id: null }] })).toBeUndefined();
    expect(mermaFrom({ offered: true, all: true, waste: [{ ...FILA, reason: 'x' }] })).toBeUndefined();
    expect(pagina([FILA]).sigue).toBeNull();
    expect(pagina(Array.from({ length: 30 }, () => FILA)).sigue).toBe(FILA.at);
  });
  it('says what, why, when and who', () => {
    expect(queSeTiro(unaMermaFrom(FILA)!)).toBe('3 × Torta Grande');
    expect(queSeTiro(hecha({ insumo: masa }, { cuanto: '1.5' }))).toBe('Masa · 1.5 kg');
    expect(mermaTexto({ ...unaMermaFrom(FILA)!, quitada: { en: las(11), quien: 'Mari' } }, las(12)).detalle).toBe('No se vendió · Quitado · Mari');
  });
  it('⚠️ is never kept on the phone', () => expect(shouldPersistKey(mermaKey('u1', 'k1'))).toBe(false));
});

describe('with no signal', () => {
  const memoria = (): DeviceStore => {
    const cajon = new Map<string, string>();
    return { getItem: (k: string) => cajon.get(k) ?? null, setItem: (k: string, v: string) => void cajon.set(k, v), removeItem: (k: string) => void cajon.delete(k) } as unknown as DeviceStore;
  };
  const m = hecha({ insumo: masa }, { cuanto: '500', unidad: 'g' });
  it('waits, whole, and is read back as it was; once, though she taps twice', () => {
    const store = memoria();
    const estado = espera(m, espera(m));
    escribirCola(store, estado, las(10));
    expect(mermaEnCola(leerCola(store).envios)).toEqual(mermaEnCola(estado.envios));
    expect(estado.envios).toHaveLength(1);
    expect(porEnviarTexto(estado.envios)).toBe('1 cosa que se tiró por enviar');
    expect(llamadaDe(estado.envios[0], las(11))).toMatchObject({ tipo: 'merma', args: { p_waste: { quantity: '500', unit: 'g' } } });
    expect(mermaNuevaOf({ ...m, platillo: 'd1' })).toBeNull();
  });
  it('⚠️ is taken off what there is right away, and drawn first in the list', () => {
    const envios = mermaEnCola(espera(m).envios);
    expect(aqui(insumosConCola(insumos, envios).insumos[0], 'l1')).toMatchObject({ cantidad: 2.5 });
    expect(aqui(insumosConCola(insumos, mermaEnCola(espera(hecha({ insumo: servilletas })).envios)).insumos[1], 'l1')).toEqual(aqui(servilletas, 'l1'));
    const vista = mermaConCola([pagina([FILA])], envios)!;
    expect(vista.map((x) => x.id)).toEqual(['m1', 'm9']);
    expect(mermaTexto(vista[0], las(12)).detalle).toBe('Se echó a perder · Por enviar');
  });
  it('⚠️ a refusal never drops it, but what will never be taken as it is, which *Hoy* says', () => {
    expect(desenlaceDe({ code: 'TD024', message: 'x' }, 'merma')).toEqual({ tipo: 'esperar' });
    expect(desenlaceDe({ code: '22023', message: 'x' }, 'merma')).toMatchObject({ tipo: 'final' });
  });
  it('⚠️ taken off while it waited, the database is told too: its answer may have been lost, and that it never arrived is as good', async () => {
    const quita = encolar(espera(m), { tipo: 'quita', usuario: 'u1', cocina: 'k1', reserva: `${m.id}:quita`, en: las(11), que: 'merma', cual: m.id });
    expect(quita.envios.map((e) => e.tipo)).toEqual(['quita']);
    const store = memoria();
    escribirCola(store, quita, las(11));
    expect(leerCola(store).envios).toEqual(quita.envios);
    expect(llamadaDe(quita.envios[0]!, las(12))).toEqual({ tipo: 'quitaMerma', args: { p_workspace_id: 'k1', p_waste_id: m.id } });
    const manda = async (error: unknown) => {
      let estado = quita;
      await crearDrenaje({ leer: () => estado, escribir: (e) => (estado = e), usuario: () => 'u1', enviar: () => Promise.reject(error), llego: () => undefined, ahora: () => las(12) }).drenar();
      return estado;
    };
    expect(await manda({ code: '42501', message: 'cancel_waste: there is no such waste at your places' })).toEqual(VACIA);
    expect((await manda({ code: '42501', message: 'cancel_waste: whoever runs the kitchen, or who wrote it that day' })).rechazos).toHaveLength(1);
    expect((await manda(new TypeError('Network request failed'))).envios).toHaveLength(1);
  });
  it('once it lands, it is in the list and off what there is, without another read', async () => {
    const client = new QueryClient();
    client.setQueryData(mermaKey('u1', 'k1'), { pages: [pagina([FILA])], pageParams: [null] });
    client.setQueryData(mermaKey('u1', 'k1', 'l1'), { pages: [pagina([FILA])], pageParams: [null] });
    client.setQueryData(mermaKey('u1', 'k1', 'otra'), { pages: [pagina([])], pageParams: [null] });
    client.setQueryData(insumosKey('u1', 'k1'), insumos);
    const [envio] = espera(m).envios;
    await dibujarLlegada(client, envio, unaMermaFrom({ ...FILA, id: 'm1', supply_id: 'i1', dish_id: null, size_id: null, name: 'Masa', quantity: '500', unit: 'g' }));
    expect(client.getQueryData<MermaLeida>(mermaKey('u1', 'k1'))!.pages[0].merma.map((x) => x.id)).toEqual(['m1', 'm9']);
    expect(client.getQueryData<MermaLeida>(mermaKey('u1', 'k1', 'l1'))!.pages[0].merma).toHaveLength(2);
    expect(client.getQueryData<MermaLeida>(mermaKey('u1', 'k1', 'otra'))!.pages[0].merma).toEqual([]);
    expect(aqui(client.getQueryData<Insumos>(insumosKey('u1', 'k1'))!.insumos[0], 'l1').cantidad).toBe(2.5);
  });
});
