// Cards 203 and 204: her supplies, between the phone and `0131` (`@/api/insumos`), what waits of them (`@/api/cola`) and what
// *Insumos* draws (`@/lib/insumos`). The database's half is `supabase/tests/0131_…`, and the two together
// `docs/checks/203-supplies-contract.sh`.
import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';

import { YA_HAY_UNO, anotadoFrom, insumoFrom, insumosFrom, insumosKey, markSupplyArgs, saveSuppliesArgs, type Dicho, type Insumo, type Insumos } from '@/api/insumos';
import { VACIA, crearDrenaje, desenlaceDe, encolar, escribirCola, insumosEnCola, leerCola, llamadaDe, rechazosDeInsumos, temaDe, type Nuevo } from '@/api/cola';
import { dibujarLlegada } from '@/api/llegada';
import type { Platillo, Platillos } from '@/api/platillos';
import type { LoQueUsa } from '@/api/servicios';
import { anotadoTexto, aqui, cuantoDice, cuantoTexto, cuantosFaltan, debiaTexto, enUnidad, enVentasTexto, insumosConCola, insumosEnVivo, listaParaMandar, loLlevan, loLlevanTexto, nombresDe, paraAgregar, rechazoTexto, usaInsumos } from '@/lib/insumos';
import type { DeviceStore } from '@/lib/store';
import { ES } from '@/strings';

const las = (h: number, min = 0) => new Date(2026, 11, 27, h, min);
const NADA = { state: null, at: null, by: null };
const fila = (id: string, name: string, place: object = NADA, parte: object = {}) => ({ id, name, unit: null, by_quantity: false, away: false, places: [{ location_id: 'l1', ...place }], ...parte });
const CONTADO = { state: 'hay', at: las(9).toISOString(), by: 'Ana', minimum: '2', needs_count: false, quantity: '3.5', real: '3.5', counted_at: las(9).toISOString(), before: null };
const kilos = (place: object = CONTADO) => fila('i2', 'Jitomate', place, { unit: 'kg', by_quantity: true });
const RESPUESTA = { offered: true, changes: true, supplies: [fila('i1', 'Aceite', { state: 'poco', at: las(8).toISOString(), by: 'Mari' }), kilos(), fila('i3', 'Tortillas')] };
const leidos = (r: object = RESPUESTA) => insumosFrom(r) as Insumos;

const dice = (insumo: string, id: string, dicho: Dicho, en = las(10)): Nuevo => ({ usuario: 'u1', cocina: 'k1', tipo: 'insumo', reserva: `${insumo}:insumo:${id}`, en, marca: { id, insumo, lugar: 'l1', dicho } });
const cola = (...nuevos: Nuevo[]) => nuevos.reduce(encolar, VACIA);
const tras = (de: Insumos, ...nuevos: Nuevo[]) => insumosConCola(de, insumosEnCola(cola(...nuevos).envios));
const uno = (de: Insumos, id: string): Insumo => de.insumos.find((i) => i.id === id)!;
const cuanto = (que: 'conteo' | 'entrada' | 'salida', cantidad: number, unidad: 'kg' | 'g' | 'pza' = 'kg'): Dicho => ({ que, cantidad, unidad, porque: null });

function almacen(): DeviceStore {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } as unknown as DeviceStore;
}

describe('the answer read', () => {
  it('each with how it stands, and how much only where it is counted', () => {
    const r = leidos();
    expect(r).toMatchObject({ seOfrece: true, cambia: true });
    expect(uno(r, 'i1')).toMatchObject({ nombre: 'Aceite', unidad: null, porCantidad: false, lugares: [{ estado: 'poco', quien: 'Mari', cantidad: null, faltaContar: false }] });
    expect(uno(r, 'i2').lugares[0]).toMatchObject({ estado: 'hay', minimo: 2, cantidad: 3.5, real: 3.5, faltaContar: false, antes: null });
  });

  it('a field it needs and cannot read is the whole answer unread', () => {
    const { needs_count: _n, ...sin } = CONTADO;
    for (const mala of [null, { ...RESPUESTA, offered: 1 }, { ...RESPUESTA, supplies: [kilos(sin)] }, { ...RESPUESTA, supplies: [fila('i1', 'Aceite', { ...NADA, state: 'mucho' })] }, { ...RESPUESTA, supplies: [kilos({ ...CONTADO, quantity: 3.5 })] }]) {
      expect(insumosFrom(mala)).toBeUndefined();
    }
  });

  it('what was said of one: thirty and there may be more, from the last one\'s moment as it was written', () => {
    const k = (n: number) => ({ id: `m${n}`, kind: 'conteo', state: null, quantity: '3', unit: 'kg', expected: '4', reason: null, at: `2026-12-27T10:00:00.${100000 + n}+00:00`, by: 'Ana' });
    expect(anotadoFrom([k(1)])).toMatchObject({ sigue: null, anotado: [{ que: 'conteo', cantidad: 3, debia: 4 }] });
    expect(anotadoFrom(Array.from({ length: 30 }, (_, n) => k(n)))?.sigue).toBe('2026-12-27T10:00:00.100029+00:00');
    expect(anotadoFrom([{ ...k(1), kind: 'otro' }])).toBeUndefined();
  });
});

describe('what is asked', () => {
  it('⚠️ a mark says when it was tapped and when it is sent, both by the phone', () => {
    const { envios } = cola(dice('i1', 'm1', { que: 'estado', estado: 'no_hay' }, las(10)));
    expect(llamadaDe(envios[0]!, las(12)).args).toEqual({ p_workspace_id: 'k1', p_mark: { id: 'm1', supply_id: 'i1', location_id: 'l1', kind: 'estado', state: 'no_hay', at: las(10).toISOString(), sent: las(12).toISOString() } });
    expect(markSupplyArgs('k1', { id: 'm2', insumo: 'i2', lugar: 'l1', dicho: { que: 'salida', cantidad: 0.1 + 0.2, unidad: 'kg', porque: 'Se usó' } }, las(1), las(1)).p_mark).toMatchObject({ kind: 'salida', quantity: '0.3', unit: 'kg', reason: 'Se usó' });
  });

  it('each of her list whole, and a minimum taken off as none', () => {
    const args = saveSuppliesArgs('k1', { insumos: [{ id: 'i1', nombre: 'Aceite', unidad: 'l', porCantidad: true, guardado: false }], minimos: [{ insumo: 'i1', lugar: 'l1', minimo: 1.5 }, { insumo: 'i2', lugar: 'l1', minimo: null }] });
    expect(args.p_changes).toEqual({ supplies: [{ id: 'i1', name: 'Aceite', unit: 'l', by_quantity: true, away: false }], minimums: [{ supply_id: 'i1', location_id: 'l1', minimum: '1.5' }, { supply_id: 'i2', location_id: 'l1', minimum: null }] });
    expect(YA_HAY_UNO).toBe('TD042');
  });
});

describe('what waits', () => {
  it('⚠️ of hay, poco, no hay tapped in a row only the last waits; a count and what went out all do, in order', () => {
    const c = cola(dice('i1', 'm1', { que: 'estado', estado: 'poco' }), dice('i2', 'm2', { que: 'estado', estado: 'poco' }), dice('i1', 'm3', { que: 'estado', estado: 'no_hay' }), dice('i2', 'm4', cuanto('conteo', 5)), dice('i2', 'm5', cuanto('salida', 1)), dice('i2', 'm6', cuanto('salida', 1)));
    expect(insumosEnCola(c.envios).map((e) => e.marca.id)).toEqual(['m2', 'm3', 'm4', 'm5', 'm6']);
    expect(c.envios.map(temaDe)).toEqual(['i2', 'i1', 'i2', 'i2', 'i2']);
  });

  it('is read back after a restart, and what it cannot read is left out', () => {
    const store = almacen();
    const c = cola(dice('i1', 'm1', { que: 'estado', estado: 'poco' }), dice('i2', 'm2', cuanto('conteo', 2.5)));
    escribirCola(store, c, las(11));
    expect(leerCola(store).envios).toEqual(c.envios);
    escribirCola(store, { envios: [{ ...c.envios[1], marca: { id: 'm2', insumo: 'i2', lugar: 'l1', dicho: { que: 'conteo', cantidad: -1, unidad: 'kg' } } } as never], rechazos: [] }, las(11));
    expect(leerCola(store).envios).toEqual([]);
  });

  it('is drawn over what was read, as the database will say it', () => {
    expect(aqui(uno(tras(leidos(), dice('i3', 'm1', { que: 'estado', estado: 'no_hay' })), 'i3'), 'l1')).toMatchObject({ estado: 'no_hay', en: las(10), quien: null, faltaContar: false });
    const de = (...nuevos: Nuevo[]) => aqui(uno(tras(leidos(), ...nuevos), 'i2'), 'l1');
    expect(de(dice('i2', 'a', cuanto('salida', 1500, 'g')))).toMatchObject({ cantidad: 2, estado: 'poco', faltaContar: false });
    expect(de(dice('i2', 'a', cuanto('salida', 5)))).toMatchObject({ cantidad: 0, real: -1.5, estado: 'no_hay', faltaContar: true });
    // ⚠️ Below nothing there was something not written: what comes in then is all there, never less.
    expect(de(dice('i2', 'a', cuanto('salida', 5)), dice('i2', 'b', cuanto('entrada', 2)))).toMatchObject({ cantidad: 2, real: 2, faltaContar: false });
    const corto = uno(tras(leidos(), dice('i2', 'a', cuanto('salida', 5))), 'i2');
    expect([cuantoTexto(corto, aqui(corto, 'l1')), ES.insumos.bajoCero('1.5 kg')]).toEqual([ES.insumos.porContar, 'Se vendió o salió 1.5 kg más de lo que había anotado. Cuéntalo para saber cuánto queda.']);
    // Said by eye after a count: how much there is is no longer known, and what there was stays said.
    expect(de(dice('i2', 'a', { que: 'estado', estado: 'poco' }))).toMatchObject({ estado: 'poco', cantidad: null, faltaContar: true, antes: 3.5 });
    expect(de(dice('i2', 'a', { que: 'estado', estado: 'poco' }), dice('i2', 'b', cuanto('entrada', 1)))).toMatchObject({ estado: 'poco', cantidad: null });
    expect(de(dice('i2', 'a', { que: 'estado', estado: 'poco' }), dice('i2', 'b', cuanto('conteo', 1)))).toMatchObject({ estado: 'poco', cantidad: 1, antes: null, faltaContar: false });
  });

  it('⚠️ landed, it is what the database answered; refused for good, it is said by its name', async () => {
    const client = new QueryClient();
    const key = insumosKey('u1', 'k1');
    client.setQueryData(key, leidos());
    const [envio] = cola(dice('i3', 'm1', { que: 'estado', estado: 'poco' })).envios;
    await dibujarLlegada(client, envio!, insumoFrom(fila('i3', 'Tortillas', { state: 'no_hay', at: las(11).toISOString(), by: 'Luis' })));
    expect(aqui(uno(client.getQueryData<Insumos>(key)!, 'i3'), 'l1')).toMatchObject({ estado: 'no_hay', quien: 'Luis' });

    expect(desenlaceDe({ code: '22023', message: 'mark_supply: Jitomate is not measured in that' }, 'insumo')).toEqual({ tipo: 'final', falla: 'cambio' });
    expect(desenlaceDe({ code: '42501', message: 'mark_supply: there is no such supply' }, 'insumo')).toMatchObject({ tipo: 'final' });
    expect(desenlaceDe({ code: '42501', message: 'permission denied for function mark_supply' }, 'insumo')).toEqual({ tipo: 'sesion' });
    let estado = cola(dice('i2', 'm1', cuanto('conteo', 3)));
    const enviado: unknown[] = [];
    await crearDrenaje({
      leer: () => estado,
      escribir: (e) => void (estado = e),
      usuario: () => 'u1',
      enviar: (l) => {
        enviado.push((l.args as { p_mark: { sent: string } }).p_mark.sent);
        return Promise.reject(Object.assign(new Error('no'), { code: '22023', message: 'mark_supply: Jitomate is not measured in that' }));
      },
      llego: () => undefined,
      ahora: () => las(13),
    }).drenar();
    expect(enviado).toEqual([las(13).toISOString()]);
    const [r] = rechazosDeInsumos(estado, 'u1', 'k1', las(14));
    expect(rechazoTexto(r!, leidos())).toContain('de Jitomate');
    // Said again, it is no longer drawn.
    expect(encolar(estado, dice('i2', 'm2', cuanto('conteo', 3))).rechazos).toEqual([]);
  });
});

describe('what she reads', () => {
  it('how much, in her words', () => {
    const l = (parte: object) => aqui(uno(leidos({ ...RESPUESTA, supplies: [kilos({ ...CONTADO, ...parte })] }), 'i2'), 'l1');
    const i = uno(leidos(), 'i2');
    expect(cuantoTexto(i, l({}))).toBe('3.5 kg');
    expect(cuantoTexto(i, l({ quantity: null, real: null, needs_count: true }))).toBe('Falta contarlo');
    expect(cuantoTexto(i, l({ quantity: null, real: null, needs_count: true, before: '4' }))).toBe('Antes había 4 kg');
    expect([enUnidad(1.5, 'kg', 'g'), enUnidad(250, 'ml', 'l'), enUnidad(1, 'kg', 'pza')]).toEqual([1500, 0.25, null]);
  });

  it('what was said of it: a count that was off says what there should have been', () => {
    const k = (parte: object) => anotadoFrom([{ id: 'm', kind: 'conteo', state: null, quantity: '3', unit: 'pza', expected: '3', reason: null, at: las(9).toISOString(), by: 'Ana', ...parte }])!.anotado[0]!;
    expect([anotadoTexto(k({})), debiaTexto(k({}))]).toEqual(['Se contaron 3 piezas', null]);
    expect(debiaTexto(k({ expected: '1' }))).toBe('Debía haber 1 pieza');
    expect(debiaTexto(k({ expected: '-2' }))).toBe('Había salido más de lo anotado');
    expect(debiaTexto(k({ expected: null }))).toBeNull();
    expect(anotadoTexto(k({ kind: 'entrada', expected: null }))).toBe('Entró: 3 piezas');
    expect(anotadoTexto(k({ kind: 'estado', state: 'poco', quantity: null, unit: null, expected: null }))).toBe('Queda poco');
  });
});

describe('what the orders took of it', () => {
  it('since it was counted, and before a count; nothing where they took nothing', () => {
    const l = (parte: object) => ({ ...uno(leidos({ ...RESPUESTA, supplies: [kilos({ ...CONTADO, ...parte })] }), 'i2').lugares[0]!, unidad: 'kg' as const });
    expect(enVentasTexto(l({ sold: '1.5', wasted: '0.3' }))).toEqual(['En ventas: 1.5 kg', 'En pedidos cancelados ya hechos: 0.3 kg']);
    expect(enVentasTexto(l({ sold: '1.5', wasted: '0' }))).toEqual(['En ventas: 1.5 kg']);
    expect([enVentasTexto(l({ sold: '0', wasted: '0' })), enVentasTexto(l({}))]).toEqual([[], []]);
    const k = anotadoFrom([{ id: 'm', kind: 'conteo', state: null, quantity: '3', unit: 'kg', expected: '3', sold: '2', wasted: '0', reason: null, at: las(9).toISOString(), by: 'Ana' }])!.anotado[0]!;
    expect(enVentasTexto(k)).toEqual(['En ventas: 2 kg']);
  });

  it('⚠️ counted again on this phone, nothing has been sold since', () => {
    const r = leidos({ ...RESPUESTA, supplies: [kilos({ ...CONTADO, sold: '1.5', wasted: '0.3' })] });
    expect(aqui(uno(tras(r, dice('i2', 'm1', cuanto('conteo', 2))), 'i2'), 'l1')).toMatchObject({ cantidad: 2, vendido: 0, cancelado: 0 });
    expect(aqui(uno(tras(r, dice('i2', 'm1', cuanto('entrada', 2))), 'i2'), 'l1')).toMatchObject({ cantidad: 5.5, vendido: 1.5, cancelado: 0.3 });
  });
});

describe('what is made with it', () => {
  const HOY = '2026-12-27';
  const platillo = (id: string, parte: Partial<Platillo> = {}): Platillo => ({
    id, categoria: null, nombre: id, descripcion: null, foto: null, precio: 7500, dias: null, desde: null, hasta: null, activo: true, orden: 0, version: 1, noHay: null, tamanos: [], grupos: [], ...parte,
  });
  const tamano = (id: string, noHay: string | null = null) => ({ id, nombre: id, precio: 5000, noHay });
  const menu = (sopa: Partial<Platillo> = {}, comida: Partial<Platillo> = {}): Platillos => ({
    seOfrecen: true, hoy: HOY, categorias: [],
    platillos: [platillo('Sopa', sopa), platillo('Comida', { tamanos: [tamano('Media'), tamano('Completa')], grupos: ['g'], ...comida }), platillo('Torta')],
    grupos: [{ id: 'g', nombre: 'Guisado', minimo: 1, maximo: 1, orden: 0, version: 1, opciones: [{ id: 'Tinga', nombre: 'Tinga', extra: 0, noHay: null }, { id: 'Mole', nombre: 'Mole', extra: 0, noHay: null }] }],
  });
  const usado = (...en: (readonly [string, string])[]) => uno(leidos({ ...RESPUESTA, supplies: [fila('i1', 'Pollo', NADA, { used_in: en.map(([kind, of]) => ({ kind, of })) })] }), 'i1');
  const dichos = (de: ReturnType<typeof usado>, m: Platillos) => loLlevan(de, m, HOY).map((x) => [x.que, x.nombre, x.hay]);

  it('dishes, sizes and options by the names of her menu, each with its own switch', () => {
    expect(dichos(usado(['opcion', 'Tinga'], ['tamano', 'Completa'], ['platillo', 'Sopa']), menu())).toEqual([['platillo', 'Sopa', true], ['tamano', 'Comida Completa', true], ['opcion', 'Tinga', true]]);
    // Its dish takes it whatever the size: once is enough.
    expect(dichos(usado(['platillo', 'Comida'], ['tamano', 'Completa']), menu())).toEqual([['platillo', 'Comida', true]]);
    expect(dichos(usado(), menu())).toEqual([]);
    expect(loLlevan(usado(['platillo', 'Sopa']), undefined, HOY)).toEqual([]);
  });

  it('⚠️ out by its own mark can be put back from here; not on sale, or out for something else, is not shown', () => {
    expect(dichos(usado(['platillo', 'Sopa']), menu({ noHay: HOY }))).toEqual([['platillo', 'Sopa', false]]);
    expect(dichos(usado(['platillo', 'Sopa']), menu({ noHay: '2026-12-26' }))).toEqual([['platillo', 'Sopa', true]]);
    expect(dichos(usado(['platillo', 'Sopa'], ['opcion', 'Tinga']), menu({ activo: false }, { activo: false }))).toEqual([]);
    expect(dichos(usado(['platillo', 'Comida']), menu({}, { tamanos: [tamano('Media', HOY), tamano('Completa', HOY)] }))).toEqual([]);
  });

  it('⚠️ its line is there whether there is any or not, so no row moves; only with none it says what is still sold', () => {
    const llevan = loLlevan(usado(['platillo', 'Sopa'], ['opcion', 'Tinga']), menu({ noHay: HOY }), HOY);
    expect(loLlevanTexto('hay', llevan)).toEqual({ sigue: false, texto: 'Lo llevan: Sopa, Tinga' });
    expect(loLlevanTexto('no_hay', llevan)).toEqual({ sigue: true, texto: 'Siguen a la venta: Tinga' });
    expect(loLlevanTexto('no_hay', llevan.map((x) => ({ ...x, hay: false })))).toEqual({ sigue: false, texto: 'Lo llevan: Sopa, Tinga' });
    expect(loLlevanTexto('no_hay', [])).toBeNull();
  });
});

describe('what is missing', () => {
  const r = leidos({ ...RESPUESTA, supplies: [...RESPUESTA.supplies.slice(0, 1), kilos({ ...CONTADO, quantity: '1.5', real: '1.5', state: 'poco' }), fila('i3', 'Tortillas', { ...NADA, state: 'no_hay' }), fila('i4', 'Gas', { ...NADA, state: 'no_hay' }, { away: true })] });

  it('is sent as plain words: there is none first, and nobody named', () => {
    expect(cuantosFaltan(r, 'l1')).toBe(3);
    expect(listaParaMandar(r, 'l1', 'Fonda Ana', las(12))).toBe('Falta comprar para Fonda Ana, 27 de diciembre\n\nYa no hay:\n- Tortillas\n\nQueda poco:\n- Aceite\n- Jitomate (quedan 1.5 kg)');
    // What she takes off goes with its heading, when it was the only one under it.
    expect(listaParaMandar(r, 'l1', 'Fonda Ana', las(12), new Set(['i3']))).not.toContain('Ya no hay');
  });

  it('its tile: how many and which, or that nothing is, or none said yet', () => {
    expect(insumosEnVivo(r, 'l1')).toEqual({ valor: 'Faltan 3', detalle: 'Tortillas, Aceite y 1 más', porHacer: true });
    expect(insumosEnVivo(leidos({ ...RESPUESTA, supplies: [kilos()] }), 'l1')).toMatchObject({ valor: 'No falta nada', porHacer: false });
    expect(insumosEnVivo(leidos({ ...RESPUESTA, supplies: [fila('i3', 'Tortillas')] }), 'l1')).toMatchObject({ valor: '1 insumo', detalle: 'Di de cuáles hay' });
    expect(insumosEnVivo(leidos({ ...RESPUESTA, supplies: [] }), 'l1')).toBeNull();
  });
});

describe('what she typed', () => {
  it('one a line or between commas, each once, without the dash of a list she pasted', () => {
    expect(nombresDe('Tortillas\n- Aceite, jitomate;\n\n  tortillas  \n• Papel   de baño')).toEqual(['Tortillas', 'Aceite', 'jitomate', 'Papel de baño']);
    expect(nombresDe(' \n, ')).toEqual([]);
  });

  it('⚠️ one taken off comes back as it was, and one already there is left alone', () => {
    const r = leidos({ ...RESPUESTA, supplies: [kilos(), fila('i4', 'Gas', NADA, { away: true, unit: 'kg', by_quantity: true, places: [] })] });
    expect(paraAgregar(r, ['jitomate', 'gas', 'Sal'], () => 'nuevo')).toEqual([
      { id: 'i4', nombre: 'Gas', unidad: 'kg', porCantidad: true, guardado: false },
      { id: 'nuevo', nombre: 'Sal', unidad: null, porCantidad: false, guardado: false },
    ]);
  });

  it('a quantity the database takes, or nothing', () => {
    expect(['2', '2.5', '0,250', ' 12 '].map((t) => cuantoDice(t, null))).toEqual([2, 2.5, 0.25, 12]);
    expect(['', '-1', '1.2345', 'dos', '1234567', '1.'].map((t) => cuantoDice(t, null))).toEqual([null, null, null, null, null, null]);
  });
});

it('hers only while she uses it and this build carries it', () => {
  const usa = (estado: 'on' | 'off'): LoQueUsa => ({ elecciones: { insumos: { estado, desde: las(1) } }, ofrecidos: ['insumos'], proximamente: false, pedidosDeMenu: 0 }) as LoQueUsa;
  expect([usaInsumos(usa('on')), usaInsumos(usa('off')), usaInsumos(undefined), usaInsumos(usa('on'), [])]).toEqual([true, false, false, false]);
});
