import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { KITCHEN_TICKETS, MARK_LINES, SAVE_STATIONS, comandaFrom, comandasConCola, comandasFrom, conComanda, estacionesPayload, marcaOf, type Comandas } from '@/api/comandas';
import { VACIA, crearDrenaje, desenlaceDe, encolar, escribirCola, leerCola, llamadaDe, temaDe, type EstadoDeCola } from '@/api/cola';
import { conMarcas, deQuien, enColumnas, lineasEn, lineasVisibles, relojDe, relojTexto, revisarEstaciones, tablero, terminadas, type Comanda, type Estacion, type LineaDeComanda } from '@/lib/comandas';

const T0 = new Date('2026-12-27T19:00:00Z');
const min = (n: number) => new Date(T0.getTime() + n * 60_000);
const linea = (id: string, mas: Partial<LineaDeComanda> = {}): LineaDeComanda => ({
  id, nombre: `Plato ${id}`, tamano: null, cantidad: 1, nota: null, opciones: [], estacionId: null, agregadaEn: T0, hechaEn: null, canceladaEn: null, porque: null, ...mas,
});
const comanda = (id: string, lineas: readonly LineaDeComanda[], mas: Partial<Comanda> = {}): Comanda => ({
  id, folio: id, canal: 'mostrador', comer: 'aqui', etiqueta: null, nota: null, mesas: [], tomadaEn: T0, paraLas: null, entregadaEn: null, canceladaEn: null, porque: null, lineas, ...mas,
});
const cocina: Estacion = { id: 'coc', nombre: 'Cocina', categorias: ['c1'] };
const barra: Estacion = { id: 'bar', nombre: 'Barra', categorias: ['c2'] };
const ids = (xs: readonly { comanda: Comanda }[]) => xs.map((x) => x.comanda.id).join('');

describe('card 210: what the kitchen has to make', () => {
  it('what is due first is first; green, then close to, then late', () => {
    const cs = [comanda('b', [linea('1', { agregadaEn: min(4) })], { tomadaEn: min(4) }), comanda('a', [linea('2')])];
    expect(ids(tablero(cs, null, [], min(12)))).toBe('ab');
    const prisa = (m: number) => relojDe(cs[1], cs[1].lineas, min(m)).prisa;
    expect([prisa(4), prisa(5), prisa(9.9), prisa(10)]).toEqual(['bien', 'pronto', 'pronto', 'tarde']);
  });

  it('⚠️ the clock counts from what is still to make: a flan asked for later is new', () => {
    const c = comanda('a', [linea('1', { hechaEn: min(8) }), linea('2', { agregadaEn: min(40) })]);
    expect(relojDe(c, c.lineas, min(41))).toMatchObject({ minutos: 1, prisa: 'bien' });
  });

  it('one for an hour of its own is late when it passes, and says the hour; what is asked for after has its own clock', () => {
    const c = comanda('a', [linea('1')], { paraLas: min(60) });
    const reloj = relojDe(c, c.lineas, min(30));
    expect(reloj.prisa).toBe('bien');
    expect(relojTexto(c, reloj, min(0))).toMatch(/^\d{1,2}:00$/);
    expect(relojDe(c, c.lineas, min(56)).prisa).toBe('pronto');
    expect(relojDe(c, c.lineas, min(60)).prisa).toBe('tarde');
    const luego = comanda('a', [linea('1', { agregadaEn: min(70) })], { paraLas: min(60) });
    expect(relojTexto(luego, relojDe(luego, luego.lineas, min(72)), min(72))).toBe('2 min');
    expect(ids(tablero([c, comanda('b', [linea('9', { agregadaEn: min(30) })])], null, [], min(31)))).toBe('ba');
  });

  it('each station sees its own, and ⚠️ what belongs to none or to one taken off is at every one', () => {
    const c = comanda('a', [linea('1', { estacionId: 'coc' }), linea('2', { estacionId: 'bar' }), linea('3'), linea('4', { estacionId: 'ya-no' })]);
    const ver = (e: string | null) => lineasEn(c, e, [cocina, barra]).map((l) => l.id).join('');
    expect([ver(null), ver('coc'), ver('bar')]).toEqual(['1234', '134', '234']);
  });

  it('a station that finished its part has it among the finished, while the other still has it to make', () => {
    const c = comanda('a', [linea('1', { estacionId: 'coc' }), linea('2', { estacionId: 'bar', hechaEn: min(3) })]);
    const es = [cocina, barra];
    expect([ids(tablero([c], 'coc', es, min(4))), ids(tablero([c], 'bar', es, min(4))), ids(terminadas([c], 'bar', es)), ids(terminadas([c], 'coc', es)), ids(terminadas([c], null, es))]).toEqual(['a', '', 'a', '', '']);
  });

  it('what was cancelled while it was to make stays in sight; made before, or changed for the same food, it does not', () => {
    const quitada = { canceladaEn: min(2) };
    expect(lineasVisibles([linea('1', { ...quitada, porque: 'Ya no quiso' }), linea('2')]).map((l) => l.id)).toEqual(['1', '2']);
    expect(lineasVisibles([linea('1', { ...quitada, hechaEn: min(1), porque: 'x' }), linea('2')]).map((l) => l.id)).toEqual(['2']);
    expect(lineasVisibles([linea('1', { ...quitada, nombre: 'Mole' }), linea('2', { nombre: 'Mole' })]).map((l) => l.id)).toEqual(['2']);
    expect(lineasVisibles([linea('1', { ...quitada, nombre: 'Mole' }), linea('2', { nombre: 'Tinga' })]).map((l) => l.id)).toEqual(['1', '2']);
  });

  it('a whole order cancelled is in sight ten minutes if something of it was to make; one handed over is not', () => {
    const c = comanda('a', [linea('1')], { canceladaEn: min(5), porque: 'Se fue' });
    expect(tablero([c], null, [], min(14))[0].cancelada).toBe(true);
    expect(tablero([c], null, [], min(15))).toEqual([]);
    expect(tablero([comanda('b', [linea('1', { hechaEn: min(1) })], { canceladaEn: min(5) })], null, [], min(6))).toEqual([]);
    expect(tablero([comanda('d', [linea('1')], { entregadaEn: min(2) })], null, [], min(6))).toEqual([]);
    expect(terminadas([c], null, [])).toEqual([]);
  });

  it('⚠️ one handed over is not among the finished: put back from there, nobody would see it to make', () => {
    const hecha = [linea('1', { hechaEn: min(1) })];
    expect(ids(terminadas([comanda('a', hecha), comanda('b', hecha, { entregadaEn: min(2) })], null, []))).toBe('a');
  });

  it('read from left to right in as many columns as fit', () => {
    expect(enColumnas([1, 2, 3, 4, 5], 2)).toEqual([[1, 3, 5], [2, 4]]);
    expect(enColumnas([1], 0)).toEqual([[1]]);
  });

  it('it is named by its tables, or how it goes out, and whose it is', () => {
    expect(deQuien(comanda('a', [], { mesas: ['4', 'Ventana'] }))).toBe('Mesa 4, Ventana');
    expect(deQuien(comanda('a', [], { comer: 'domicilio', etiqueta: 'Ana', canal: 'rappi' }))).toBe('A domicilio · Ana · Rappi');
  });

  it('stations have a name each, and no two the same', () => {
    expect(revisarEstaciones([{ id: '1', nombre: 'Barra' }, { id: '2', nombre: ' ' }])).toBe('faltaNombre');
    expect(revisarEstaciones([{ id: '1', nombre: 'Barra' }, { id: '2', nombre: 'barra ' }])).toBe('repetida');
    expect(revisarEstaciones([])).toBeNull();
  });
});

const AT = '2026-12-27T19:00:00+00:00';
const dicha = (mas: Record<string, unknown> = {}, lin: Record<string, unknown> = {}) => ({
  id: 'o1', folio: '7', channel: 'mesa', eat: 'aqui', label: null, tables: ['4'], note: null, taken_at: AT, due_at: null, delivered_at: null, cancelled_at: null, cancel_reason: null,
  lines: [{ id: 'l1', name: 'Mole', size: 'Media', quantity: 2, note: 'sin cebolla', choices: ['Tinga'], station_id: 'coc', added_at: AT, made_at: null, cancelled_at: null, cancel_reason: null, ...lin }],
  ...mas,
});

describe('card 210: as Postgres says it', () => {
  it('reads an order; ⚠️ one it cannot read is the whole answer unread', () => {
    expect(comandaFrom(dicha())).toMatchObject({ folio: '7', mesas: ['4'], lineas: [{ cantidad: 2, tamano: 'Media', opciones: ['Tinga'], hechaEn: null }] });
    expect(comandasFrom({ offered: true, stations: [], tickets: [dicha(), dicha({}, { made_at: 'ayer' })] })).toBeUndefined();
    expect(comandasFrom({ offered: false, stations: [], tickets: [] })).toEqual({ seOfrece: false, estaciones: [], comandas: [] });
  });

  it('the names it calls are those of `0136`, with its arguments', () => {
    const sql = readFileSync(path.resolve(__dirname, '../../supabase/migrations/0136_the_kitchen_screen.sql'), 'utf8');
    expect(sql).toContain(`create function public.${KITCHEN_TICKETS}(p_workspace_id uuid)`);
    expect(sql).toContain(`create function public.${MARK_LINES}(p_workspace_id uuid, p_order_id uuid, p_mark jsonb, p_turn uuid default null)`);
    expect(sql).toContain(`create function public.${SAVE_STATIONS}(p_workspace_id uuid, p_stations jsonb, p_turn uuid default null)`);
    expect(sql).toContain("array['lines', 'made', 'at']");
    expect(sql).toContain("array['id', 'name', 'categories']");
    expect(Object.keys(estacionesPayload([cocina])[0])).toEqual(['id', 'name', 'categories']);
  });
});

describe('card 210: a mark waits on the phone', () => {
  const base = { usuario: 'u', cocina: 'k' };
  const poner = (e: EstadoDeCola, n: string, pedido: string, lineas: string[], hecho: boolean, m: number) =>
    encolar(e, { tipo: 'comanda', ...base, reserva: `${pedido}:${n}`, en: min(m), marca: { pedido, lineas, hecho } });
  const leidas: Comandas = { seOfrece: true, estaciones: [], comandas: [comandaFrom(dicha()) as Comanda] };

  it('it is drawn at once, taken back too, with the moment of the tap', () => {
    const cola = poner(poner(VACIA, '1', 'o1', ['l1'], true, 1), '2', 'o1', ['l1'], false, 2);
    const envios = cola.envios.map((e) => ({ marca: (e as unknown as { marca: never }).marca, en: e.en }));
    expect(comandasConCola(leidas, envios.slice(0, 1)).comandas[0].lineas[0].hechaEn).toEqual(min(1));
    expect(comandasConCola(leidas, envios).comandas[0].lineas[0].hechaEn).toBeNull();
    expect(llamadaDe(cola.envios[0])).toEqual({ tipo: 'comanda', args: { p_workspace_id: 'k', p_order_id: 'o1', p_mark: { lines: ['l1'], made: true, at: min(1).toISOString() } } });
  });

  it('a line cancelled meanwhile is not made by a tap', () => {
    const c = { ...leidas.comandas[0], lineas: [linea('l1', { canceladaEn: min(1) })] };
    expect(conMarcas([c], [{ marca: { pedido: 'o1', lineas: ['l1'], hecho: true }, en: min(2) }])[0].lineas[0].hechaEn).toBeNull();
  });

  it('it is written on the phone and read back; one with no lines is not', () => {
    const datos = new Map<string, string>();
    const store = { getItem: (k: string) => datos.get(k) ?? null, setItem: (k: string, v: string) => void datos.set(k, v), removeItem: (k: string) => void datos.delete(k) };
    const cola = poner(VACIA, '1', 'o1', ['l1'], true, 1);
    escribirCola(store as never, cola, T0);
    expect(leerCola(store as never)).toEqual(cola);
    expect(marcaOf({ pedido: 'o1', lineas: [], hecho: true })).toBeNull();
  });

  it('⚠️ those of one order go in their order: one that waits holds the later ones, and not another order\'s', async () => {
    let estado = poner(poner(poner(VACIA, '1', 'o1', ['l1'], true, 1), '2', 'o1', ['l1'], false, 2), '3', 'o2', ['l9'], true, 3);
    expect(estado.envios.map(temaDe)).toEqual(['o1', 'o1', 'o2']);
    const mandadas: string[] = [];
    const drenaje = crearDrenaje({
      leer: () => estado, escribir: (e) => void (estado = e), usuario: () => 'u', llego: () => undefined, ahora: () => T0,
      enviar: async (l) => {
        const a = l.args as { p_order_id: string; p_mark: { made: boolean } };
        mandadas.push(`${a.p_order_id} ${a.p_mark.made}`);
        if (a.p_order_id === 'o1') throw { code: '55P03', message: 'busy' };
        return comandaFrom(dicha());
      },
    });
    expect((await drenaje.drenar()).stop).toBe('failed');
    expect(mandadas).toEqual(['o1 true', 'o2 true']);
    expect(estado.envios).toHaveLength(2);
  });

  it('an order no longer at her kitchen is the last word', () => {
    expect(desenlaceDe({ code: '42501', message: 'mark_lines: that order is not at one of your kitchens' })).toMatchObject({ tipo: 'final' });
    expect(desenlaceDe({ code: '42501', message: 'permission denied for function mark_lines' })).toEqual({ tipo: 'sesion' });
  });

  it('what it answers replaces what was drawn', () => {
    const hecha = comandaFrom(dicha({}, { made_at: AT })) as Comanda;
    expect(conComanda(leidas, hecha)?.comandas[0].lineas[0].hechaEn).toEqual(T0);
  });
});
