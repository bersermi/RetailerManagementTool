import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import type { Miembro } from '@/api/personas';
import { COSAS, NADA_LLEVA, TODO_SI, llevaDe, mientrasSeLeen, noEsDeSuPuesto, permisoPayload, pidePin, poderesFrom, porQueNo, quienAutoriza, respuestaFrom, seDibuja } from '@/api/poderes';
import type { Mosaico } from '@/lib/loQueUsas';
import { mosaicosPara } from '@/lib/ayudante';
import { EN_USO, pestanasPara } from '@/navigation/pestanas';
import { ES } from '@/strings';

// Card 153: what each post sees, and a permission with a PIN (`0121`).

const NO = Object.fromEntries(COSAS.map((c) => [c, 'no']));
const SQL = ['0121_what_each_post_may_do', '0149_each_post_does_its_own'].map((n) => readFileSync(new URL(`../../supabase/migrations/${n}.sql`, import.meta.url), 'utf8')).join('');

describe('what a post may do', () => {
  it('reads the database’s own answer; what it does not say is a no', () => {
    const p = poderesFrom({ powers: { pedir: 'si', cobrar: 'domicilio', devolver: 'pin', agotar: 'quien sabe', algo_nuevo: 'si' }, manager: [] });
    // ⚠️ `0149`'s two, of a database without it, are what they were: anybody's.
    expect(p).toEqual({ ...NO, pedir: 'si', cobrar: 'domicilio', devolver: 'pin', publicar: 'si', insumos: 'si' });
    expect(poderesFrom({ powers: { publicar: 'no', insumos: 'quien sabe' } })).toEqual(NO);
    for (const mal of [null, {}, { powers: null }, { powers: [] }, 'si']) expect(poderesFrom(mal)).toBeUndefined();
  });

  it('asks only for what the database knows', () => {
    for (const cosa of COSAS) expect(SQL, cosa).toContain(`'${cosa}'`);
  });

  it('a button is drawn with a PIN too; one for deliveries, only on a delivery; unread, never', () => {
    const p = poderesFrom({ powers: { devolver: 'pin', cobrar: 'domicilio', caja: 'turno' } });
    expect(seDibuja(p, 'devolver')).toBe(true);
    expect(seDibuja(p, 'cobrar')).toBe(false);
    expect(seDibuja(p, 'cobrar', true)).toBe(true);
    expect(seDibuja(p, 'caja')).toBe(true);
    expect(seDibuja(p, 'pedir')).toBe(false);
    expect(seDibuja(undefined, 'pedir')).toBe(false);
  });

  it('each post its tabs: never more than four, the ends never move, and everything while unread', () => {
    const rutas = (powers: Record<string, string>) => pestanasPara(poderesFrom({ powers })).map((p) => p.ruta);
    expect(pestanasPara(undefined)).toEqual(EN_USO);
    expect(pestanasPara(TODO_SI)).toEqual(EN_USO);
    expect(rutas({ comandas: 'si' })).toEqual(['index', 'apartados', 'mi-cocina']);
    expect(rutas({ cobrar: 'domicilio' })).toEqual(['index', 'apartados', 'mi-cocina']);
    expect(rutas({ compras: 'si' })).toEqual(['index', 'mi-cocina']);
    expect(pestanasPara(TODO_SI).length).toBeLessThanOrEqual(4);
  });
});

describe('while what she may do cannot be read (card 235)', () => {
  const aparato = poderesFrom({ offered: true, powers: { pedir: 'si', cobrar: 'si', caja: 'si', devolver: 'pin', comandas: 'si', publicar: 'no', insumos: 'si' } });

  it('⚠️ what was last read as not hers is not drawn; and never more than the device’s, whoever she says she is', () => {
    const ofertas = mientrasSeLeen(poderesFrom({ offered: true, powers: { publicar: 'si', insumos: 'no' } }), aparato);
    expect([ofertas?.pedir, ofertas?.cobrar, ofertas?.comandas, ofertas?.insumos, ofertas?.seOfrece]).toEqual(['no', 'no', 'no', 'no', true]);
    expect(mientrasSeLeen(TODO_SI, aparato)).toEqual(aparato);
  });

  it('never read here, the device’s: a kitchen does not stop', () => {
    expect(mientrasSeLeen(undefined, aparato)).toEqual(aparato);
    expect(mientrasSeLeen(undefined, undefined)).toBeUndefined();
  });

  it('a read refused to her post is told from any other failure', () => {
    expect([{ code: 'TD040' }, { code: '42501' }, new TypeError('Network request failed'), null].map(noEsDeSuPuesto)).toEqual([true, false, false, false]);
  });
});

describe('what the owner lets her manager do', () => {
  const reglas = { promociones: true, numeros: false, equipo: false };
  it('the owner everything, her manager what she says, a helper nothing — and unknown is not a no', () => {
    expect(llevaDe('owner', undefined)).toEqual({ duena: true, promociones: true, numeros: true });
    expect(llevaDe('manager', reglas)).toEqual({ duena: false, promociones: true, numeros: false });
    expect(llevaDe('staff', reglas)).toEqual(NADA_LLEVA);
    expect(llevaDe(null, reglas)).toEqual(NADA_LLEVA);
    expect(llevaDe(undefined, reglas)).toBeUndefined();
    expect(llevaDe('manager', undefined)).toBeUndefined();
    expect(llevaDe('manager', undefined, true)).toEqual(NADA_LLEVA);
  });

  it('⚠️ is never read from the posts’ table, which says yes to everything while the team is off', () => {
    const codigo = readFileSync(new URL('../src/api/poderes.ts', import.meta.url), 'utf8').replace(/^\s*(\/\/|\*|\/\*\*).*$/gm, '');
    expect(codigo).not.toMatch(/COSAS = \[[^\]]*'(promociones|numeros|equipo)'/);
  });

  it('her tiles: the card goes with promotions', () => {
    const tile = (servicio: Mosaico['servicio']): Mosaico => ({ servicio, abre: `/${servicio}` as Mosaico['abre'], vivo: null });
    const todos = [tile('tarjeta'), tile('promociones'), tile('numeros')];
    expect(mosaicosPara(todos, { duena: false, promociones: true, numeros: false }).map((m) => m.servicio)).toEqual(['tarjeta', 'promociones']);
    expect(mosaicosPara(todos, { duena: false, promociones: false, numeros: true }).map((m) => m.servicio)).toEqual(['numeros']);
  });
});

describe('a permission with a PIN', () => {
  it('names one thing, and sends what the database reads', () => {
    expect(permisoPayload({ que: 'devolver', de: ['a'], monto: 8550 }, 'p', '4821')).toEqual({ person_id: 'p', pin: '4821', what: 'devolver', targets: ['a'], amount: '85.50' });
    expect(permisoPayload({ que: 'cajon', de: ['a'] }, 'p', '4821')).not.toHaveProperty('amount');
    expect(pidePin({ code: 'TD038' })).toBe(true);
    for (const otro of [{ code: 'TD040' }, null, 'TD038', new Error('x')]) expect(pidePin(otro)).toBe(false);
  });

  it('says why not, with her name', () => {
    expect(respuestaFrom({ allowed: true, by: 'Mari' })).toEqual({ si: true, por: 'Mari' });
    expect(respuestaFrom({})).toBeUndefined();
    const no = (why: string, tries_left?: number) => {
      const r = respuestaFrom({ allowed: false, why, tries_left });
      if (r === undefined || r.si) throw new Error('read as a yes');
      return porQueNo(r, 'Mari');
    };
    expect(no('pin', 4)).toBe(ES.permiso.pinMal);
    expect(no('pin', 1)).toBe('Ese PIN no es. Queda 1 intento.');
    expect(no('cerrado')).toContain('Mari');
    expect(no('sin_pin')).toContain('Mi cocina › Equipo');
    expect(no('no_puede')).toContain('ya no puede');
    expect(no('otra_sucursal')).toBe('Mari trabaja en otra sucursal.');
    // Refused for a reason this build does not know: never a yes.
    expect(no('otra_cosa')).toBe(ES.permiso.pinMal);
  });

  it('is asked of whoever runs the kitchen and has a PIN', () => {
    const m = (id: string, nivel: Miembro['nivel'], conPin: boolean): Miembro => ({ id, nombre: id, nivel, puestos: [], conCuenta: true, cuentaId: null, yo: false, conPin, cerrado: null });
    const personas = [m('duena', 'owner', false), m('encargada', 'manager', true), m('caja', 'staff', true)];
    expect(quienAutoriza({ seOfrece: true, personas }).map((p) => p.id)).toEqual(['encargada']);
    expect(quienAutoriza(undefined)).toEqual([]);
  });
});
