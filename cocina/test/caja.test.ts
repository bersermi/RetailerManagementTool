// Cards 156 and 157: her till, between the phone and `0124` (`@/api/caja`), what waits of it (`@/api/cola`) and what *Caja*
// draws (`@/lib/caja`). The database's half is `supabase/tests/0124_…`, and the two together `docs/checks/156-till-contract.sh`.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';

import { LO_MAS, cajaGuardadaFrom, joinTillsArgs, juntadasFrom, separadasFrom, cajaKey, cajasFrom, countTillArgs, moveTillArgs, openTillArgs, sinLoQueDebe, type Caja, type Cajas } from '@/api/caja';
import { VACIA, cajaEnCola, crearDrenaje, desenlaceDe, encolar, escribirCola, leerCola, llamadaDe, noDio, rechazosDeCaja, type DeUnaCaja, type Nuevo } from '@/api/cola';
import { dibujarLlegada } from '@/api/llegada';
import type { LoQueUsa } from '@/api/servicios';
import {
  BILLETES, abiertas, cajaEnVivo, cajasConCola, cerradasHoy, cierreDe, conCaja, cualesTexto, deAqui, desdeTexto, diferenciaTexto, faltaCual, fueraDeCaja, guardarDeAqui, nombreDeCaja, paraCobrar, pareceCuenta, rechazoTexto, repetidas, conteosTexto, esSuya, esperanPin, parejas, resultadoTexto, seSepara, sucesosDe, sumaDe, usaCaja,
} from '@/lib/caja';
import { porPedir } from '@/lib/porAutorizar';
import { cajasDe } from '@/lib/sucursal';
import type { DeviceStore } from '@/lib/store';

const las = (h: number, min = 0, dia = 27) => new Date(2026, 11, dia, h, min);
const FILA = {
  id: 't1', location_id: 'l1', name: 'Caja', opened_at: las(9, 10).toISOString(), closed_at: null, float: '500.00', opened_by: 'Ana', opened_how: 'cuenta',
  movements: [{ id: 'm1', kind: 'retiro', amount: '120.50', reason: 'Compras', at: las(11).toISOString(), by: 'Mari', how: 'pin', allowed_by: null }],
  counts: [{ id: 'c1', closes: false, counted: '900.00', note: null, at: las(13).toISOString(), by: 'Ana', how: 'cuenta', expected: '920.00', difference: '-20.00', late: '0.00' }],
  expected: '1250.00', charged: '870.50', refunded: '0.00', after_closing: '0.00',
};
const RESPUESTA = { offered: true, day: '2026-12-27', blind: false, tills: [FILA], outside: '45.00' };
const una = (id: string, parte: Partial<Caja> = {}): Caja => ({ ...(cajasFrom(RESPUESTA) as Cajas).cajas[0]!, id, ...parte });
const con = (...cajas: Caja[]): Cajas => ({ ...(cajasFrom(RESPUESTA) as Cajas), cajas });

const base = { usuario: 'u1', cocina: 'k1' };
const abre = (id: string, en = las(9)): Nuevo => ({ ...base, tipo: 'abre', reserva: `${id}:abre`, en, nueva: { id, lugar: 'l1', nombre: null, fondo: 50000 } });
const saca = (caja: string, id: string, monto: number, en = las(10)): Nuevo => ({ ...base, tipo: 'mueve', reserva: `${caja}:mueve:${id}`, en, caja, movimiento: { id, que: 'retiro', monto, porque: 'Compras' } });
const cuenta = (caja: string, id: string, contado: number, cierra: boolean, en = las(18)): Nuevo => ({ ...base, tipo: 'cuenta', reserva: `${caja}:cuenta:${id}`, en, caja, conteo: { id, contado, cierra, nota: null } });
const enCola = (...nuevos: Nuevo[]) => nuevos.reduce(encolar, VACIA);
const esperan = (...nuevos: Nuevo[]): readonly DeUnaCaja[] => cajaEnCola(enCola(...nuevos).envios);

function almacen(): DeviceStore {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } as unknown as DeviceStore;
}

describe('two tills that were one drawer (card 211)', () => {
  const JUNTA = { id: 'j1', till_id: 't2', name: 'Caja', opened_at: las(9, 20).toISOString(), opened_by: 'Luis', opened_how: 'cuenta', float: '500.00', said: '500.00', floats_were: '1000.00', at: las(12).toISOString(), by: 'Mari', how: 'cuenta', apart: true };
  const juntada = (cajasFrom({ ...RESPUESTA, tills: [{ ...FILA, joined: [JUNTA], counts: [{ ...FILA.counts[0], closed_other: true }] }] }) as Cajas).cajas[0]!;

  it('read with what was joined; a copy kept before it has none', () => {
    expect(juntada.juntas).toEqual([{ id: 'j1', caja: 't2', nombre: 'Caja', abiertaEn: las(9, 20), abrio: 'Luis', fondo: 50000, en: las(12), quien: 'Mari', seSepara: true }]);
    expect([juntada.conteos[0]?.cerroLaOtra, seSepara(juntada)?.id, una('t1').juntas, una('t1').conteos[0]?.cerroLaOtra]).toEqual([true, 'j1', [], false]);
  });

  it('⚠️ asked of two of one place and one name, open at once, not closed a week ago; never of one opened after the other closed', () => {
    const a = una('a', { abiertaEn: las(9) });
    const b = una('b', { abiertaEn: las(10), nombre: ' caja ' });
    const ids = (...c: Caja[]) => parejas(c, las(20)).map((p) => p.map((x) => x.id).join());
    expect(ids(b, a)).toEqual(['a,b']);
    expect(ids(a, { ...b, nombre: 'Barra' })).toEqual([]);
    expect(ids(a, { ...b, lugar: 'l2' })).toEqual([]);
    expect(ids({ ...a, cerradaEn: las(9, 30) }, b)).toEqual([]);
    expect(ids({ ...a, cerradaEn: las(15) }, b)).toEqual(['a,b']);
    expect(ids({ ...a, abiertaEn: las(9, 0, 1), cerradaEn: las(15, 0, 19) }, { ...b, abiertaEn: las(10, 0, 1) })).toEqual([]);
    expect(ids(a, b, una('c', { abiertaEn: las(11) }))).toEqual(['a,b', 'a,c', 'b,c']);
  });

  it('⚠️ what waits on this phone for the one read inside the other is drawn on the one they are; one opened here is not drawn twice', () => {
    const queda = cajasConCola(con(juntada), esperan(abre('t2'), saca('t2', 'm9', 2000, las(13)))).cajas;
    expect(queda.map((c) => [c.id, c.movimientos.length, c.debe])).toEqual([['t1', 2, 123000]]);
  });

  it('⚠️ counted before they were joined, it closed its own and leaves the drawer open; counted after, it closes it', () => {
    const cierra = (h: number) => cajasConCola(con(juntada), esperan(cuenta('t2', 'c9', 50000, true, las(h)))).cajas[0]!;
    expect([cierra(11).cerradaEn, cierra(11).conteos.at(-1)?.cerroLaOtra]).toEqual([null, true]);
    expect(cierra(18).cerradaEn).toEqual(las(18));
  });

  it('⚠️ a till this phone kept from a build before there were joinings is drawn, charged to and closed the same', () => {
    const { juntas: _, ...vieja } = una('t1');
    const guardadas = con(vieja as Caja);
    const cierra = { ...base, tipo: 'cuenta', caja: 't1', conteo: { id: 'k', contado: 100, cierra: true, nota: null }, en: las(18).toISOString() } as unknown as DeUnaCaja;
    expect([paraCobrar(guardadas, 't9'), seSepara(vieja as Caja), cajasConCola(guardadas, [cierra]).cajas[0]?.cerradaEn]).toEqual(['t1', null, las(18)]);
  });

  it('⚠️ the one that stayed, closed here before they were joined and sent now: with 0 the drawer goes on; with money and nothing after, it closes', () => {
    const junta = { id: 'j1', caja: 't2', nombre: 'Caja', abiertaEn: las(9, 20), abrio: 'Luis', fondo: 50000, en: las(17), quien: 'Mari', seSepara: true };
    const quieta = una('t1', { juntas: [junta], movimientos: [], conteos: [] });
    const cierra = (contado: number, a: number) => ({ ...base, tipo: 'cuenta', caja: 't1', conteo: { id: 'k', contado, cierra: true, nota: null }, en: las(a).toISOString() }) as unknown as DeUnaCaja;
    const queda = (e: DeUnaCaja, c = quieta) => cajasConCola(con(c), [e]).cajas[0];
    expect(queda(cierra(0, 16))).toMatchObject({ cerradaEn: null, conteos: [{ cierra: false, cerroLaOtra: true }] });
    expect(queda(cierra(500, 16))?.cerradaEn).toEqual(las(16));
    expect(queda(cierra(500, 10), una('t1', { juntas: [junta] }))?.cerradaEn).toBeNull();
    expect(queda(cierra(0, 18))?.cerradaEn).toEqual(las(18));
  });

  it('answered joined, the other one is gone from the list; and what this phone charged into goes on to the one', () => {
    const queda = conCaja(con(una('t1'), una('t2'), una('t3')), juntada);
    expect(queda.cajas.map((c) => c.id)).toEqual(['t1', 't3']);
    // ⚠️ It keeps saying the one it chose, so taken apart that one has what this phone charged.
    expect([paraCobrar(queda, 't2'), paraCobrar(con(juntada), 't2'), paraCobrar(con(juntada), null), paraCobrar(queda, null), esSuya(juntada, 't2')]).toEqual(['t2', 't2', 't1', undefined, true]);
  });

  it('what is asked, and what is answered', () => {
    const j = { id: 'j', una: 'a', otra: 'b', fondo: 50000 };
    expect([joinTillsArgs('k', j).p_join, joinTillsArgs('k', j, true).p_join.preview]).toEqual([{ id: 'j', till_id: 'a', other_id: 'b', float: '500.00' }, true]);
    expect(juntadasFrom({ joined: false, why: 'solo_ver', before: [FILA, FILA], till: FILA, two_counts: true })).toMatchObject({ k: 'ver', dosConteos: true, antes: [{ id: 't1' }, { id: 't1' }] });
    expect(juntadasFrom({ joined: true, till: FILA, before: [] })).toMatchObject({ k: 'juntas', caja: { id: 't1' } });
    expect([juntadasFrom({ joined: false, why: 'hace_mucho' }), juntadasFrom({ joined: false, why: 'nuevo' }), juntadasFrom({ joined: false, why: 'solo_ver', till: FILA })]).toEqual([{ k: 'no', porque: 'hace_mucho' }, { k: 'no', porque: null }, undefined]);
    expect([separadasFrom({ split: true, tills: [FILA, FILA] })?.cajas.length, separadasFrom({ split: false, why: 'contada', tills: [FILA] })?.hecho, separadasFrom({})]).toEqual([2, false, undefined]);
  });

  it('⚠️ what each comes to: closed, how far off it was; open, what should be there; and every count along the day', () => {
    const cerrada = una('a', { cerradaEn: las(18), conteos: [{ ...una('a').conteos[0]!, cierra: true }] });
    expect([resultadoTexto(cerrada), resultadoTexto(una('a')), resultadoTexto(una('a', { debe: null }))]).toEqual(['Faltan $20', 'Debe haber $1,250', 'Vas a ver si cuadra en cuanto se envíe.']);
    expect([conteosTexto(una('a')), conteosTexto(cerrada), conteosTexto(juntada)]).toEqual([['Conteo de las 13:00 · Se contaron $900 · Faltan $20'], [], ['Cierre de la otra caja · Se contaron $900 · Faltan $20']]);
  });

  it('⚠️ money that waits for a PIN is said: moved in one of them, or given back out of one or out of nobody knows which', () => {
    const devuelve = (id: string, caja?: string): Nuevo => ({ ...base, tipo: 'devuelve', reserva: `${id}:devuelve`, en: las(11), pedido: id, devolucion: { id, pago: 'y', metodo: 'efectivo', monto: 5000, propina: 0, porque: 'Frío' } as never, ...(caja === undefined ? null : { caja }) });
    const espera = (n: Nuevo) => esperanPin(porPedir(enCola(n).envios.map((e) => ({ ...e, pidePin: true }) as never)), [una('t1'), una('t9')]).length;
    expect([espera(saca('t1', 'm', 100)), espera(saca('t5', 'm', 100)), espera(devuelve('p1', 't9')), espera(devuelve('p1', 't5')), espera(devuelve('p1'))]).toEqual([1, 0, 1, 0, 1]);
  });
});

describe('the answer read', () => {
  it('one till whole, its money in centavos', () => {
    const c = cajasFrom(RESPUESTA);
    expect(c).toMatchObject({ dia: '2026-12-27', seOfrece: true, aCiegas: false, sinCaja: 4500, sinCajaPorLugar: null });
    expect(c?.cajas[0]).toMatchObject({ fondo: 50000, abrio: 'Ana', cerradaEn: null, debe: 125000, movimientos: [{ que: 'retiro', monto: 12050, porque: 'Compras', quien: 'Mari' }], conteos: [{ contado: 90000, debia: 92000, diferencia: -2000, tarde: 0 }] });
  });

  it('⚠️ who may not see what should be there is told nothing: never zero, which would say it squares', () => {
    const { expected: _e, charged: _c, refunded: _r, after_closing: _a, ...ciega } = FILA;
    const { expected: _x, difference: _d, late: _l, ...conteo } = FILA.counts[0]!;
    const c = cajasFrom({ offered: true, day: '2026-12-27', blind: true, tills: [{ ...ciega, counts: [conteo] }] });
    expect(c).toMatchObject({ aCiegas: true, sinCaja: null });
    expect([c?.cajas[0]?.debe, c?.cajas[0]?.conteos[0]?.diferencia, diferenciaTexto(c!.cajas[0]!.conteos[0]!)]).toEqual([null, null, null]);
    // Neither works it nor may see it: only which it is.
    const nada = cajasFrom({ offered: true, day: '2026-12-27', blind: true, tills: [{ id: 't1', location_id: 'l1', name: 'Caja', opened_at: FILA.opened_at, closed_at: null }] });
    expect(nada?.cajas[0]).toMatchObject({ fondo: null, abrio: null, movimientos: [], conteos: [], debe: null });
  });

  it('⚠️ the cash in no till is of this place alone: another’s is not said here, and one just opened has none', () => {
    const c = cajasFrom({ ...RESPUESTA, tills: [FILA, { ...FILA, id: 't2', location_id: 'l2' }], outside: '1745.00', outside_by_place: { l1: '45.00', l2: '1700.00' } })!;
    expect(['l1', 'l2', 'l3'].map((l) => [cajasDe(c, l).sinCaja, cajasDe(c, l).cajas.length])).toEqual([[4500, 1], [170000, 1], [0, 0]]);
    expect(cajasDe(c, null)).toBe(c);
    // Not said by place, or not hers to see: nothing, never every place's.
    expect([cajasDe(cajasFrom(RESPUESTA)!, 'l1').sinCaja, cajasDe(sinLoQueDebe(c), 'l1').sinCaja]).toEqual([null, null]);
  });

  it('a field it needs and cannot read is the whole answer unread', () => {
    const malas: unknown[] = [null, { ...RESPUESTA, blind: undefined }, { ...RESPUESTA, day: 'hoy' }, { ...RESPUESTA, tills: [{ ...FILA, float: 500 }] }, { ...RESPUESTA, tills: [{ ...FILA, movements: [{ ...FILA.movements[0], kind: 'otro' }] }] }];
    for (const mala of malas) expect(cajasFrom(mala)).toBeUndefined();
  });

  it('each of the three answers says whether it was written', () => {
    expect(cajaGuardadaFrom({ opened: true, till: FILA })?.hecho).toBe(true);
    expect(cajaGuardadaFrom({ moved: false, why: 'cerrada', till: FILA })).toMatchObject({ hecho: false, caja: { id: 't1' } });
    expect(cajaGuardadaFrom({ counted: true, till: FILA })?.hecho).toBe(true);
    expect(cajaGuardadaFrom({ till: FILA })).toBeUndefined();
  });
});

describe('what is sent', () => {
  it('money as text, the moment always, and no name for the only one', () => {
    expect(openTillArgs('k1', { id: 't', lugar: 'l1', nombre: null, fondo: 50 }, las(9)).p_till).toEqual({ id: 't', location_id: 'l1', float: '0.50', at: las(9).toISOString() });
    expect(openTillArgs('k1', { id: 't', lugar: 'l1', nombre: 'Barra', fondo: 0 }, las(9)).p_till).toMatchObject({ name: 'Barra', float: '0.00' });
    expect(moveTillArgs('k1', 't', { id: 'm', que: 'entrada', monto: 12345, porque: 'x' }, las(9)).p_movement).toMatchObject({ kind: 'entrada', amount: '123.45', reason: 'x', at: las(9).toISOString() });
    expect(countTillArgs('k1', 't', { id: 'c', contado: LO_MAS, cierra: true, nota: null }, las(9)).p_count).toMatchObject({ counted: '99999.99', closes: true, note: null });
  });

  it('every key is one `0124` takes', () => {
    const sql = readFileSync(join(__dirname, '../../supabase/migrations', '0124_the_till.sql'), 'utf8');
    const pares: [string, object][] = [
      ['p_till', openTillArgs('k', { id: 't', lugar: 'l', nombre: 'B', fondo: 0 }, las(9)).p_till],
      ['p_movement', moveTillArgs('k', 't', { id: 'm', que: 'retiro', monto: 1, porque: 'x' }, las(9)).p_movement],
      ['p_count', countTillArgs('k', 't', { id: 'c', contado: 0, cierra: false, nota: null }, las(9)).p_count],
    ];
    for (const [que, llaves] of pares) {
      const suyas = new RegExp(`menu_keys\\(${que}, '[^']+', array\\[([^\\]]+)\\]`).exec(sql)?.[1] ?? '';
      for (const llave of Object.keys(llaves)) expect(suyas, `${que}.${llave}`).toContain(`'${llave}'`);
    }
  });
});

describe('through the queue', () => {
  it('survives the phone closed, and each is sent as she made it', () => {
    const store = almacen();
    escribirCola(store, enCola(abre('t9'), saca('t9', 'm', 5000), cuenta('t9', 'c', 90000, true)), las(18));
    expect(leerCola(store).envios.map((e) => llamadaDe(e).tipo)).toEqual(['abre', 'mueve', 'cuenta']);
  });

  it('⚠️ the same count again is one count; two retiros of the same amount are two', () => {
    expect(enCola(cuenta('t', 'c', 1, false), cuenta('t', 'c', 1, false)).envios).toHaveLength(1);
    expect(enCola(saca('t', 'm1', 100), saca('t', 'm2', 100)).envios).toHaveLength(2);
  });

  it('⚠️ arrived after it was closed: nothing was written, and it says how much', () => {
    const [envio] = esperan(saca('t1', 'm', 20000));
    const nada = noDio(envio!, { hecho: false, caja: una('t1') });
    expect(nada).toEqual({ resultado: 'cerrada', nombre: null, monto: 20000 });
    expect(noDio(envio!, { hecho: true, caja: una('t1') })).toBeNull();
    const estado = { envios: [], rechazos: [{ ...base, reserva: 't1:mueve:m', tipo: 'mueve' as const, falla: 'otra' as const, en: las(12).toISOString(), resultado: 'cerrada', monto: 20000 }] };
    const store = almacen();
    escribirCola(store, estado, las(12));
    const [r] = rechazosDeCaja(leerCola(store), 'u1', 'k1', las(13));
    expect(rechazoTexto(r!)).toBe('El movimiento de $200 no se anotó: alguien ya había cerrado esa caja desde otro teléfono.');
    // Acting on a till again, she has read it.
    expect(rechazosDeCaja(encolar(estado, abre('t2')), 'u1', 'k1', las(13))).toEqual([]);
  });

  it('a till that is not hers is refused for good; anything unknown waits', () => {
    expect(desenlaceDe({ code: '42501', message: 'that till is not at one of your kitchens' }, 'mueve')).toEqual({ tipo: 'final', falla: 'sesion' });
    expect(desenlaceDe({ code: 'TD024', message: 'open_till: the till is not offered now' }, 'abre')).toEqual({ tipo: 'final', falla: 'otra' });
    expect(desenlaceDe({ code: 'TD039' }, 'mueve')).toEqual({ tipo: 'esperar' });
  });

  it('⚠️ what her post does not do with the till is said at once, with its amount, and the count behind it goes', async () => {
    const store = almacen();
    escribirCola(store, enCola(saca('t1', 'm9', 5000), cuenta('t1', 'c9', 24000, true)), las(18));
    const enviadas: string[] = [];
    const drenaje = crearDrenaje({
      leer: () => leerCola(store),
      escribir: (e) => void escribirCola(store, e, las(18)),
      usuario: () => 'u1',
      enviar: async (l) => {
        enviadas.push(l.tipo);
        if (l.tipo === 'mueve') throw { code: 'TD040', message: 'her post does not do that: movimiento' };
        return { hecho: true, caja: una('t1') };
      },
      llego: () => undefined,
      ahora: () => las(18),
    });
    expect(await drenaje.drenar()).toEqual({ stop: 'drained', llegaron: 1, rechazados: 1 });
    expect(enviadas).toEqual(['mueve', 'cuenta']);
    const [r] = rechazosDeCaja(leerCola(store), 'u1', 'k1', las(18));
    expect(rechazoTexto(r!)).toBe('El movimiento de $50 no se anotó. Pide a quien lleva la cocina que lo anote.');
  });

  it('a charge says its till only when this phone chose one', () => {
    const cobro = { ...base, tipo: 'cobro' as const, reserva: 'y', en: las(12), pedido: 'p', pagos: [{ id: 'y', metodo: 'efectivo' as const, monto: 100, propina: 0, recibido: null }] };
    expect(llamadaDe(enCola(cobro).envios[0]!).args).not.toHaveProperty('p_till');
    const store = almacen();
    escribirCola(store, enCola({ ...cobro, caja: 't2' }), las(12));
    expect(llamadaDe(leerCola(store).envios[0]!).args).toMatchObject({ p_till: 't2' });
  });

  // One database, as `open_till` answers: with `fresh`, one of that name already open is the one to use.
  const base2 = () => {
    const cajas: Caja[] = [];
    const recibido: { caja: string; tipo: string }[] = [];
    const telefono = (reloj: () => Date, senal: () => boolean) => {
      const store = almacen();
      const drenaje = crearDrenaje({
        leer: () => leerCola(store), escribir: (e) => void escribirCola(store, e, reloj()), usuario: () => 'u1', llego: () => undefined, ahora: reloj,
        enviar: async (l) => {
          if (!senal()) throw new TypeError('Network request failed');
          if (l.tipo === 'abre') {
            const ya = l.args.p_till.fresh === true ? cajas.find((c) => c.nombre === (l.args.p_till.name ?? 'Caja')) : undefined;
            if (ya !== undefined) return { hecho: false, caja: ya };
            cajas.push(una(l.args.p_till.id, { abiertaEn: new Date(l.args.p_till.at), abrio: `T${cajas.length + 1}` }));
            return { hecho: true, caja: cajas[cajas.length - 1] };
          }
          recibido.push({ tipo: l.tipo, caja: String((l.args as { p_till?: string; p_till_id?: string }).p_till ?? (l.args as { p_till_id?: string }).p_till_id) });
          return { hecho: true, caja: cajas[0] };
        },
      });
      return { store, drenaje, hace: (...n: Nuevo[]) => void escribirCola(store, n.reduce(encolar, leerCola(store)), reloj()) };
    };
    return { cajas, recibido, telefono };
  };
  const cobra = (caja: string, en: Date): Nuevo => ({ ...base, tipo: 'cobro', reserva: `p:${caja}`, en, pedido: 'p', caja, pagos: [{ id: `y${caja}`, metodo: 'efectivo', monto: 100, propina: 0, recibido: null }] });

  it('⚠️ two phones with signal open at once: one till, and what the second had for its own goes to it', async () => {
    const { cajas, recibido, telefono } = base2();
    let ahora = las(9);
    const [a, b] = [telefono(() => ahora, () => true), telefono(() => ahora, () => true)];
    a.hace(abre('ta', las(9)));
    b.hace(abre('tb', las(9)), saca('tb', 'm', 100, las(9)), cobra('tb', las(9)), cuenta('tb', 'c', 5, true, las(9)));
    ahora = new Date(las(9).getTime() + 2000);
    await a.drenaje.drenar();
    expect((await b.drenaje.drenar()).stop).toBe('drained');
    expect(cajas.map((c) => c.id)).toEqual(['ta']);
    expect(recibido).toEqual([{ tipo: 'mueve', caja: 'ta' }, { tipo: 'cobro', caja: 'ta' }, { tipo: 'cuenta', caja: 'ta' }]);
    // She is told that hers was not opened, nor its float written.
    expect(rechazosDeCaja(leerCola(b.store), 'u1', 'k1', ahora).map(rechazoTexto)).toEqual(['Ya había una caja abierta con ese nombre. Se usa esa, con el fondo que ya tenía.']);
  });

  it('⚠️ two phones with no signal: both kept, each at its real hour with its own cash, and everybody is told', async () => {
    const { cajas, recibido, telefono } = base2();
    let [ahora, senal] = [las(9), false];
    const [a, b] = [telefono(() => ahora, () => senal), telefono(() => ahora, () => senal)];
    a.hace(abre('ta', las(9)), cobra('ta', las(9, 5)));
    b.hace(abre('tb', las(9, 20)), cobra('tb', las(9, 25)));
    await a.drenaje.drenar();
    [ahora, senal] = [las(10), true];
    await a.drenaje.drenar();
    await b.drenaje.drenar();
    expect(cajas.map((c) => [c.id, c.abiertaEn])).toEqual([['ta', las(9)], ['tb', las(9, 20)]]);
    expect(recibido.map((r) => r.caja)).toEqual(['ta', 'tb']);
    const iguales = repetidas(con(...cajas));
    expect(cualesTexto(iguales, ahora)).toBe('la de T1, desde las 9:00; la de T2, desde las 9:20');
    expect(nombreDeCaja(cajas[0]!, iguales, ahora)).toBe('Caja · La de T1, desde las 9:00');
    // ⚠️ Opened by one person in the same minute, they still never read alike.
    const dos = [una('b', { abrio: 'Ana', fondo: 50000 }), una('a', { abrio: 'Ana', fondo: 20000 }), una('c', { abrio: 'Ana', fondo: 20000 })];
    expect(dos.map((c) => nombreDeCaja(c, dos, ahora))).toEqual(['Caja · La de Ana, desde las 9:10, empezó con $500', 'Caja · La de Ana, desde las 9:10, empezó con $200 (1)', 'Caja · La de Ana, desde las 9:10, empezó con $200 (2)']);
    // Another name, another place or one closed is no doubt at all.
    expect([repetidas(con(una('x'), una('y', { nombre: 'Barra' }))), repetidas(con(una('x'), una('y', { lugar: 'l2' }))), repetidas(con(una('x'), una('y', { cerradaEn: las(9) })))]).toEqual([[], [], []]);
  });

  it('landed, the till is drawn as the database keeps it, whether it was written or not', async () => {
    const client = new QueryClient();
    client.setQueryData(cajaKey('u1', 'k1'), con(una('t1')));
    const [envio] = esperan(cuenta('t1', 'c', 90000, true));
    await dibujarLlegada(client, envio!, { hecho: false, caja: una('t1', { cerradaEn: las(17) }) });
    expect(client.getQueryData<Cajas>(cajaKey('u1', 'k1'))?.cajas).toEqual([una('t1', { cerradaEn: las(17) })]);
  });
});

describe('what is drawn', () => {
  it('hers only while she uses it and Wera offers it', () => {
    const lo = (parte: Partial<LoQueUsa>): LoQueUsa => ({ elecciones: { caja: { estado: 'on', desde: las(9) } }, ofrecidos: ['caja'], proximamente: false, pedidosDeMenu: 0, ...parte });
    expect([usaCaja(undefined), usaCaja(lo({})), usaCaja(lo({ ofrecidos: [] })), usaCaja(lo({ elecciones: {} })), usaCaja(lo({}), ['pedidos'])]).toEqual([false, true, false, false, false]);
  });

  it('opened, moved and closed with no signal, all of it is there', () => {
    const c = cajasConCola(con(), esperan(abre('t9'), saca('t9', 'm', 5000), cuenta('t9', 'c', 45000, true))).cajas;
    expect(c).toHaveLength(1);
    expect(c[0]).toMatchObject({ id: 't9', nombre: 'Caja', fondo: 50000, cerradaEn: las(18), debe: null, movimientos: [{ monto: 5000 }], conteos: [{ contado: 45000, diferencia: null }] });
    // ⚠️ Not known yet is not that it squares.
    expect(diferenciaTexto(cierreDe(c[0]!)!)).toBeNull();
  });

  it('⚠️ one already read is not drawn twice; money out moves what should be there', () => {
    const leida = una('t1');
    expect(cajasConCola(con(leida), esperan(saca('t1', 'm1', 12050))).cajas[0]).toEqual(leida);
    expect(cajasConCola(con(leida), esperan(saca('t1', 'm7', 5000))).cajas[0]?.debe).toBe(120000);
    expect(cajasConCola(con(una('t1', { debe: null })), esperan(saca('t1', 'm7', 5000))).cajas[0]?.debe).toBeNull();
  });

  it('those open, those closed today, and nothing of a copy read another day', () => {
    const c = con(una('ayer', { cerradaEn: las(20, 0, 26) }), una('sigue', { abiertaEn: las(9, 0, 26) }), una('m', { cerradaEn: las(12) }), una('t', { cerradaEn: las(18) }));
    expect([abiertas(c).map((x) => x.id), cerradasHoy(c, las(19)).map((x) => x.id)]).toEqual([['sigue'], ['t', 'm']]);
    expect(desdeTexto(una('x'), las(19))).toBe('Desde las 9:10');
    expect(desdeTexto(una('x', { abiertaEn: las(9, 0, 26) }), las(19))).toBe('Desde ayer 9:00');
    expect(conCaja(con(una('a')), una('b')).cajas.map((x) => x.id)).toEqual(['a', 'b']);
  });

  it('the latest thing first, and the tile in a word', () => {
    expect(sucesosDe(una('t1')).map((s) => ('mueve' in s ? 'mueve' : 'cuenta'))).toEqual(['cuenta', 'mueve']);
    expect(cajaEnVivo(con(), las(9))).toMatchObject({ valor: 'Sin abrir', porHacer: false });
    expect(cajaEnVivo(con(una('t1')), las(12))).toMatchObject({ valor: 'Abierta', detalle: 'Desde las 9:10' });
    expect(cajaEnVivo(con(una('t1'), una('t2')), las(12)).valor).toBe('2 abiertas');
    expect(cajaEnVivo(con(una('t1', { cerradaEn: las(18, 5) })), las(19))).toMatchObject({ valor: 'Cerrada', detalle: 'A las 18:05' });
  });

  it('whether it squares', () => {
    const c = una('t1').conteos[0]!;
    expect([diferenciaTexto(c), diferenciaTexto({ ...c, diferencia: 0 }), diferenciaTexto({ ...c, diferencia: 550 })]).toEqual(['Faltan $20', 'Cuadra', 'Sobran $5.50']);
  });
});

describe('the count, and what this phone keeps', () => {
  it('bills and coins added up; a box that is not a number of pieces is said', () => {
    expect(sumaDe({})).toBe(0);
    expect(sumaDe({ 50000: '2', 10000: ' 3 ', 50: '5', 100: '' })).toBe(130250);
    for (const mal of ['1.5', '-2', 'dos', '12345']) expect(sumaDe({ 10000: mal })).toBeNull();
    expect([...BILLETES].sort((a, b) => b - a)).toEqual([...BILLETES]);
  });

  it('a reason with a card’s number is said before it is sent', () => {
    expect([pareceCuenta('4111 1111 1111 1111'), pareceCuenta('012180001234567897'), pareceCuenta('Gas 55 1234 5678'), pareceCuenta('Compras')]).toEqual([true, true, false, false]);
  });

  it('⚠️ with one open, it is that one; with two, only the one this phone chose', () => {
    expect(paraCobrar(undefined, 't1')).toBeUndefined();
    expect([paraCobrar(con(una('t1')), 't1'), paraCobrar(con(una('t1')), null), paraCobrar(con(), 't1')]).toEqual(['t1', 't1', undefined]);
    const dos = con(una('t1'), una('t2'));
    expect([paraCobrar(dos, 't2'), paraCobrar(dos, null), paraCobrar(dos, 'ya no'), paraCobrar(con(una('t1'), una('t2', { cerradaEn: las(18) })), 't2')]).toEqual(['t2', undefined, undefined, 't1']);
  });

  it('⚠️ and with two and none said, whoever charges in cash is asked, from a table and an order too', () => {
    const dos = con(una('t1'), una('t2'));
    expect([faltaCual(dos, null), faltaCual(dos, 'ya no'), faltaCual(dos, 't2'), faltaCual(con(una('t1')), null), faltaCual(con(), null)]).toEqual([true, true, false, false, false]);
    const cobro = readFileSync(join(__dirname, '../src/ui/Cobro.tsx'), 'utf8');
    expect(cobro).toMatch(/const sinCaja = useFaltaCualCaja\(kitchenId\);/);
    expect(cobro).toMatch(/noSeCobra\(debe, .*\{ parteMal: mal, montoMal, sinCaja \}\)/);
    expect(cobro).toMatch(/\{sinCaja && c\.metodo === 'efectivo' && <CualCaja kitchenId=\{kitchenId\} \/>\}/);
  });

  it('keeps each thing apart, per kitchen, and what it cannot read as nothing', () => {
    const store = almacen();
    guardarDeAqui(store, 'k1', { lugar: 'l1' });
    guardarDeAqui(store, 'k1', { avisado: '2026-12-27' });
    expect(deAqui(store, 'k1')).toEqual({ lugar: 'l1', elegida: null, avisado: '2026-12-27', fuera: null });
    expect(deAqui(store, 'k2').lugar).toBeNull();
    store.setItem('cocina.caja.k2', '[1');
    expect(deAqui(store, 'k2').elegida).toBeNull();
  });

  it('the cash that is in no till is said while none is open, and not again once she opened one with it', () => {
    const c = (sinCaja: number | null, ...cajas: Caja[]): Cajas => ({ ...con(...cajas), sinCaja });
    expect(fueraDeCaja(c(9500), null, 'l1')).toBe(9500);
    expect([fueraDeCaja(c(null), null, 'l1'), fueraDeCaja(c(9500, una('t1')), null, 'l1')]).toEqual([null, null]);
    // She opened with it, closed, and sold $40 more.
    const visto = { dia: '2026-12-27', monto: 9500, lugar: 'l1' };
    expect([fueraDeCaja(c(9500), visto, 'l1'), fueraDeCaja(c(13500), visto, 'l1')]).toEqual([null, 4000]);
    expect(fueraDeCaja(c(9500), { ...visto, dia: '2026-12-26' }, 'l1')).toBe(9500);
    // ⚠️ What she opened with at one place is not taken off another's.
    expect(fueraDeCaja(c(9500), visto, 'l2')).toBe(9500);
    const store = almacen();
    guardarDeAqui(store, 'k1', { fuera: visto });
    expect(deAqui(store, 'k1').fuera).toEqual(visto);
  });
});
