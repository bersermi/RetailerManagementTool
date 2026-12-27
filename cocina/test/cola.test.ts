import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import type { Reserva, SobreElVecino } from '@/api/apartados';
import { descuentoNuevoOf, type DevolucionNueva, type EstadoDePedido, type Pedido } from '@/api/pedidos';
import { devolucionesDe, loYaPedido, porDevolver } from '@/lib/pedidos';
import { avisoDeLaHoja, comoVuelveTexto, faltaPinTexto, laQuePide, otroDescuento, otroDescuentoTexto, porPedir, type HojaDePin, type PorPedir } from '@/lib/porAutorizar';
import {
  COLA_FORMA,
  COLA_KEY,
  NO_ES_DE_SU_COCINA,
  RECHAZO_MS,
  VACIA,
  autorizado,
  crearDrenaje,
  pedidosEnCola,
  permisoDe,
  soltado,
  deLaCocina,
  desenlaceDe,
  encolar,
  entregaEsperando,
  NO_ES_SU_COCINA_DE_TARJETA,
  esDeTarjeta,
  escaneosEnCola,
  noDio,
  losQueNoEntran,
  noEntroDe,
  sigueAqui,
  porEnviarSolos,
  rechazosDeTarjeta,
  escribirCola,
  leerCola,
  llamadaDe,
  rechazoDe,
  rechazoDePedido,
  reservasConCola,
  vecinosConCola,
  type Envio,
  type EstadoDeCola,
  type Llamada,
  type Nuevo,
} from '@/api/cola';
import { marcaDe, ordenesDe, porEnviarTexto } from '@/lib/apartados';
import { ES } from '@/strings';
import { timedOutError } from '@/lib/plazo';
import type { DeviceStore } from '@/lib/store';

// ============================================================================
// THE HANDOVER WITH NO SIGNAL — HER QUEUE. Plan task `10.5b-iv-b` (`@/api/cola`).
//
// ⚠️ THE FAILURES THIS ROW EXISTS FOR ARE INVISIBLE ON A SCREEN AND IN CI'S DATABASE
// CHECK ALIKE: a handover lost or sent twice, a thumb sent ahead of its handover, a
// change of thumb overwritten by the send it replaced, a queue stuck behind one order,
// a session that was not renewed taken for a refusal. Each is run here against a store
// in memory and a database that answers what it is told to — the real database's
// answers are `docs/checks/10.5b-iv-a-handover-contract.sh`'s (its groups for this row).
// ============================================================================

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const MIGRATIONS = join(ROOT, 'supabase/migrations');

function memoria(): DeviceStore & { readonly datos: Map<string, string> } {
  const datos = new Map<string, string>();
  return {
    datos,
    getItem: (k) => datos.get(k) ?? null,
    setItem: (k, v) => void datos.set(k, v),
    removeItem: (k) => void datos.delete(k),
  };
}

const T0 = new Date('2026-11-10T20:30:00.000Z');
const at = (min: number) => new Date(T0.getTime() + min * 60_000);

const entrega = (reserva: string, min = 0, extra: Partial<Nuevo> = {}): Nuevo =>
  ({ tipo: 'entrega', usuario: 'u1', cocina: 'k1', reserva, en: at(min), ...extra }) as Nuevo;
const pulgar = (reserva: string, arriba: boolean, etiquetas: string[], min = 0, extra: Partial<Nuevo> = {}): Nuevo =>
  ({ tipo: 'pulgar', usuario: 'u1', cocina: 'k1', reserva, en: at(min), arriba, etiquetas, ...extra }) as Nuevo;

const cola = (...nuevos: Nuevo[]): EstadoDeCola => nuevos.reduce(encolar, VACIA);

describe('what is queued — at most one of each per order', () => {
  it('a handover is queued with her moment; a second for the same order changes nothing (the database keeps the first)', () => {
    const una = cola(entrega('r1', 0));
    expect(una.envios).toEqual([{ tipo: 'entrega', usuario: 'u1', cocina: 'k1', reserva: 'r1', en: at(0).toISOString(), version: 1 }]);
    expect(encolar(una, entrega('r1', 5)).envios).toEqual(una.envios);
  });

  it('a second thumb replaces the first’s content, keeping its moment and its place — and raises its version', () => {
    const c = cola(entrega('r1'), pulgar('r1', true, ['a_tiempo'], 1), entrega('r2', 2), pulgar('r1', false, ['tarde', 'a_tiempo'], 3));
    expect(c.envios.map((e) => `${e.tipo}:${e.reserva}`)).toEqual(['entrega:r1', 'pulgar:r1', 'entrega:r2']);
    expect(c.envios[1]).toMatchObject({ arriba: false, etiquetas: ['tarde'], en: at(1).toISOString(), version: 2 });
  });

  it('labels as the database takes them: those of the thumb’s side, and No se presentó alone', () => {
    expect(cola(pulgar('r1', true, ['amable', 'pago', 'a_tiempo'])).envios[0]).toMatchObject({ etiquetas: ['a_tiempo', 'amable'] });
    expect(cola(pulgar('r1', false, ['no_se_presento', 'tarde'])).envios[0]).toMatchObject({ etiquetas: ['no_se_presento'] });
  });

  it('⚠️ Sí pasó clears a No se presentó still waiting for the same order — `0080`’s handover deletes that thumb', () => {
    const c = cola(pulgar('r1', false, ['no_se_presento']), pulgar('r2', false, ['no_se_presento']), entrega('r1', 1));
    expect(c.envios.map((e) => `${e.tipo}:${e.reserva}`)).toEqual(['pulgar:r2', 'entrega:r1']);
    // A thumb down after a handover is a thumb about the handover, and stays.
    const d = cola(entrega('r3'), pulgar('r3', false, ['tarde']), entrega('r3', 2));
    expect(d.envios.map((e) => `${e.tipo}:${e.reserva}`)).toEqual(['entrega:r3', 'pulgar:r3']);
  });

  it('another login’s sends are its own — the same order handed over by two logins is two sends', () => {
    const c = cola(entrega('r1'), entrega('r1', 1, { usuario: 'u2' }));
    expect(c.envios).toHaveLength(2);
    expect(deLaCocina(c, 'u1', 'k1')).toHaveLength(1);
    expect(deLaCocina(c, 'u1', 'k2')).toHaveLength(0);
    expect(deLaCocina(c, null, 'k1')).toHaveLength(0);
  });

  it('trying again clears the refusal drawn on that order and kind', () => {
    const conRechazo: EstadoDeCola = { envios: [], rechazos: [{ usuario: 'u1', cocina: 'k1', reserva: 'r1', tipo: 'pulgar', falla: 'cambio', en: at(0).toISOString() }] };
    expect(encolar(conRechazo, entrega('r1')).rechazos).toHaveLength(1);
    expect(encolar(conRechazo, pulgar('r1', true, [])).rechazos).toHaveLength(0);
  });
});

describe('what is sent — each function’s arguments, with her phone’s moment', () => {
  it('a handover is `hand_over_reservation`’s; a thumb `rate_neighbour`’s; No se presentó its own', () => {
    const [e, p, n] = cola(entrega('r1', 0), pulgar('r2', true, ['amable'], 1), pulgar('r3', false, ['no_se_presento'], 2)).envios;
    expect(llamadaDe(e)).toEqual({ tipo: 'entrega', args: { p_id: 'r1', p_at: at(0).toISOString() } });
    expect(llamadaDe(p)).toEqual({ tipo: 'pulgar', args: { p_reservation_id: 'r2', p_up: true, p_labels: ['amable'], p_at: at(1).toISOString() } });
    expect(llamadaDe(n)).toEqual({ tipo: 'pulgar', args: { p_reservation_id: 'r3', p_up: false, p_labels: ['no_se_presento'], p_at: at(2).toISOString() } });
  });
});

function reserva(id: string, extra: Partial<Reserva> = {}): Reserva {
  return {
    id,
    ofertaId: 'o1',
    codigo: '347',
    dia: '2026-11-10',
    hora: at(15),
    guardadaHasta: at(90),
    creadaEn: at(-60),
    canceladaEn: null,
    canceladaPorLaCocina: false,
    entregadaEn: null,
    recogidaEn: null,
    pago: 'efectivo',
    comer: 'llevar',
    platos: [{ lineaDeOferta: 1, nombre: 'Mole', sorpresa: false, cantidad: 1, precioCentavos: 6000, desechableCentavos: null }],
    cobroCentavos: 6000,
    desechablesCentavos: 0,
    ...extra,
  };
}

const ana: SobreElVecino = { vecino: { nombre: 'Ana R.', calificacion: null }, pulgar: null, calificarHasta: at(90 + 24 * 60) };

describe('drawn over the read — what waits is what she sees', () => {
  it('a waiting handover: the order handed over at her moment, never before it was made, a recorded one kept', () => {
    const envios = cola(entrega('r1', 2), entrega('r2', 2), entrega('r3', 2)).envios;
    const [r1, r2, r3, r4] = reservasConCola(
      [reserva('r1'), reserva('r2', { creadaEn: at(5) }), reserva('r3', { entregadaEn: at(1) }), reserva('r4')],
      envios,
    );
    expect(r1.entregadaEn).toEqual(at(2));
    expect(r2.entregadaEn).toEqual(at(5));
    expect(r3.entregadaEn).toEqual(at(1));
    expect(r4.entregadaEn).toBeNull();
    expect(entregaEsperando(envios, 'r1')).toBe(true);
    expect(entregaEsperando(envios, 'r4')).toBe(false);
  });

  it('a waiting thumb is the thumb: its name kept, changeable for 24 hours from the first moment — a person’s, never the clock’s', () => {
    const v = vecinosConCola({ r1: ana }, cola(entrega('r1'), pulgar('r1', true, ['a_tiempo'], 3)).envios, [reserva('r1')]);
    expect(v.r1).toEqual({
      vecino: ana.vecino,
      pulgar: { arriba: true, etiquetas: ['a_tiempo'], dadoEn: at(3), cambiarHasta: at(3 + 24 * 60), reloj: false },
      calificarHasta: null,
    });
    // A change of a thumb the database already holds keeps that thumb's moment, as `rate_neighbour` does.
    const ya = { ...ana, pulgar: { arriba: true, etiquetas: [], dadoEn: at(1), cambiarHasta: at(1 + 24 * 60), reloj: false } };
    expect(vecinosConCola({ r1: ya }, cola(pulgar('r1', false, ['tarde'], 9)).envios, []).r1.pulgar).toMatchObject({ arriba: false, dadoEn: at(1) });
    // An order whose neighbour was never read still takes it, nameless.
    expect(vecinosConCola({}, cola(pulgar('r9', true, [])).envios, []).r9.vecino).toBeNull();
  });

  it('⚠️ a waiting handover opens her thumb as the database will once it lands — until her window’s end plus 24 hours (the review of `10.5b-iv-b`)', () => {
    // A pending order's copy carries no `rate_until`: `reservation_neighbours` sends it once collected or released.
    const pendiente: SobreElVecino = { ...ana, calificarHasta: null };
    const handed = vecinosConCola({ r1: pendiente }, cola(entrega('r1', 2)).envios, [reserva('r1')]);
    expect(handed.r1).toEqual({ vecino: ana.vecino, pulgar: null, calificarHasta: at(90 + 24 * 60) });
    // The orders as drawn, then: Calificar, and on the tab's count.
    const [orden] = ordenesDe(reservasConCola([reserva('r1')], cola(entrega('r1', 2)).envios), handed, at(3));
    expect(marcaDe(orden, at(3))).toBe('porCalificar');
    // With no name — her account gone — nothing to rate, as the database says.
    expect(vecinosConCola({ r1: { vecino: null, pulgar: null, calificarHasta: null } }, cola(entrega('r1')).envios, [reserva('r1')]).r1.calificarHasta).toBeNull();
    // A no-show cleared by Sí pasó opens it too.
    const noShow: SobreElVecino = { ...pendiente, pulgar: { arriba: false, etiquetas: ['no_se_presento'], dadoEn: at(91), cambiarHasta: at(91 + 1440), reloj: false } };
    expect(vecinosConCola({ r1: noShow }, cola(entrega('r1', 95)).envios, [reserva('r1')]).r1).toMatchObject({ pulgar: null, calificarHasta: at(90 + 24 * 60) });
  });

  it('what waits, in words — and a refusal drawn on its order for a day', () => {
    expect(porEnviarTexto(cola(entrega('a'), entrega('b'), pulgar('a', true, [])).envios)).toBe('2 entregas y 1 calificación por enviar');
    expect(porEnviarTexto(cola(pulgar('a', true, [])).envios)).toBe('1 calificación por enviar');
    expect(porEnviarTexto([])).toBeNull();
    // Wera's sentence for what waits on the phone, word for word — and in the singular for one.
    const wera = readFileSync(join(ROOT, 'app/src/strings.ts'), 'utf8').match(/unsentNote: '([^']*)'/)?.[1];
    expect(ES.cola.seEnvian(2)).toBe(wera);
    expect(ES.cola.seEnvian(1)).toBe('Todavía está en este teléfono. Se envía sola cuando vuelve la señal.');
    const c: EstadoDeCola = { envios: [], rechazos: [{ usuario: 'u1', cocina: 'k1', reserva: 'r1', tipo: 'pulgar', falla: 'cambio', en: at(0).toISOString() }] };
    expect(rechazoDe(c, 'u1', 'r1', at(10))?.falla).toBe('cambio');
    expect(rechazoDe(c, 'u2', 'r1', at(10))).toBeNull();
    expect(rechazoDe(c, 'u1', 'r1', new Date(at(0).getTime() + RECHAZO_MS))).toBeNull();
  });
});

describe('when a send fails — which failures wait, and which are the database’s last word', () => {
  it('no answer: the drain stops — a dead link, and a request over its time limit', () => {
    expect(desenlaceDe(new TypeError('Network request failed'))).toEqual({ tipo: 'senal' });
    expect(desenlaceDe({ message: 'TypeError: Network request failed', code: '' })).toEqual({ tipo: 'senal' });
    expect(desenlaceDe(timedOutError(30_000))).toEqual({ tipo: 'senal' });
    expect(desenlaceDe({ name: 'AuthRetryableFetchError', message: 'x' })).toEqual({ tipo: 'senal' });
  });

  it('⚠️⚠️ a 42501 is final ONLY with the functions’ own message — with no session, the client roles’ “permission denied” is her sign-in, and waits', () => {
    expect(desenlaceDe({ code: '42501', message: 'hand_over_reservation: that reservation is not at one of your kitchens' })).toEqual({ tipo: 'final', falla: 'sesion' });
    expect(desenlaceDe({ code: '42501', message: 'rate_neighbour: that reservation is not at one of your kitchens' })).toEqual({ tipo: 'final', falla: 'sesion' });
    expect(desenlaceDe({ code: '42501', message: 'permission denied for function hand_over_reservation' })).toEqual({ tipo: 'sesion' });
    expect(desenlaceDe({ code: '42501', message: 'rate_neighbour requires an authenticated caller' })).toEqual({ tipo: 'sesion' });
    expect(desenlaceDe({ code: 'PGRST301', message: 'JWT expired' })).toEqual({ tipo: 'sesion' });
  });

  it('the pattern is the migrations’ text: both functions, as the database runs them, refuse with it', () => {
    const files = readdirSync(MIGRATIONS).filter((f) => f.endsWith('.sql')).sort();
    for (const fn of ['hand_over_reservation', 'rate_neighbour']) {
      // The rule itself: `0120` moved the handover's to `servicio` and wrote a public one that calls it, which `0124` made again.
      const pattern = new RegExp(`create (or replace )?function (public|servicio)\\.${fn}\\(`, 'i');
      const last = files.filter((f) => {
        const sql = readFileSync(join(MIGRATIONS, f), 'utf8');
        return pattern.test(sql) && !new RegExp(`(alter|drop) function public\\.${fn}\\(`).test(sql);
      }).pop() as string;
      const text = readFileSync(join(MIGRATIONS, last), 'utf8');
      const body = text.slice(text.search(pattern), text.indexOf('$$;', text.search(pattern)));
      expect(body, fn).toMatch(new RegExp(`'${fn}: that ${NO_ES_DE_SU_COCINA.source}'\\s*using errcode = '42501'`));
    }
  });

  it('the database’s last word on the send: a label that cannot be true, nothing to rate, a value it cannot read', () => {
    expect(desenlaceDe({ code: '22023', message: 'x' })).toEqual({ tipo: 'final', falla: 'cambio' });
    expect(desenlaceDe({ code: 'TD022', message: 'x' })).toEqual({ tipo: 'final', falla: 'yaNoSeCalifica' });
    expect(desenlaceDe({ code: '22P02', message: 'x' })).toEqual({ tipo: 'final', falla: 'otra' });
  });

  it('anything else waits — for that order only, never the whole queue', () => {
    expect(desenlaceDe({ code: 'PGRST002', message: 'schema cache' })).toEqual({ tipo: 'esperar' });
    expect(desenlaceDe({ code: '57014', message: 'canceling statement' })).toEqual({ tipo: 'esperar' });
    expect(desenlaceDe('?')).toEqual({ tipo: 'esperar' });
  });
});

describe('kept on the phone', () => {
  it('written whole under its own key, read back the same — a refusal older than a day dropped', () => {
    const store = memoria();
    const c: EstadoDeCola = {
      ...cola(entrega('r1'), pulgar('r1', true, ['amable'])),
      rechazos: [
        { usuario: 'u1', cocina: 'k1', reserva: 'r2', tipo: 'entrega', falla: 'sesion', en: at(0).toISOString() },
        { usuario: 'u1', cocina: 'k1', reserva: 'r3', tipo: 'entrega', falla: 'sesion', en: at(-25 * 60).toISOString() },
      ],
    };
    const escrito = escribirCola(store, c, at(1));
    expect(escrito.rechazos.map((r) => r.reserva)).toEqual(['r2']);
    expect(JSON.parse(store.datos.get(COLA_KEY) as string).forma).toBe(COLA_FORMA);
    expect(leerCola(store)).toEqual(escrito);
  });

  it('a blob of another shape, or that will not parse, is an empty queue — and a send it cannot read is left out, never the queue', () => {
    const store = memoria();
    store.datos.set(COLA_KEY, JSON.stringify({ forma: COLA_FORMA + 1, envios: [{ tipo: 'entrega' }] }));
    expect(leerCola(store)).toEqual(VACIA);
    store.datos.set(COLA_KEY, '{');
    expect(leerCola(store)).toEqual(VACIA);
    store.datos.set(COLA_KEY, JSON.stringify({ forma: COLA_FORMA, envios: [{ tipo: 'nada' }, ...cola(entrega('r1')).envios], rechazos: [] }));
    expect(leerCola(store).envios.map((e) => e.reserva)).toEqual(['r1']);
    expect(leerCola(undefined)).toEqual(VACIA);
  });
});

/** A database that answers each call as the test says, and the ports around it, over a store in memory. */
function banco(responde: (llamada: Llamada, n: number) => unknown | Promise<unknown>, usuario: string | null = 'u1') {
  const store = memoria();
  const enviadas: Llamada[] = [];
  const llegadas: Envio[] = [];
  const login = { actual: usuario };
  const puertos = {
    leer: () => leerCola(store),
    escribir: (e: EstadoDeCola) => void escribirCola(store, e, T0),
    usuario: () => login.actual,
    enviar: async (llamada: Llamada) => {
      enviadas.push(llamada);
      const r = await responde(llamada, enviadas.length);
      if (r instanceof Error || (typeof r === 'object' && r !== null && 'code' in r)) throw r;
      return r;
    },
    llego: async (envio: Envio) => {
      // ⚠️ Drawn into the cache BEFORE it leaves the queue — and awaited: a read in flight is cancelled first.
      await Promise.resolve();
      expect(leerCola(store).envios.some((e) => e.tipo === envio.tipo && e.reserva === envio.reserva)).toBe(true);
      llegadas.push(envio);
    },
    ahora: () => T0,
  };
  const encola = (...nuevos: Nuevo[]) => escribirCola(store, nuevos.reduce(encolar, leerCola(store)), T0);
  return { store, enviadas, llegadas, puertos, encola, login, drenaje: crearDrenaje(puertos) };
}

const quien = (l: Llamada) =>
  `${l.tipo}:${'p_id' in l.args ? l.args.p_id : 'p_reservation_id' in l.args ? l.args.p_reservation_id : 'p_order_id' in l.args ? l.args.p_order_id : 'p_payment_id' in l.args ? l.args.p_payment_id : 'p_code' in l.args ? l.args.p_code : 'p_till_id' in l.args ? l.args.p_till_id : 'p_till' in l.args ? l.args.p_till.id : 'p_sitting' in l.args ? l.args.p_sitting.id : 'p_sitting_id' in l.args ? l.args.p_change.id : 'p_mark' in l.args ? l.args.p_mark.id : 'p_purchase' in l.args ? l.args.p_purchase.id : 'p_waste' in l.args ? l.args.p_waste.id : 'p_purchase_id' in l.args ? l.args.p_purchase_id : 'p_waste_id' in l.args ? l.args.p_waste_id : l.args.p_order.id}`;

describe('the drain', () => {
  it('sends in the order she made them and empties the queue — `drained`', async () => {
    const b = banco(() => 'recogido');
    b.encola(entrega('r1'), pulgar('r1', true, ['a_tiempo']), entrega('r2'));
    expect(await b.drenaje.drenar()).toEqual({ stop: 'drained', llegaron: 3, rechazados: 0 });
    expect(b.enviadas.map(quien)).toEqual(['entrega:r1', 'pulgar:r1', 'entrega:r2']);
    expect(leerCola(b.store).envios).toEqual([]);
  });

  it('⚠️ no signal: it stops at once, nothing removed, the rest not tried — `failed`, and the ladder tries again', async () => {
    const b = banco(() => new TypeError('Network request failed'));
    b.encola(entrega('r1'), entrega('r2'));
    expect(await b.drenaje.drenar()).toMatchObject({ stop: 'failed', llegaron: 0 });
    expect(b.enviadas).toHaveLength(1);
    expect(leerCola(b.store).envios).toHaveLength(2);
  });

  it('⚠️⚠️ a thumb never goes ahead of its handover: an order whose handover waits keeps its thumb waiting — the others go on', async () => {
    const b = banco((l) => (quien(l) === 'entrega:r1' ? { code: 'PGRST002', message: 'schema cache' } : 'ok'));
    b.encola(entrega('r1'), pulgar('r1', true, []), entrega('r2'), pulgar('r2', false, ['tarde']));
    expect(await b.drenaje.drenar()).toMatchObject({ stop: 'failed', llegaron: 2 });
    expect(b.enviadas.map(quien)).toEqual(['entrega:r1', 'entrega:r2', 'pulgar:r2']);
    expect(leerCola(b.store).envios.map((e) => `${e.tipo}:${e.reserva}`)).toEqual(['entrega:r1', 'pulgar:r1']);
  });

  it('⚠️ her sign-in not renewed (the publishable key’s “permission denied”): stops, nothing removed, nothing drawn as refused', async () => {
    const b = banco(() => ({ code: '42501', message: 'permission denied for function hand_over_reservation' }));
    b.encola(entrega('r1'), entrega('r2'));
    expect(await b.drenaje.drenar()).toEqual({ stop: 'failed', llegaron: 0, rechazados: 0, cortado: true });
    expect(leerCola(b.store)).toMatchObject({ envios: [{ reserva: 'r1' }, { reserva: 'r2' }], rechazos: [] });
  });

  it('⚠️⚠️ only what did not arrive says so: a sale the database refused waits, and a computer with internet is not stopped for it', async () => {
    const con = async (code: string) => {
      const b = banco(() => ({ code, message: 'x' }));
      b.encola({ tipo: 'agotado', usuario: 'u1', cocina: 'k1', reserva: 'platillo:p1', en: T0, que: 'platillo', cosa: 'p1', noHay: true });
      return b.drenaje.drenar();
    };
    expect(await con('TD039')).toEqual({ stop: 'failed', llegaron: 0, rechazados: 0 });
    for (const code of ['PGRST002', '57014', 'PGRST301']) expect(await con(code)).toMatchObject({ stop: 'failed', cortado: true });
  });

  it('the database’s last word: removed, drawn on its order, and the drain goes on', async () => {
    const b = banco((l) => (quien(l) === 'pulgar:r1' ? { code: 'TD022', message: 'over' } : 'ok'));
    b.encola(entrega('r1'), pulgar('r1', true, []), entrega('r2'));
    expect(await b.drenaje.drenar()).toEqual({ stop: 'drained', llegaron: 2, rechazados: 1 });
    expect(leerCola(b.store)).toMatchObject({
      envios: [],
      rechazos: [{ usuario: 'u1', cocina: 'k1', reserva: 'r1', tipo: 'pulgar', falla: 'yaNoSeCalifica', en: T0.toISOString() }],
    });
  });

  it('⚠️ a thumb changed while its send was on the way is not removed by that send’s answer — her change goes next, in the same drain', async () => {
    let b: ReturnType<typeof banco>;
    b = banco((l, n) => {
      if (n === 1) b.encola(pulgar('r1', false, ['tarde'], 5));
      return 'ok';
    });
    b.encola(pulgar('r1', true, ['a_tiempo']));
    expect(await b.drenaje.drenar()).toMatchObject({ stop: 'drained', llegaron: 2 });
    expect(b.enviadas.map((l) => (l.tipo === 'pulgar' ? `${l.args.p_up}:${l.args.p_labels.join()}:${l.args.p_at}` : ''))).toEqual([
      `true:a_tiempo:${at(0).toISOString()}`,
      `false:tarde:${at(0).toISOString()}`,
    ]);
    expect(leerCola(b.store).envios).toEqual([]);
  });

  it('a send she makes while the drain runs goes in the same drain', async () => {
    let b: ReturnType<typeof banco>;
    b = banco((_l, n) => {
      if (n === 1) b.encola(entrega('r2', 1));
      return 'ok';
    });
    b.encola(entrega('r1'));
    expect(await b.drenaje.drenar()).toMatchObject({ stop: 'drained', llegaron: 2 });
    expect(b.enviadas.map(quien)).toEqual(['entrega:r1', 'entrega:r2']);
  });

  it('⚠️ one drain at a time: a second while one runs is `busy` and sends nothing — one handover is never sent twice at once', async () => {
    let suelta: (v: unknown) => void = () => {};
    const b = banco(() => new Promise((resolve) => (suelta = resolve)));
    b.encola(entrega('r1'));
    const primera = b.drenaje.drenar();
    expect(await b.drenaje.drenar()).toEqual({ stop: 'busy', llegaron: 0, rechazados: 0 });
    suelta('recogido');
    expect(await primera).toMatchObject({ stop: 'drained', llegaron: 1 });
    expect(b.enviadas).toHaveLength(1);
  });

  it('⚠️ a new login ends the drain — her sends never go under the next person’s session (the review of `10.5b-iv-b`)', async () => {
    let b: ReturnType<typeof banco>;
    b = banco((_l, n) => {
      if (n === 1) b.login.actual = 'u2';
      return 'ok';
    });
    b.encola(entrega('r1'), entrega('r2'), entrega('r3'));
    expect(await b.drenaje.drenar()).toMatchObject({ stop: 'failed', llegaron: 1 });
    expect(b.enviadas.map(quien)).toEqual(['entrega:r1']);
    expect(leerCola(b.store).envios.map((e) => e.reserva)).toEqual(['r2', 'r3']);
  });

  it('⚠️ a send she replaced while it was on its way draws no refusal — Sí pasó after a No se presentó (the review of `10.5b-iv-b`)', async () => {
    let b: ReturnType<typeof banco>;
    b = banco((l, n) => {
      if (n === 1) {
        b.encola(entrega('r1', 5));
        return { code: '22023', message: 'a label that cannot be true' };
      }
      return 'recogido';
    });
    b.encola(pulgar('r1', false, ['no_se_presento']));
    expect(await b.drenaje.drenar()).toMatchObject({ stop: 'drained', llegaron: 1, rechazados: 0 });
    expect(leerCola(b.store)).toEqual({ envios: [], rechazos: [] });
    expect(b.enviadas.map(quien)).toEqual(['pulgar:r1', 'entrega:r1']);
  });

  it('only the login signed in: another’s sends wait for her; signed out, nothing goes', async () => {
    const b = banco(() => 'ok');
    b.encola(entrega('r1', 0, { usuario: 'u2' }), entrega('r2'));
    expect(await b.drenaje.drenar()).toMatchObject({ stop: 'drained', llegaron: 1 });
    expect(leerCola(b.store).envios.map((e) => e.usuario)).toEqual(['u2']);
    const fuera = banco(() => 'ok', null);
    fuera.encola(entrega('r1'));
    expect(await fuera.drenaje.drenar()).toMatchObject({ stop: 'drained', llegaron: 0 });
    expect(fuera.enviadas).toHaveLength(0);
  });
});

describe('the wiring — what no node suite can run, held by its text', () => {
  const SRC = fileURLToPath(new URL('../src', import.meta.url));
  const code = (path: string) => readFileSync(join(SRC, path), 'utf8');

  it('a write is on the phone before the screen moves: enqueued synchronously, then the signal told', () => {
    expect(code('lib/cola.ts')).toMatch(/export function encolarEnvio\(nuevo: Nuevo\): void \{\s*(?:\/\/.*\s*)?const turno = turnoAhora\(\);\s*escribir\(encolar\(actual\(\), turno === null \|\| turno\.cocina !== nuevo\.cocina \? nuevo : \{ \.\.\.nuevo, turno: turno\.id \}\)\);\s*queued\(\);/);
    expect(code('api/hooks.ts')).toMatch(/encolarEnvio\(\{ tipo: 'entrega', usuario: userId, cocina: kitchenId, reserva: id, en: new Date\(\), \.\.\.\(caja === undefined \? null : \{ caja \}\) \}\)/);
  });

  it('a landed send is drawn into the cached read and the cache saved, before the drain removes it', () => {
    const provider = code('lib/ColaProvider.tsx');
    expect(provider).toMatch(/await dibujarLlegada\(client, envio, respuesta, esDeOtra\(envio\.turno\)\);\s*guardarYa\(\);/);
    expect(code('api/cola.ts')).toMatch(/await puertos\.llego\(envio, respuesta\);/);
    expect(code('lib/cola.ts')).toMatch(/llego: \(envio, respuesta\) => alLlegar\?\.\(envio, respuesta\)/);
    // Until the provider is mounted, nothing is sent — the queue keeps it.
    expect(code('lib/cola.ts')).toMatch(/usuario: \(\) => \(alLlegar === null \? null : usuario\)/);
  });

  it('the queue is one key of its own in the phone’s store — never the session’s, never the cache’s', () => {
    expect(COLA_KEY).toBe('cocina.cola');
    expect(code('auth/AuthProvider.tsx')).not.toMatch(/COLA_KEY|cocina\.cola/);
  });
});

// ----------------------------------------------------------------------------
// `10.9e-ii` — the card's scans that had no signal: a stamp and a reward, at the scan's moment
// ----------------------------------------------------------------------------

describe('⚠️ `10.9e-ii`: the card’s two kinds — a scan the phone could not send', () => {
  const sello = (id: string, min = 0, codigo = '731904'): Nuevo => ({ tipo: 'sello', usuario: 'u1', cocina: 'k1', reserva: id, en: at(min), codigo, llave: 'L1', dada: `D-${id}` });
  const premio = (id: string, min = 0): Nuevo => ({
    tipo: 'premio',
    usuario: 'u1',
    cocina: 'k1',
    reserva: id,
    en: at(min),
    codigo: '731904',
    llave: null,
    premio: 'R1',
  });
  const cola = (...nuevos: Nuevo[]) => nuevos.reduce(encolar, VACIA);

  it('the same scan twice is one send; two scans, two', () => {
    expect(cola(sello('a'), sello('a', 1)).envios).toHaveLength(1);
    expect(cola(sello('a'), sello('b'), premio('c')).envios.map((e) => e.tipo)).toEqual(['sello', 'sello', 'premio']);
  });

  it('each goes with the scan’s moment — `give_stamp` and `give_reward`’s own arguments', () => {
    const [s1, p1] = cola(sello('a', 2), premio('c', 3)).envios;
    expect(llamadaDe(s1)).toEqual({ tipo: 'sello', args: { p_workspace_id: 'k1', p_code: '731904', p_key: 'L1', p_at: at(2).toISOString(), p_give: 'D-a' } });
    expect(llamadaDe(p1)).toEqual({
      tipo: 'premio',
      args: { p_workspace_id: 'k1', p_code: '731904', p_reward_id: 'R1', p_key: null, p_at: at(3).toISOString() },
    });
  });

  it('⚠️ `10.9o`: a stamp goes with its scan’s own id, read back after a restart; a send kept by a build from before it has none', () => {
    const leer = (envio: unknown) => {
      const store = memoria();
      store.setItem(COLA_KEY, JSON.stringify({ forma: COLA_FORMA, envios: [envio], rechazos: [] }));
      return leerCola(store).envios[0];
    };
    const uno = cola(sello('a')).envios[0];
    expect(leer(uno)).toEqual(uno);
    const { dada: _d, ...vieja } = uno as unknown as Record<string, unknown>;
    expect(llamadaDe(leer(vieja)).args).toMatchObject({ p_give: null });
    expect(llamadaDe(leer(vieja)).args).not.toHaveProperty('p_stamps');
  });

  it('about no order: never drawn over her reservations, counted apart on the counter’s line', () => {
    const envios = cola(sello('a'), premio('c'), entrega('r1')).envios;
    expect(escaneosEnCola(envios).map((e) => e.tipo)).toEqual(['sello', 'premio']);
    expect(envios.filter(esDeTarjeta)).toHaveLength(2);
    expect(vecinosConCola({}, envios, [])).toEqual({});
    expect(porEnviarTexto(envios)).toBe('1 entrega, 1 sello y 1 premio por enviar');
    expect(ES.cola.seEnvian(3, false)).toBe('Todavía están en este teléfono. Se envían cuando vuelve la señal.');
  });

  it('kept across a restart, read back whole', () => {
    const store = memoria();
    escribirCola(store, cola(sello('a'), premio('c')), T0);
    expect(leerCola(store).envios).toEqual(cola(sello('a'), premio('c')).envios);
  });

  it('⚠️ a scan is ANSWERED: a landed answer that gave nothing is drawn as a refusal, with her name and the scan’s moment', async () => {
    const b = banco((l) => (l.tipo === 'sello' ? { result: 'no_valido' } : { result: 'ya_hoy', name: 'Ana R.', stamps: 3, of: 8 }));
    b.encola(sello('a', 1), sello('b', 2, '111111'));
    expect(await b.drenaje.drenar()).toMatchObject({ stop: 'drained', llegaron: 2, rechazados: 2 });
    const rechazos = rechazosDeTarjeta(leerCola(b.store), 'u1', 'k1', T0);
    expect(rechazos.map((r) => [r.reserva, r.resultado, r.escaneo])).toEqual([
      ['a', 'no_valido', at(1).toISOString()],
      ['b', 'no_valido', at(2).toISOString()],
    ]);
    expect(noDio(leerCola(b.store).envios[0] ?? ({ tipo: 'sello' } as Envio), { result: 'sello' })).toBeNull();
  });

  it('a stamp or a reward that landed leaves no refusal', async () => {
    const b = banco((l) => (l.tipo === 'sello' ? { result: 'gano', name: 'Ana R.' } : { result: 'cobrado', name: 'Ana R.', claimed: 'Café' }));
    b.encola(sello('a'), premio('c'));
    expect(await b.drenaje.drenar()).toMatchObject({ stop: 'drained', llegaron: 2, rechazados: 0 });
    expect(leerCola(b.store)).toEqual(VACIA);
  });

  it('⚠️ a queued reward answered *ya cobrado* gave nothing — claimed elsewhere first — and is drawn: the meal may have gone twice', async () => {
    const b = banco(() => ({ result: 'ya_cobrado', name: 'Ana R.', claimed: 'Café' }));
    b.encola(premio('c', 5));
    expect(await b.drenaje.drenar()).toMatchObject({ llegaron: 1, rechazados: 1 });
    expect(rechazosDeTarjeta(leerCola(b.store), 'u1', 'k1', T0)[0]).toMatchObject({ tipo: 'premio', resultado: 'ya_cobrado', nombre: 'Ana R.' });
  });

  it('⚠️ which failures wait: too many tries waits; the card switched off, not her reward, or not her kitchen are final', () => {
    expect(desenlaceDe({ code: 'TD028', message: 'too many' })).toEqual({ tipo: 'esperar' });
    expect(desenlaceDe({ code: 'TD024' })).toEqual({ tipo: 'final', falla: 'otra' });
    expect(desenlaceDe({ code: 'TD027' })).toEqual({ tipo: 'final', falla: 'otra' });
    expect(desenlaceDe({ code: '22023', message: 'give_stamp: a scan more than 7 days old' })).toEqual({ tipo: 'final', falla: 'cambio' });
    // Its own pattern: the handover's is read word for word by its contract check and falsifier.
    expect(NO_ES_DE_SU_COCINA.test('give_stamp: that kitchen is not one of yours')).toBe(false);
    expect(NO_ES_SU_COCINA_DE_TARJETA.test('give_stamp: that kitchen is not one of yours')).toBe(true);
    expect(NO_ES_DE_SU_COCINA.source).toBe('reservation is not at one of your kitchens');
    expect(desenlaceDe({ code: '42501', message: 'give_stamp: that kitchen is not one of yours' })).toEqual({ tipo: 'final', falla: 'sesion' });
    // No session at all is still her sign-in, never the scan's refusal.
    expect(desenlaceDe({ code: '42501', message: 'permission denied for function give_stamp' })).toEqual({ tipo: 'sesion' });
  });

  it('a refusal for good is drawn on Sellar with the scan’s moment — and the database’s code and words, so it says why', async () => {
    const b = banco(() => ({ code: '22023', message: 'give_stamp: a scan more than 7 days old' }));
    b.encola(sello('a', 4));
    expect(await b.drenaje.drenar()).toMatchObject({ rechazados: 1 });
    expect(rechazosDeTarjeta(leerCola(b.store), 'u1', 'k1', T0)[0]).toMatchObject({
      tipo: 'sello',
      escaneo: at(4).toISOString(),
      codigo: '22023',
      mensaje: 'give_stamp: a scan more than 7 days old',
    });
    // Kept across a restart.
    expect(leerCola(b.store).rechazos[0]).toMatchObject({ codigo: '22023' });
    expect(rechazosDeTarjeta(leerCola(b.store), 'u1', 'k1', new Date(T0.getTime() + RECHAZO_MS))).toEqual([]);
  });

  it('the wiring: the drain sends each kind to its function, and a drain that landed reads her card again', () => {
    const SRC = fileURLToPath(new URL('../src', import.meta.url));
    const text = (path: string) => readFileSync(join(SRC, path), 'utf8');
    expect(text('lib/cola.ts')).toMatch(/case 'sello':\s*return giveStamp\(llamada\.args\);\s*case 'premio':\s*return giveReward\(llamada\.args\);/);
    expect(text('lib/ColaProvider.tsx')).toContain('void client.invalidateQueries({ queryKey: TARJETA_KEY });');
    expect(text('api/llegada.ts')).toContain('if (esDeTarjeta(envio)) return;');
  });
});

describe('card 131: *Hoy ya no hay*, tapped with or without signal', () => {
  const agotado = (cosa: string, noHay: boolean, min = 0): Nuevo =>
    ({ tipo: 'agotado', usuario: 'u1', cocina: 'k1', reserva: `opcion:${cosa}`, en: at(min), que: 'opcion', cosa, noHay });

  it('one waits per thing: the last tap, with its own moment, replaces the one before', () => {
    const c = cola(agotado('mole', true), agotado('tinga', true, 1), agotado('mole', false, 2));
    expect(c.envios.map((e) => [e.reserva, e.en, e.version, 'noHay' in e && e.noHay])).toEqual([
      ['opcion:mole', at(2).toISOString(), 2, false],
      ['opcion:tinga', at(1).toISOString(), 1, true],
    ]);
  });

  it('goes as `set_dish_out`, at the moment she tapped, and is kept across a restart', () => {
    const c = cola(agotado('mole', true, 3));
    expect(llamadaDe(c.envios[0]!)).toEqual({ tipo: 'agotado', args: { p_workspace_id: 'k1', p_what: 'opcion', p_id: 'mole', p_out: true, p_at: at(3).toISOString() } });
    const store = memoria();
    escribirCola(store, c, at(4));
    expect(leerCola(store).envios).toEqual(c.envios);
  });

  it('touches no order, and is said in the counter’s line', () => {
    const { envios } = cola(entrega('r1'), agotado('mole', true), agotado('tinga', true));
    expect(porEnviarTexto(envios)).toBe('1 entrega y 2 cambios del menú por enviar');
    expect(vecinosConCola({}, envios.slice(1), [])).toEqual({});
  });
});

describe('card 137: how far along an order is, tapped with or without signal', () => {
  const paso = (estado: EstadoDePedido, min = 0): Nuevo => ({ tipo: 'pedido', usuario: 'u1', cocina: 'k1', reserva: `p1:${estado}`, en: at(min), pedido: 'p1', estado });

  it('each step is sent with its own moment; the same one again replaces the one that waits', () => {
    const c = cola(paso('listo'), paso('entregado', 1), paso('listo', 2));
    expect(c.envios.map((e) => [e.reserva, e.en, e.version])).toEqual([['p1:listo', at(2).toISOString(), 2], ['p1:entregado', at(1).toISOString(), 1]]);
    expect(llamadaDe(c.envios[1]!)).toEqual({ tipo: 'pedido', args: { p_workspace_id: 'k1', p_order_id: 'p1', p_state: 'entregado', p_at: at(1).toISOString() } });
    const store = memoria();
    escribirCola(store, c, at(4));
    expect(leerCola(store).envios).toEqual(c.envios);
    expect(porEnviarTexto(c.envios)).toBe('1 pedido por enviar');
  });

  it('⚠️ an order that is not at her kitchens any more leaves the queue: it never holds the rest', () => {
    const sql = readFileSync(join(__dirname, '../../supabase/migrations/0114_a_kitchens_orders.sql'), 'utf8');
    const frase = /raise exception '(set_order_state: that order[^']*)' using errcode = '42501'/.exec(sql)?.[1];
    expect(desenlaceDe({ code: '42501', message: frase })).toEqual({ tipo: 'final', falla: 'sesion' });
    expect(desenlaceDe({ code: '42501', message: 'permission denied for function set_order_state' })).toEqual({ tipo: 'sesion' });
  });
});

describe('an order put right on the phone (cards 136 and 142)', () => {
  const de = { usuario: 'u1', cocina: 'k1', en: T0, pedido: 'p1' };
  const NUEVOS: readonly Nuevo[] = [
    { ...de, tipo: 'cambia', reserva: 'p1:cambia:1', cambio: { agrega: [], quita: [{ id: 'l1', porque: 'Ya no había', por: null }] } },
    { ...de, tipo: 'descuenta', reserva: 'p1:descuenta:d1', descuento: { id: 'd1', monto: 500, porque: 'Promoción', quita: false } },
    { ...de, tipo: 'devuelve', reserva: 'p1:devuelve:y9', devolucion: { id: 'y9', pago: 'y1', metodo: 'efectivo', monto: 500, propina: 0, porque: 'Promoción' } },
  ];
  const estado = NUEVOS.reduce(encolar, VACIA);

  it('comes back whole from the phone, in order, each once', () => {
    const { store } = banco(() => null);
    escribirCola(store, NUEVOS.reduce(encolar, estado), T0);
    expect(leerCola(store).envios).toEqual(estado.envios);
    expect(estado.envios.map((e) => llamadaDe(e).tipo)).toEqual(['cambia', 'descuenta', 'devuelve']);
  });

  it('⚠️ refused because another phone got there first: dropped, said on the order, and no longer said once she acts again', () => {
    for (const code of ['TD034', 'TD036', 'TD037']) expect(desenlaceDe({ code }, 'devuelve')).toMatchObject({ tipo: 'final', falla: 'cambio' });
    const conRechazo: EstadoDeCola = { envios: [], rechazos: [{ tipo: 'devuelve', usuario: 'u1', cocina: 'k1', reserva: 'p1:devuelve:y9', en: T0.toISOString(), falla: 'cambio' }] };
    expect([rechazoDePedido(conRechazo, 'u1', 'p1', T0), rechazoDePedido(conRechazo, 'u1', 'p2', T0), rechazoDePedido(conRechazo, 'u2', 'p1', T0)]).toEqual([conRechazo.rechazos[0], undefined, undefined]);
    expect(rechazoDePedido(encolar(conRechazo, NUEVOS[1]!), 'u1', 'p1', T0)).toBeUndefined();
  });

  it('⚠️ waits, and is not dropped, for her turn; what her post does not do is said, and never of a sale', () => {
    expect(desenlaceDe({ code: 'TD039' }, 'descuenta')).toEqual({ tipo: 'esperar' });
    expect(desenlaceDe({ code: 'TD040' }, 'descuenta')).toEqual({ tipo: 'final', falla: 'otra' });
    for (const tipo of ['toma', 'cobro'] as const) for (const code of ['TD038', 'TD040']) expect(desenlaceDe({ code }, tipo)).toEqual({ tipo: 'esperar' });
  });
});

// ⚠️ THE FAILURES HERE ARE MONEY: a discount drawn as given that nobody allowed, a refund lost with the app closed, a charge
// held back behind a PIN nobody put, or a phone asking the database for ever.
describe('card 153: what needs the PIN of whoever runs the kitchen', () => {
  const de = { usuario: 'u1', cocina: 'k1', en: T0, pedido: 'p1' };
  const descuento: Nuevo = { ...de, tipo: 'descuenta', reserva: 'p1:descuenta:d1', descuento: { id: 'd1', monto: 1000, porque: 'Promoción', quita: false } };
  const cobro: Nuevo = { ...de, tipo: 'cobro', reserva: 'y1', pagos: [{ id: 'y1', metodo: 'efectivo', monto: 9000, propina: 0, recibido: null }] };
  const cancela: Nuevo = { ...de, tipo: 'cancela', reserva: 'p1:cancela', porque: 'Ya no lo quiso' };
  const devuelve = (id: string): Nuevo => ({ ...de, tipo: 'devuelve', reserva: `p1:devuelve:${id}`, devolucion: { id, pago: 'y1', metodo: 'efectivo', monto: 8000, propina: 500, porque: 'x' } });
  const saca: Nuevo = { usuario: 'u1', cocina: 'k1', en: T0, tipo: 'mueve', reserva: 't1:mueve:m1', caja: 't1', movimiento: { id: 'm1', que: 'retiro', monto: 5000, porque: 'Gas' } };
  const cambia: Nuevo = { ...de, tipo: 'cambia', reserva: 'p1:cambia:c1', cambio: { agrega: [], quita: [{ id: 'l1', porque: 'x', por: null }, { id: 'l2', porque: 'x', por: null }] } };
  const NECESITA = { code: 'TD038', message: 'it needs the PIN of whoever runs the kitchen' };
  /** The database: nothing of `permisoDe` goes until its ids were allowed. */
  const conPuerta = () => {
    const permitidos = new Set<string>();
    const b = banco((l) => {
      const id = l.tipo === 'descuenta' ? String(l.args.p_discount.id) : l.tipo === 'cancela' ? l.args.p_order_id : l.tipo === 'devuelve' ? String(l.args.p_refund.id) : null;
      return id !== null && !permitidos.has(id) ? NECESITA : 'ok';
    });
    return { ...b, permitidos };
  };

  it('⚠️⚠️ kept and marked, not drawn as done, holding back nothing behind it, and never tried again on its own', async () => {
    const b = conPuerta();
    b.encola(descuento, cobro);
    expect(await b.drenaje.drenar()).toEqual({ stop: 'drained', llegaron: 1, rechazados: 0 });
    const { envios, rechazos } = leerCola(b.store);
    expect(envios).toMatchObject([{ tipo: 'descuenta', pidePin: true }]);
    expect(rechazos).toEqual([]);
    expect(pedidosEnCola(envios)).toEqual([]);
    const cuantas = b.enviadas.length;
    await b.drenaje.drenar();
    expect(b.enviadas).toHaveLength(cuantas);
  });

  it('⚠️⚠️ allowed, the same goes again, with the same id and amount', async () => {
    const b = conPuerta();
    b.encola(descuento);
    await b.drenaje.drenar();
    const [espera] = leerCola(b.store).envios;
    b.permitidos.add('d1');
    escribirCola(b.store, autorizado(leerCola(b.store), espera!), T0);
    expect(await b.drenaje.drenar()).toMatchObject({ stop: 'drained', llegaron: 1 });
    expect(leerCola(b.store)).toEqual(VACIA);
    expect(b.enviadas).toHaveLength(2);
    expect(b.enviadas[1]).toEqual(b.enviadas[0]);
  });

  it('⚠️⚠️ the app closed while it waits: it is there when it opens, and asked of the database once more', async () => {
    const b = conPuerta();
    b.encola(cancela);
    await b.drenaje.drenar();
    const otraVez = conPuerta();
    escribirCola(otraVez.store, leerCola(b.store), T0);
    expect(leerCola(otraVez.store).envios).toMatchObject([{ tipo: 'cancela', pidePin: true }]);
    await otraVez.drenaje.drenar();
    await otraVez.drenaje.drenar();
    expect(otraVez.enviadas).toHaveLength(1);
    expect(leerCola(otraVez.store).envios).toMatchObject([{ pidePin: true }]);
    // The team was turned off meanwhile: it goes with no PIN.
    const apagado = banco(() => 'ok');
    escribirCola(apagado.store, leerCola(b.store), T0);
    expect(await apagado.drenaje.drenar()).toMatchObject({ llegaron: 1 });
  });

  it('no signal: it waits as anything does, and the PIN is asked for once the database has said so', async () => {
    const b = banco(() => new TypeError('Network request failed'));
    b.encola(descuento);
    expect(await b.drenaje.drenar()).toMatchObject({ stop: 'failed', cortado: true });
    expect(leerCola(b.store).envios[0]).not.toHaveProperty('pidePin');
    expect(pedidosEnCola(leerCola(b.store).envios)).toHaveLength(1);
  });

  it('she lets it go, or takes back the discount: it was never sent, and nothing is', async () => {
    const b = conPuerta();
    b.encola(descuento);
    await b.drenaje.drenar();
    const estado = leerCola(b.store);
    expect(soltado(estado, estado.envios[0]!).envios).toEqual([]);
    expect(encolar(estado, { ...descuento, reserva: 'p1:descuenta:d1:quita', descuento: { ...descuento.descuento, quita: true } }).envios).toEqual([]);
  });

  it('⚠️⚠️ a second discount takes the place of the one that waits: one PIN never takes both off', async () => {
    const b = conPuerta();
    b.encola(descuento);
    await b.drenaje.drenar();
    const { descuento: d } = descuento as Extract<Nuevo, { tipo: 'descuenta' }>;
    const p = { id: 'p1', estado: 'tomado', descuentos: [], renglones: [], pagos: [], debe: 0 } as unknown as Pedido;
    expect(loYaPedido(p, leerCola(b.store).envios)).toMatchObject({ descuento: true, cancelar: false, quitar: false });
    expect(loYaPedido({ ...p, id: 'p2' }, leerCola(b.store).envios).descuento).toBe(false);
    const otro: Nuevo = { ...de, tipo: 'descuenta', reserva: 'p1:descuenta:d2', descuento: { ...d, id: 'd2', monto: 1700 } };
    const { envios } = encolar(leerCola(b.store), otro);
    expect(envios).toMatchObject([{ tipo: 'descuenta', descuento: { id: 'd2', monto: 1700 } }]);
    // Another order's keeps waiting beside it.
    expect(encolar(leerCola(b.store), { ...otro, pedido: 'p2', reserva: 'p2:descuenta:d2' }).envios).toHaveLength(2);
    // Given from another phone meanwhile, whoever puts the PIN is told; nothing is said of one taken back, nor of this same one.
    const [pide] = porPedir(envios.map((e) => ({ ...e, pidePin: true as const })));
    const con = (id: string, quitado: boolean) => [{ ...p, descuentos: [{ id, monto: 900, porque: 'x', quitado }] }] as unknown as Pedido[];
    expect(otroDescuentoTexto(pide!, con('d1', false))).toBe('Este pedido ya tiene $9 de descuento. Este se suma.');
    expect(otroDescuentoTexto(pide!, con('d1', true))).toBeNull();
    expect(otroDescuentoTexto(pide!, con('d2', false))).toBeNull();
    // ⚠️ And what the sheet said is what goes: the database refuses it only if there is still more by then.
    expect([otroDescuento(pide!, con('d1', false)), otroDescuento(pide!, con('d1', true)), otroDescuento(pide!, [])]).toEqual([900, 0, undefined]);
    const suelto = autorizado({ envios, rechazos: [] }, envios[0]!, 900).envios[0]!;
    expect(llamadaDe(suelto).args).toMatchObject({ p_discount: { amount: '17.00', seen: '9.00' } });
    expect(desenlaceDe({ code: 'TD044' }, 'descuenta')).toEqual({ tipo: 'final', falla: 'cambio' });
    expect(descuentoNuevoOf({ id: 'd', monto: 1, porque: 'x', quita: false, visto: 900 })?.visto).toBe(900);
  });

  it('⚠️ a cancelling or a line taken off that waits is not offered again', () => {
    const p = { id: 'p1', estado: 'tomado', descuentos: [], renglones: [{ id: 'l1', cancelado: false }], pagos: [], debe: 0 } as unknown as Pedido;
    const espera = [cancela, cambia].reduce(encolar, VACIA).envios.map((e) => ({ ...e, pidePin: true as const }));
    expect(loYaPedido(p, espera)).toMatchObject({ cancelar: true, quitar: true, descuento: false });
    expect(loYaPedido({ ...p, estado: 'cancelado', renglones: [] }, espera)).toMatchObject({ cancelar: false, quitar: false });
  });

  it('⚠️ cancelled again while it waits, it is asked for again; one that is only on its way is not doubled', async () => {
    const b = conPuerta();
    b.encola(cancela);
    expect(encolar(leerCola(b.store), cancela).envios).toMatchObject([{ version: 1 }]);
    await b.drenaje.drenar();
    const otra = encolar(leerCola(b.store), { ...cancela, porque: 'Se equivocó' });
    expect(otra.envios).toMatchObject([{ version: 2, porque: 'Se equivocó' }]);
    expect(otra.envios[0]).not.toHaveProperty('pidePin');
  });

  // The walk of 2026-12-27: one PIN gave back both parts, and a second sheet asked for the $45 already given back.
  describe('⚠️⚠️ money given back in two parts: one PIN, asked once, for all of it', () => {
    const [efectivo, tarjeta] = [devuelve('r1'), { ...devuelve('r2') }];
    /** Two screens alive, one under the other, each looking at the queue whenever it changes, as `@/ui/PorAutorizar` does. */
    const conPantallas = (b: ReturnType<typeof conPuerta>) => {
      let hoja: HojaDePin = { abierta: false, pedidas: new Set() };
      const hojas: PorPedir[] = [];
      const mira = () => {
        for (let pantalla = 0; pantalla < 2; pantalla += 1) {
          const p = laQuePide(porPedir(leerCola(b.store).envios), hoja, T0);
          if (p === undefined) continue;
          hojas.push(p);
          hoja = { abierta: true, pedidas: new Set([...hoja.pedidas, p.clave]) };
        }
      };
      const cierra = (si: boolean) => {
        const p = hojas.at(-1)!;
        if (si) for (const id of p.permiso.de) b.permitidos.add(id);
        escribirCola(b.store, p.envios.reduce(si ? autorizado : soltado, leerCola(b.store)), T0);
        hoja = { ...hoja, abierta: false };
        mira();
      };
      return { hojas, mira, cierra };
    };

    it('⚠️ both are asked for as soon as the first is refused, and nothing is asked after', async () => {
      const b = conPuerta();
      const { hojas, mira, cierra } = conPantallas(b);
      b.encola(efectivo, tarjeta);
      // The first refusal, with the second still on its way.
      const [uno, dos] = leerCola(b.store).envios;
      escribirCola(b.store, { ...VACIA, envios: [{ ...uno!, pidePin: true }, dos!] }, T0);
      mira();
      expect(hojas.map((p) => p.permiso)).toEqual([{ que: 'devolver', de: ['r1', 'r2'], monto: 17000 }]);
      await b.drenaje.drenar();
      mira();
      cierra(true);
      expect(await b.drenaje.drenar()).toMatchObject({ stop: 'drained', llegaron: 2 });
      mira();
      expect(hojas).toHaveLength(1);
      expect(leerCola(b.store)).toEqual(VACIA);
    });

    it('the first goes through and the link is lost at the second: it goes later, with no other PIN', async () => {
      let senal = true;
      const permitidos = new Set<string>();
      const b = { ...banco((l) => {
        const id = l.tipo === 'devuelve' ? String(l.args.p_refund.id) : '';
        if (!permitidos.has(id)) return NECESITA;
        if (id === 'r2' && !senal) return new TypeError('Network request failed');
        return 'ok';
      }), permitidos };
      const { hojas, mira, cierra } = conPantallas(b);
      b.encola(efectivo, tarjeta);
      await b.drenaje.drenar();
      mira();
      senal = false;
      cierra(true);
      expect(await b.drenaje.drenar()).toMatchObject({ stop: 'failed', llegaron: 1 });
      mira();
      expect(leerCola(b.store).envios.map((e) => [e.reserva, e.pidePin])).toEqual([['p1:devuelve:r2', undefined]]);
      senal = true;
      expect(await b.drenaje.drenar()).toMatchObject({ stop: 'drained', llegaron: 1 });
      mira();
      expect(hojas).toHaveLength(1);
    });

    it('closed, neither is asked for again on its own; let go, both go, the one on its way too', async () => {
      const b = conPuerta();
      const { hojas, mira } = conPantallas(b);
      b.encola(efectivo, tarjeta);
      await b.drenaje.drenar();
      mira();
      const estado = leerCola(b.store);
      expect(laQuePide(porPedir(estado.envios), { abierta: false, pedidas: new Set([hojas[0]!.clave]) }, T0)).toBeUndefined();
      const [uno, { pidePin: _, ...dos }] = estado.envios as [Envio, Envio];
      expect(porPedir([uno, dos as Envio])[0]!.envios.reduce(soltado, { ...VACIA, envios: [uno, dos as Envio] })).toEqual(VACIA);
    });

    it('⚠️⚠️ left waiting, the same money is not asked for again: nothing is left to give back, and the PIN says what was paid', async () => {
      const b = conPuerta();
      b.encola(efectivo, tarjeta);
      await b.drenaje.drenar();
      const { envios } = leerCola(b.store);
      const [dEfectivo, dTarjeta] = envios.flatMap((e) => (e.tipo === 'devuelve' ? [e.devolucion] : [])) as [DevolucionNueva, DevolucionNueva];
      const pago = (id: string, d: { readonly monto: number; readonly propina: number }) => ({ id, devuelve: null, metodo: 'efectivo', monto: d.monto, propina: d.propina, recibido: null });
      const total = dEfectivo.monto + dTarjeta.monto;
      const p = { id: 'p1', estado: 'cancelado', canal: 'mostrador', total: 0, debe: -total, pagos: [pago(dEfectivo.pago, dEfectivo), pago(dTarjeta.pago, dTarjeta)], descuentos: [], renglones: [], porque: 'Se fue' } as unknown as Pedido;
      // Drawn as it is: the money has not gone back.
      expect(pedidosEnCola(envios)).toEqual([]);
      expect(porDevolver(p).monto).toBe(total);
      const ya = loYaPedido(p, envios).conLoDevuelto;
      expect(porDevolver(ya)).toEqual({ monto: 0, propina: 0 });
      expect(devolucionesDe(ya, 'efectivo', true, () => 'otra')).toEqual([]);
      const [una, ...mas] = porPedir(envios);
      expect(mas).toEqual([]);
      expect(una!.permiso.monto).toBe(total + dEfectivo.propina + dTarjeta.propina);
      expect(comoVuelveTexto(una!)).toBe('Efectivo $170');
      expect(comoVuelveTexto({ ...una!, envios: envios.map((e, i) => (i === 0 && e.tipo === 'devuelve' ? { ...e, devolucion: { ...e.devolucion, metodo: 'tarjeta' as const } } : e)) })).toBe('Efectivo $85 · Tarjeta $85');
      // Taken back, she chooses again; one of the two alone, only the other is asked for.
      expect(porDevolver(loYaPedido(p, una!.envios.reduce(soltado, leerCola(b.store)).envios).conLoDevuelto).monto).toBe(total);
      expect(porDevolver(loYaPedido(p, envios.slice(0, 1)).conLoDevuelto).monto).toBe(dTarjeta.monto);
      // Another order's says nothing of this one.
      expect(loYaPedido({ ...p, id: 'p9' }, envios).conLoDevuelto.debe).toBe(-total);
    });

    it('two orders are two PINs, one after the other', async () => {
      const b = conPuerta();
      const { hojas, mira, cierra } = conPantallas(b);
      b.encola(efectivo, { ...tarjeta, pedido: 'p2', reserva: 'p2:devuelve:r2' } as Nuevo);
      await b.drenaje.drenar();
      mira();
      cierra(true);
      expect(hojas.map((p) => [p.de, p.permiso.de])).toEqual([['p1', ['r1']], ['p2', ['r2']]]);
    });
  });

  it('⚠️ the permission names what the send names, and one PIN is asked for what goes together', () => {
    const marcados = [cancela, devuelve('r1'), devuelve('r2'), descuento, cambia, saca].reduce(encolar, VACIA).envios.map((e) => ({ ...e, pidePin: true as const }));
    expect(marcados.map(permisoDe)).toEqual([
      { que: 'devolver', de: ['p1'] },
      { que: 'devolver', de: ['r1'], monto: 8500 },
      { que: 'devolver', de: ['r2'], monto: 8500 },
      { que: 'descuento', de: ['d1'], monto: 1000 },
      { que: 'devolver', de: ['l1', 'l2'] },
      { que: 'movimiento', de: ['m1'], monto: 5000 },
    ]);
    const juntos = porPedir(marcados);
    expect(juntos.map((p) => p.permiso)).toEqual([
      { que: 'devolver', de: ['p1', 'r1', 'r2', 'l1', 'l2'], monto: 17000 },
      { que: 'descuento', de: ['d1'], monto: 1000 },
      { que: 'movimiento', de: ['m1'], monto: 5000 },
    ]);
    expect(faltaPinTexto(juntos[1]!, 'A-12')).toBe('Falta el PIN de quien lleva la cocina para descontar $10 del pedido A-12. Todavía no se hace.');
    expect(faltaPinTexto(juntos[1]!, null)).toContain('descontar $10 de este pedido');
    expect(faltaPinTexto(juntos[2]!, null)).toContain('sacar $50 de la caja (');
    // Two movements may both be real: two cards, two PINs, each with its own amount.
    const dos = porPedir([saca, { ...saca, reserva: 'c1:mueve:m2', movimiento: { ...(saca as Extract<Nuevo, { tipo: 'mueve' }>).movimiento, id: 'm2' } }].reduce(encolar, VACIA).envios.map((e) => ({ ...e, pidePin: true as const })));
    expect(avisoDeLaHoja(dos[0]!, [])).toBe('Es para sacar $50 de la caja (Gas).');
    expect(dos.map((p) => p.permiso)).toEqual([{ que: 'movimiento', de: ['m1'], monto: 5000 }, { que: 'movimiento', de: ['m2'], monto: 5000 }]);
    expect(faltaPinTexto(porPedir(marcados.slice(0, 3))[0]!, null)).toContain('cancelar este pedido y devolver $170 de este pedido');
    expect(porPedir(leerCola(undefined).envios)).toEqual([]);
  });
});

describe('⚠️ what the database will never take as it is', () => {
  const de = { usuario: 'u1', cocina: 'k1', en: T0 };
  const cobro = (pedido: string, id: string, recibido: number | null = null): Nuevo => ({ ...de, tipo: 'cobro', reserva: `${pedido}:${id}`, pedido, pagos: [{ id, metodo: 'efectivo', monto: 5500, propina: 0, recibido }] });
  const toma = (id: string): Nuevo => ({ ...de, tipo: 'toma', reserva: `${id}:toma`, nuevo: { id, folio: 'A1', canal: 'mostrador', comer: 'aqui', nombre: null, nota: null, paraLas: null, en: T0.toISOString(), renglones: [{ id: 'l1', platillo: null, tamanoId: null, nombre: 'Tamal', tamano: null, precio: 2000, cantidad: 1, nota: null, elecciones: [] }] } as never });
  const NUNCA = { code: '22023', message: 'save_dishes: tendered is an amount in pesos, as text' };

  it('a charge: kept, not drawn as charged, said, and not sent again and again as if it were the signal', async () => {
    const b = banco((l) => (quien(l) === 'cobro:o1' ? NUNCA : 'ok'));
    b.encola(cobro('o1', 'y1', 16_550_550), cobro('o2', 'y2'));
    expect(await b.drenaje.drenar()).toEqual({ stop: 'drained', llegaron: 1, rechazados: 1 });
    const { envios } = leerCola(b.store);
    expect(envios).toMatchObject([{ tipo: 'cobro', pedido: 'o1', noEntra: true }]);
    expect([losQueNoEntran(envios).length, pedidosEnCola(envios), porEnviarSolos(envios)]).toEqual([1, [], []]);
    expect(await b.drenaje.drenar()).toMatchObject({ stop: 'drained', rechazados: 0 });
    expect(b.enviadas).toHaveLength(2);
    // Opened again, it is asked once more; and she may say so herself.
    await crearDrenaje(b.puertos).drenar();
    expect(b.enviadas).toHaveLength(3);
    escribirCola(b.store, autorizado(leerCola(b.store), envios[0] as Envio), T0);
    expect(leerCola(b.store).envios[0]?.noEntra).toBeUndefined();
    await b.drenaje.drenar();
    expect(b.enviadas).toHaveLength(4);
  });

  it('an order: drawn still, and its charge waits behind it, now and in the next drain', async () => {
    const b = banco((l) => (l.tipo === 'toma' ? NUNCA : 'ok'));
    b.encola(toma('o1'), cobro('o1', 'y1'), cobro('o2', 'y2'));
    expect(await b.drenaje.drenar()).toMatchObject({ stop: 'drained', llegaron: 1, rechazados: 1 });
    await b.drenaje.drenar();
    expect(b.enviadas.map((l) => l.tipo)).toEqual(['toma', 'cobro']);
    const { envios } = leerCola(b.store);
    expect([pedidosEnCola(envios).map((e) => e.tipo), porEnviarSolos(envios)]).toEqual([['toma', 'cobro'], []]);
    // Its charge is not said as made anywhere, and a sale of another order still is.
    expect([noEntroDe(envios, 'o1'), noEntroDe(envios, 'o2')]).toEqual(['toma', null]);
  });

  it('⚠️ a sale the database has not taken yet is said to be here still: at once with no signal, and with it once it takes too long', () => {
    const { envios } = [toma('o1'), cobro('o1', 'y1')].reduce(encolar, leerCola(undefined));
    const en = new Date((envios[0] as Envio).en).getTime();
    const a = (ms: number, senal: boolean | null, pedido = 'o1') => sigueAqui(envios, pedido, senal, new Date(en + ms));
    expect([a(1_000, true), a(9_000, true), a(9_000, null), a(1_000, false), a(9_000, false, 'o2')]).toEqual([false, true, true, true, false]);
    // One she has to look at is said by its notice, not as if it went alone.
    expect(sigueAqui(envios.map((e) => ({ ...e, noEntra: true }) as Envio), 'o1', false, new Date(en))).toBe(false);
  });

  it('a clash of two phones, or what Wera has off, waits as it did; and what is not a sale is the last word', () => {
    for (const code of ['23505', '23503', 'TD024', 'TD035', 'P0001', '57014']) expect(desenlaceDe({ code }, 'cobro')).toEqual({ tipo: 'esperar' });
    for (const code of ['22003', '23514']) expect([desenlaceDe({ code }, 'toma'), desenlaceDe({ code }, 'descuenta')]).toEqual([{ tipo: 'noEntra' }, { tipo: 'final', falla: 'otra' }]);
  });

  it('⚠️ refused, what it was about is read again BEFORE the refusal is drawn; and a read that fails holds nothing', async () => {
    const b = banco(() => ({ code: 'TD044', message: 'x' }));
    const orden: string[] = [];
    const drenaje = crearDrenaje({ ...b.puertos, rechazado: async () => {
      await Promise.resolve();
      orden.push(`leido con ${leerCola(b.store).envios.length} en la cola`);
      throw new Error('sin señal');
    } });
    b.encola({ ...de, tipo: 'descuenta', reserva: 'o1:d1', pedido: 'o1', descuento: { id: 'd1', monto: 1000, porque: 'Cortesía', quita: false } });
    expect(await drenaje.drenar()).toMatchObject({ stop: 'drained', rechazados: 1 });
    expect(orden).toEqual(['leido con 1 en la cola']);
    expect(leerCola(b.store)).toMatchObject({ envios: [], rechazos: [{ codigo: 'TD044' }] });
  });
});
