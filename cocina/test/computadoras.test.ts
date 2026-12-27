import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { VACIA, adoptar, crearDrenaje, encolar, type EstadoDeCola } from '@/api/cola';
import { abreComputadoras, abrioFrom, abrirArgs, mostradorFrom, noAbreMessage, numeroAgrupado, sinComputadoras, soloDigitos } from '@/api/computadoras';
import { redirectFor } from '@/auth/guard';
import { cuandoFue, detalleDeComputadora } from '@/lib/computadoras';
import { ES } from '@/strings';

// The counter's computer (`0139`, card wera-mx/pendientes#52): what each answer means, where the
// guard puts it, and whose an unsent handover is when it is opened again.
describe("the counter's computer", () => {
  it('reads each of the four states, and refuses one it does not know', () => {
    expect(mostradorFrom({ state: 'ninguna' })).toEqual({ estado: 'ninguna' });
    expect(mostradorFrom({ state: 'cerrada' })).toEqual({ estado: 'cerrada' });
    expect(mostradorFrom({ state: 'espera', number: '048291', expires_at: 'x' })).toEqual({ estado: 'espera', numero: '048291' });
    expect(mostradorFrom({ state: 'abierta', opened_by: ' ', opened_at: 't' })).toEqual({ estado: 'abierta', quien: null, desde: 't' });
    for (const raro of [null, {}, { state: 'espera' }, { state: 'abierta' }, { state: 'otra' }]) expect(() => mostradorFrom(raro)).toThrow();
  });

  it('shows the number in two halves and sends its six digits, zeros kept', () => {
    expect(numeroAgrupado('048291')).toBe('048 291');
    expect(numeroAgrupado('04')).toBe('04');
    expect(soloDigitos('048 291 7')).toBe('048291');
    expect(abrirArgs('lugar', '048 291')).toEqual({ p_location_id: 'lugar', p_number: '048291' });
  });

  it('says why a number opened nothing', () => {
    expect(abrioFrom({ result: 'abierta' })).toBe(true);
    expect(abrioFrom({ result: 'no_valido' })).toBe(false);
    expect(noAbreMessage(null)).toBe(ES.computadoras.noValido);
    expect(noAbreMessage({ code: 'TD028' })).toBe(ES.computadoras.esperar);
    expect(noAbreMessage({ code: '42501' })).toBe(ES.api.errors.sessionEnded);
  });

  it('is a row of its own, never one of the people, and says when', () => {
    const ahora = new Date(2026, 11, 26, 13, 0);
    const una = { id: 'pc', opened_by: 'Mari', opened_at: new Date(2026, 11, 25, 9, 5).toISOString(), last_used_at: null };
    expect(sinComputadoras([{ user_id: 'mari' }, { user_id: 'pc' }], [una])).toEqual([{ user_id: 'mari' }]);
    expect(sinComputadoras(undefined, [una])).toBeUndefined();
    expect(detalleDeComputadora(una, ahora)).toBe('La abrió Mari ayer a las 9:05. Todavía no llega nada');
    expect(cuandoFue(new Date(2026, 11, 26, 0, 5).toISOString(), ahora)).toBe('hoy a las 0:05');
    expect(cuandoFue(new Date(2026, 10, 3, 8, 0).toISOString(), ahora)).toBe('el 3 de noviembre a las 8:00');
  });

  it('waits at its number, not where a kitchen is made, and goes to *Hoy* once open', () => {
    const base = { ready: true, hasSession: true, mostrador: true } as const;
    expect(redirectFor({ ...base, membership: 'none', group: 'cocina' })).toBe('/mostrador');
    expect(redirectFor({ ...base, membership: 'none', group: 'onboarding' })).toBe('/mostrador');
    expect(redirectFor({ ...base, membership: 'none', group: 'auth' })).toBeNull();
    expect(redirectFor({ ...base, membership: 'member', group: 'auth' })).toBe('/');
  });

  it('⚠️ opened again, sends what it left at THIS kitchen — never a person’s, nor another kitchen’s', () => {
    const en = new Date('2026-12-26T18:00:00Z');
    const con = (estado: EstadoDeCola, usuario: string, cocina: string, reserva: string) =>
      encolar(estado, { tipo: 'entrega', usuario, cocina, reserva, en });
    let cola = con(VACIA, 'pc1', 'fonda', 'a');
    cola = con(cola, 'mari', 'fonda', 'b');
    cola = con(cola, 'pc1', 'otra', 'c');
    cola = con(cola, 'pc2', 'fonda', 'a');
    const despues = adoptar(cola, ['pc1', 'pc2'], 'pc2', 'fonda');
    expect(despues?.envios.map((e) => [e.usuario, e.cocina, e.reserva])).toEqual([
      ['pc2', 'fonda', 'a'],
      ['mari', 'fonda', 'b'],
      ['pc1', 'otra', 'c'],
    ]);
    expect(adoptar(cola, [], 'pc2', 'fonda')).toBeNull();
  });

  it('⚠️ closed, it loses nothing: what the database refuses it stays, and a person’s is refused for good', async () => {
    const drenar = async (esMostrador: boolean) => {
      let cola = encolar(VACIA, { tipo: 'entrega', usuario: 'pc1', cocina: 'fonda', reserva: 'a', en: new Date() });
      const drenaje = crearDrenaje({
        leer: () => cola,
        escribir: (siguiente) => {
          cola = siguiente;
        },
        usuario: () => 'pc1',
        esMostrador: () => esMostrador,
        enviar: () => Promise.reject({ code: '42501', message: 'hand_over_reservation: that reservation is not at one of your kitchens' }),
        llego: () => undefined,
        ahora: () => new Date(),
      });
      return { stop: (await drenaje.drenar()).stop, esperan: cola.envios.length, rechazos: cola.rechazos.length };
    };
    expect(await drenar(true)).toEqual({ stop: 'failed', esperan: 1, rechazos: 0 });
    expect(await drenar(false)).toEqual({ stop: 'drained', esperan: 0, rechazos: 1 });
  });

  it('is opened and closed by whoever runs the kitchen, and by nobody else', () => {
    expect((['owner', 'manager', 'staff', null, undefined] as const).map(abreComputadoras)).toEqual([true, true, false, false, false]);
  });

  // ⚠️⚠️ SEEN ON A SIMULATED PHONE, 2026-12-27: with a team, the owner's list is one row to *Equipo*, and the
  // computers had gone with the rest of it — so a lost one could not be closed. Every *Mi cocina* draws them.
  it('⚠️ has its rows and its sheet in every Mi cocina: the owner’s alone, with a team, and an Encargado’s', () => {
    const fuente = (path: string) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8').replace(/\s+/g, ' ');
    const quien = fuente('ui/QuienTrabajaAqui.tsx');
    const corte = quien.indexOf('return ( <View', quien.indexOf('hayEquipo(suEquipo)) {') + 200);
    const mi = fuente('app/(cocina)/(tabs)/mi-cocina.tsx');
    const conEquipo = quien.slice(quien.indexOf('hayEquipo(suEquipo)) {'), corte);
    for (const vista of [conEquipo, quien.slice(corte)]) {
      expect(vista.match(/\{filas\}/g)).toHaveLength(1);
      expect(vista.match(/\{hoja\}/g)).toHaveLength(1);
    }
    expect(conEquipo).toContain('<FilaDeEquipo');
    const ayudante = mi.slice(mi.indexOf('function MiCocinaDeAyudante'));
    expect(ayudante).toContain('{computadoras.filas} </Grupo>');
    expect(ayudante).toContain('{computadoras.hoja}');
  });
});
