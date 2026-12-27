import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { NO_ES_SU_MESA, VACIA, crearDrenaje, desenlaceDe, encolar, leerCola, llamadaDe, mesasEnCola, rechazoDeMesas, reservaDePaso, temaDe, type EstadoDeCola } from '@/api/cola';
import { CHANGE_SITTING, OPEN_SITTING, conSentada, mesaGuardadaFrom, mesasConCola, mesasFrom, pasoOf, sentadaFrom, type Mesas } from '@/api/mesas';
import { conUnaZona, ponerMesas, type Plano } from '@/lib/plano';
import { alReves, conPaso, conPedidos, grupoEn, gruposDe, mesasDe, minutosEn, nombresDe, pedidosDe, puedeVolver, resumenDe, salaCon, sinLugar, tiempoTexto, type PasoDeMesa, type PedidoDeMesa, type Sentada } from '@/lib/sala';

// ============================================================================
// THE TABLES OF THE DAY. Card 197 of the board, on `0133` and `0134`: every name and word repeated here is in the
// migrations' own text, and what is drawn before it is sent is what the database would answer.
// ============================================================================

const MIGRATIONS = fileURLToPath(new URL('../../supabase/migrations', import.meta.url));
const migracion = (fin: string) => readFileSync(join(MIGRATIONS, readdirSync(MIGRATIONS).find((f) => f.endsWith(fin)) ?? 'none'), 'utf8').replace(/\s+/g, ' ');
const mesasSql = migracion('_the_tables.sql');
const cuentaSql = migracion('_the_bill_of_a_table.sql');

const AT = '2026-12-27T20:00:00.000Z';
const en = (min: number) => new Date(new Date(AT).getTime() + min * 60_000);
let n = 0;
const newId = () => `p${(n += 1)}`;
const plano: Plano = ponerMesas(conUnaZona({ lugarId: 'l', version: 'v', zonas: [] }, 'z'), 'z', 6, (() => { let i = 0; return () => `m${(i += 1)}`; })());
const abrir = (sentada: string, mesa: string, personas: number | null = null): PasoDeMesa => ({ que: 'abrir', sentada, lugarId: 'l', mesas: [mesa], personas });
const pasos = (...lista: PasoDeMesa[]) => lista.map((paso, i) => ({ paso, en: en(i) }));
const dicho = (s: Record<string, unknown> = {}) => ({ id: 'a', location_id: 'l', tables: ['m1'], people: 2, opened_at: AT, by: null, joined_into: null, joined_alone: false, freed_at: null, ...s });

describe('the names and the words, as the migrations write them', () => {
  it('the two functions, and every key a tap sends', () => {
    expect(mesasSql).toContain(`create function public.${OPEN_SITTING}(p_workspace_id uuid, p_sitting jsonb, p_turn uuid default null)`);
    expect(mesasSql).toContain(`create function public.${CHANGE_SITTING}(p_workspace_id uuid, p_sitting_id uuid, p_change jsonb, p_turn uuid default null)`);
    expect(mesasSql).toContain("array['id', 'location_id', 'tables', 'people', 'at']");
    expect(mesasSql).toContain("array['id', 'kind', 'tables', 'with', 'people', 'at']");
    expect(mesasSql).toContain("v_e.kind not in ('mover', 'juntar', 'separar', 'personas', 'liberar', 'reabrir')");
    for (const why of ['ocupada', 'libre', 'abierta', 'sola']) expect(mesasSql).toContain(`'${why}'`);
    for (const key of ['orders', 'total', 'due', 'to_return', 'asked_at', 'waiting']) expect(cuentaSql).toContain(`'${key}'`);
    for (const dice of ['that sitting is not at one of your kitchens', 'you do not work at that place']) {
      expect(mesasSql).toContain(dice);
      expect(NO_ES_SU_MESA.test(dice)).toBe(true);
    }
  });
});

describe('what the database answers', () => {
  it('a sitting with its bill, in centavos; without one, nothing owed', () => {
    expect(sentadaFrom(dicho({ orders: 2, total: '240.50', paid: '40.00', due: '200.50', to_return: '0.00', asked_at: AT, waiting: 1 }))).toMatchObject({ pedidos: 2, total: 24050, debe: 20050, esperan: 1, personas: 2 });
    expect(sentadaFrom(dicho())).toMatchObject({ pedidos: 0, debe: 0, con: null });
  });
  it('⚠️ one it cannot read is the whole answer unread: a taken table is never drawn as free', () => {
    const lugar = { location_id: 'l', version: 'v', areas: [] };
    expect(mesasFrom({ offered: true, places: [lugar], sittings: [dicho()] })?.sentadas).toHaveLength(1);
    expect(mesasFrom({ offered: true, places: [lugar], sittings: [dicho({ due: 12 })] })).toBeUndefined();
    expect(mesasFrom({ offered: true, places: [lugar] })?.sentadas).toEqual([]);
  });
  it('kept, or why not; a word newer than this build is still a no', () => {
    expect(mesaGuardadaFrom({ opened: true, sitting: dicho() })).toMatchObject({ hecho: true, porque: null, libre: false });
    expect(mesaGuardadaFrom({ changed: false, why: 'ocupada', sitting: dicho() })).toMatchObject({ hecho: false, porque: 'ocupada' });
    expect(mesaGuardadaFrom({ changed: false, why: 'nueva', sitting: dicho() })?.porque).toBe('otro');
    expect(mesaGuardadaFrom({ changed: true, sitting: dicho({ freed_at: AT }) })?.libre).toBe(true);
    expect(mesaGuardadaFrom({ changed: true })).toBeUndefined();
  });
});

describe('every tap, drawn before it is sent', () => {
  it('opened, moved, and freed', () => {
    const sala = salaCon([], pasos(abrir('a', 'm1', 3), { que: 'mover', id: 'x', sentada: 'a', mesas: ['m4'] }));
    expect(sala).toMatchObject([{ id: 'a', mesas: ['m4'], personas: 3, desde: en(0) }]);
    expect(conPaso(sala, { que: 'liberar', id: 'y', sentada: 'a' }, en(9))).toEqual([]);
  });
  it('⚠️ two seated at one table are joined and marked, and neither is lost', () => {
    const sala = salaCon([], pasos(abrir('a', 'm1', 2), abrir('b', 'm1', 3)));
    const [grupo, ...mas] = gruposDe(sala);
    expect(mas).toEqual([]);
    expect(grupo).toMatchObject({ raiz: { id: 'a' }, personas: 5, mesas: ['m1'] });
    expect(grupo.otras[0].juntadaSola).toBe(true);
    // Their table is taken by the others: they need another one to separate.
    expect(puedeVolver(grupo, grupo.otras[0])).toBe(false);
    expect(gruposDe(conPaso(sala, { que: 'separar', id: 'x', sentada: 'b', mesas: ['m2'] }, en(3)))).toHaveLength(2);
  });
  it('nobody moves over somebody else; to a table of their own group, yes', () => {
    const sala = salaCon([], pasos(abrir('a', 'm1'), abrir('b', 'm2')));
    expect(conPaso(sala, { que: 'mover', id: 'x', sentada: 'a', mesas: ['m2'] }, en(3))).toBe(sala);
    const juntas = conPaso(sala, { que: 'juntar', id: 'x', sentada: 'a', con: 'b' }, en(3));
    expect(conPaso(juntas, { que: 'mover', id: 'y', sentada: 'a', mesas: ['m2'] }, en(4))).not.toBe(juntas);
  });
  it('joined, those who were with them go along: one level; freed, all of them', () => {
    const sala = salaCon([], pasos(abrir('a', 'm1'), abrir('b', 'm2'), abrir('c', 'm3'), { que: 'juntar', id: 'x', sentada: 'b', con: 'a' }, { que: 'juntar', id: 'y', sentada: 'a', con: 'c' }));
    expect(sala.map((s) => s.con)).toEqual(['c', 'c', null]);
    const [grupo] = gruposDe(sala);
    expect(grupo.mesas).toEqual(['m3', 'm1', 'm2']);
    expect(conPaso(sala, { que: 'liberar', id: 'z', sentada: grupo.raiz.id }, en(9))).toEqual([]);
    expect(conPaso(sala, { que: 'juntar', id: 'w', sentada: 'a', con: 'b' }, en(9))).toBe(sala);
  });
  it('what is about people who are not there changes nothing', () => {
    for (const que of ['liberar', 'reabrir'] as const) expect(salaCon([], pasos({ que, id: 'x', sentada: 'no' }))).toEqual([]);
  });
  it('⚠️ freed and put back with no signal, all of them are there as they were; not if others sat down there since', () => {
    const debe = sentadaFrom(dicho({ orders: 2, due: '450.00' })) as Sentada;
    const sala = [debe, ...salaCon([], pasos(abrir('b', 'm2'))).map((s) => ({ ...s, con: 'a' }))];
    const ida: PasoDeMesa = { que: 'liberar', id: 'x', sentada: 'a' };
    const vuelta: PasoDeMesa = { que: 'reabrir', id: 'y', sentada: 'a' };
    expect(salaCon(sala, pasos(ida))).toEqual([]);
    expect(salaCon(sala, pasos(ida, vuelta))).toEqual(sala);
    expect(salaCon(sala, pasos(ida, abrir('n', 'm2'), vuelta)).map((s) => s.id)).toEqual(['n']);
    expect(salaCon(sala, pasos(ida, vuelta, ida))).toEqual([]);
  });
  it('⚠️ one freed alone comes back with whoever they are with now, or on its own', () => {
    const sala = salaCon([], pasos(abrir('a', 'm1'), abrir('b', 'm2'), abrir('c', 'm3'), { que: 'juntar', id: 'j', sentada: 'b', con: 'a' }));
    const sola: PasoDeMesa = { que: 'liberar', id: 'x', sentada: 'b' };
    const vuelta: PasoDeMesa = { que: 'reabrir', id: 'y', sentada: 'b' };
    const conDe = (...entre: PasoDeMesa[]) => salaCon(sala, pasos(sola, ...entre, vuelta)).find((s) => s.id === 'b')?.con;
    expect([conDe(), conDe({ que: 'juntar', id: 'k', sentada: 'a', con: 'c' }), conDe({ que: 'liberar', id: 'l', sentada: 'a' })]).toEqual(['a', 'c', null]);
  });
  it('undone: moved back, separated, opened again; a table she opened is only freed', () => {
    const sala = salaCon([], pasos(abrir('a', 'm1'), abrir('b', 'm2')));
    const ida: PasoDeMesa[] = [{ que: 'mover', id: 'x', sentada: 'a', mesas: ['m5'] }, { que: 'juntar', id: 'x', sentada: 'a', con: 'b' }];
    for (const paso of ida) {
      const vuelta = alReves(paso, sala, newId);
      expect(vuelta, paso.que).not.toBeNull();
      expect(conPaso(conPaso(sala, paso, en(3)), vuelta as PasoDeMesa, en(4)), paso.que).toEqual(sala);
    }
    expect(alReves({ que: 'liberar', id: 'x', sentada: 'a' }, sala, newId)).toMatchObject({ que: 'reabrir', sentada: 'a' });
    expect(alReves(abrir('n', 'm3'), sala, newId)).toBeNull();
    const conOtra = salaCon(sala, pasos(abrir('c', 'm3'), { que: 'juntar', id: 'w', sentada: 'c', con: 'a' }));
    expect(alReves({ que: 'juntar', id: 'x', sentada: 'a', con: 'b' }, conOtra, newId)).toBeNull();
  });
});

describe('what a table owes, with what is still on this phone', () => {
  const pedido = (id: string, p: Partial<PedidoDeMesa> = {}): PedidoDeMesa => ({ id, sentada: 'a', sinEnviar: false, cancelado: false, cancelaEspera: false, entregado: false, total: 10000, debe: 10000, pidioEn: en(3), ...p });
  const leida = (s: Record<string, unknown>) => sentadaFrom(dicho(s)) as Sentada;
  const con = (s: Sentada, ...pedidos: PedidoDeMesa[]) => conPedidos([s], pedidos)[0];
  const una = leida({ orders: 1, total: '100.00', paid: '0.00', due: '100.00', to_return: '0.00', asked_at: AT, waiting: 1 });

  it('an order just taken is in the amount before it is sent, and landing changes nothing', () => {
    const antes = con(una, pedido('x'), pedido('y', { sinEnviar: true, total: 5000, debe: 5000, pidioEn: en(9) }));
    expect(antes).toMatchObject({ pedidos: 2, total: 15000, debe: 15000, esperan: 2, pidioEn: en(9) });
    // Landed in the list, while the room's own read is still the one from before.
    expect(con(una, pedido('x'), pedido('y', { total: 5000, debe: 5000, pidioEn: en(9) }))).toEqual(antes);
    expect(con(conPaso([], abrir('a', 'm1'), en(0))[0], pedido('y', { sinEnviar: true }))).toMatchObject({ pedidos: 1, debe: 10000 });
  });
  it('charged or cancelled on this phone, it is no longer owed; what one is given back does not pay another', () => {
    expect(con(una, pedido('x', { debe: 0 }))).toMatchObject({ debe: 0, esperan: 1 });
    expect(con(una, pedido('x', { cancelado: true, cancelaEspera: true, total: 0, debe: 0 }))).toMatchObject({ pedidos: 0, debe: 0, esperan: 0 });
    expect(con(una, pedido('x'), pedido('y', { debe: -2000, entregado: true }))).toMatchObject({ debe: 10000, porDevolver: 2000, esperan: 1 });
  });
  it('⚠️ with orders the list does not have, the database\'s amount stays and gains only what is on this phone', () => {
    const tres = leida({ orders: 3, total: '300.00', paid: '0.00', due: '300.00', to_return: '0.00', asked_at: AT, waiting: 0 });
    expect(con(tres, pedido('x'))).toMatchObject({ pedidos: 3, debe: 30000, esperan: 0 });
    expect(con(tres, pedido('x'), pedido('y', { sinEnviar: true }))).toMatchObject({ pedidos: 4, debe: 40000, esperan: 1 });
    expect(con(una, pedido('x', { debe: null }))).toMatchObject({ debe: 10000 });
    // One cancelled long ago is in this list and not in that count; one whose cancelling is still here is in both.
    expect(con(una, pedido('vieja', { cancelado: true, total: 0, debe: 0 }))).toMatchObject({ pedidos: 1, debe: 10000 });
    expect(con(una, pedido('x', { sentada: 'otra' }))).toBe(una);
  });
  it('freeing them carries the orders of all who are together, and the phone keeps them written down', () => {
    const sala = salaCon([], pasos(abrir('a', 'm1'), abrir('b', 'm2'), { que: 'juntar', id: 'j', sentada: 'b', con: 'a' }));
    const ids = pedidosDe(gruposDe(sala)[0], [pedido('x'), pedido('y', { sentada: 'b' }), pedido('z', { sentada: 'c' }), pedido('w', { sentada: null })]);
    expect(ids).toEqual(['x', 'y']);
    const paso: PasoDeMesa = { que: 'liberar', id: 'l1', sentada: 'a', pedidos: ids };
    expect(pasoOf(JSON.parse(JSON.stringify(paso)))).toEqual(paso);
    expect(pasoOf({ que: 'liberar', id: 'l1', sentada: 'a' })).toEqual({ que: 'liberar', id: 'l1', sentada: 'a' });
  });
});

describe('what is said of them', () => {
  const con = (parte: Partial<Sentada>, s: Sentada): Sentada => ({ ...s, ...parte });
  const [a, b] = salaCon([], pasos(abrir('a', 'm1'), abrir('b', 'm2')));
  it('one bill for a group, and the room counted by its tables', () => {
    const grupos = gruposDe([con({ debe: 10000, pedidos: 1 }, a), con({ debe: 5000, pedidos: 2, con: 'a' }, b)]);
    expect(grupos).toHaveLength(1);
    expect(grupos[0]).toMatchObject({ debe: 15000, pedidos: 3 });
    expect(resumenDe(plano.zonas, grupos)).toEqual({ mesas: 6, ocupadas: 2, debe: 15000 });
    expect(nombresDe(mesasDe(plano, grupos[0].mesas))).toBe('Mesa 1 y Mesa 2');
    expect(grupoEn(grupos, 'm2')).toBe(grupos[0]);
  });
  it('⚠️ people whose table was taken off the plan are still told', () => {
    expect(sinLugar(plano, gruposDe([con({ mesas: ['ya-no'] }, a), b])).map((g) => g.raiz.id)).toEqual(['a']);
  });
  it('how long, whatever the clock of the phone says', () => {
    expect([0, 32, 60, 65, 135].map(tiempoTexto)).toEqual(['Ahora', '32 min', '1 h 00', '1 h 05', '2 h 15']);
    expect(minutosEn(en(5), en(0))).toBe(0);
  });
});

describe('⚠️ with no signal: on the phone, in order, and each one once', () => {
  const usuario = 'u';
  const cocina = 'k';
  const poner = (estado: EstadoDeCola, paso: PasoDeMesa, min: number) => encolar(estado, { tipo: 'mesa', usuario, cocina, reserva: reservaDePaso(paso), en: en(min), paso });
  const tres = [abrir('a', 'm1', 2), { que: 'mover', id: 'x', sentada: 'a', mesas: ['m2'] }, { que: 'liberar', id: 'y', sentada: 'a' }] as const;
  const llena = tres.reduce((e, paso, i) => poner(e, paso, i), VACIA);
  const base: Mesas = { seOfrece: true, planos: [plano], sentadas: [] };
  const drena = async (enviar: (que: string) => unknown) => {
    let estado = llena;
    const mandadas: string[] = [];
    const r = await crearDrenaje({
      leer: () => estado,
      escribir: (e) => void (estado = e),
      usuario: () => usuario,
      enviar: async (llamada) => {
        const args = llamada.args as unknown as { p_sitting?: { id: string }; p_change?: { kind: string } };
        const que = args.p_change?.kind ?? 'abrir';
        mandadas.push(que);
        return enviar(que);
      },
      llego: () => undefined,
      ahora: () => en(20),
    }).drenar();
    return { estado, mandadas, r };
  };
  const si = () => mesaGuardadaFrom({ changed: true, sitting: dicho() });

  it('each tap goes with its own moment, and the same one twice is one', () => {
    expect(llamadaDe(llena.envios[0])).toEqual({ tipo: 'abreMesa', args: { p_workspace_id: 'k', p_sitting: { id: 'a', location_id: 'l', tables: ['m1'], people: 2, at: en(0).toISOString() } } });
    expect(llamadaDe(llena.envios[1])).toEqual({ tipo: 'cambiaMesa', args: { p_workspace_id: 'k', p_sitting_id: 'a', p_change: { id: 'x', kind: 'mover', tables: ['m2'], at: en(1).toISOString() } } });
    expect(poner(llena, tres[1], 5).envios).toHaveLength(3);
    expect(new Set(llena.envios.map((e) => e.reserva)).size).toBe(3);
    expect(new Set(llena.envios.map(temaDe)).size).toBe(1);
  });
  it('written down and read back, it is the same; a tap this build does not know is passed over', () => {
    const guardado = new Map<string, string>([['cocina.cola', JSON.stringify({ forma: 1, ...llena })]]);
    const store = { getItem: (k: string) => guardado.get(k) ?? null, setItem: () => undefined, removeItem: () => undefined };
    expect(leerCola(store as never).envios).toEqual(llena.envios);
    expect(pasoOf({ que: 'bailar', id: 'x', sentada: 'a' })).toBeNull();
    expect(pasoOf({ que: 'mover', id: 'x', sentada: 'a', mesas: [] })).toBeNull();
  });
  it('drawn over the read, and with signal all go in the order she tapped them', async () => {
    expect(mesasConCola(base, mesasEnCola(llena.envios.slice(0, 2))).sentadas).toMatchObject([{ id: 'a', mesas: ['m2'] }]);
    expect(mesasConCola(base, mesasEnCola(llena.envios)).sentadas).toEqual([]);
    const { estado, mandadas } = await drena(si);
    expect(mandadas).toEqual(['abrir', 'mover', 'liberar']);
    expect(estado).toEqual(VACIA);
  });
  it('⚠️ one the database could not take holds the others: nothing is freed before it was opened', async () => {
    const { estado, mandadas } = await drena(() => Promise.reject({ code: '57014', message: 'timeout' }));
    expect(mandadas).toEqual(['abrir']);
    expect(estado.envios).toHaveLength(3);
  });
  it('somebody got there first: said until her next tap, and the rest goes on', async () => {
    const { estado, mandadas } = await drena((que) => (que === 'mover' ? mesaGuardadaFrom({ changed: false, why: 'ocupada', sitting: dicho() }) : si()));
    expect(mandadas).toHaveLength(3);
    expect(rechazoDeMesas(estado, usuario, cocina, en(21))?.resultado).toBe('ocupada');
    expect(poner(estado, abrir('n', 'm5'), 22).rechazos).toEqual([]);
  });
  it('freed already from another phone is as she wanted: nothing is said', async () => {
    const { estado } = await drena((que) => (que === 'liberar' ? mesaGuardadaFrom({ changed: false, why: 'libre', sitting: dicho({ freed_at: AT }) }) : si()));
    expect(estado).toEqual(VACIA);
  });
  it('no longer hers to do is final, and never her sign-in', () => {
    expect(desenlaceDe({ code: 'TD040', message: '' }).tipo).toBe('final');
    expect(desenlaceDe({ code: '42501', message: 'change_sitting: that sitting is not at one of your kitchens' }).tipo).toBe('final');
  });
  it('the answer is drawn: hers as she is now, or gone with those joined to her', () => {
    const [a, b] = salaCon([], pasos(abrir('a', 'm1'), abrir('b', 'm2'), { que: 'juntar', id: 'x', sentada: 'b', con: 'a' }));
    const mesas = { ...base, sentadas: [a, b] };
    const libre = mesaGuardadaFrom({ changed: true, sitting: dicho({ freed_at: AT }) });
    const movida = mesaGuardadaFrom({ changed: true, sitting: dicho({ tables: ['m6'] }) });
    expect(libre && conSentada(mesas, libre)?.sentadas).toEqual([]);
    expect(movida && conSentada(mesas, movida)?.sentadas?.find((s) => s.id === 'a')?.mesas).toEqual(['m6']);
  });
});
