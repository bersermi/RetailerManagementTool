import { describe, expect, it } from 'vitest';

import type { Platillo, Platillos } from '@/api/platillos';
import {
  NADA_NUEVO, alReves, aplicar, claveDe, cuantosPlatillos, dejarDeshacer, deshacerDe, enLimpio, escribir, escritosDe, filasDe, filtrados, hechoDe, loQueSeDeshace, moverPrecios, ponerATodos, pesosDe, porGuardar, trasGuardar,
  trasElChoque, type Cambio, type Escritos,
} from '@/lib/cambiosDeMenu';
import { forgetCache } from '@/api/persist';

const PASTOR: Platillo = {
  id: 'd1', categoria: 'c1', nombre: 'Tacos al pastor', descripcion: 'Con piña', foto: 'k/1.jpg', precio: 1800, dias: [1, 2], desde: 480, hasta: 720,
  activo: true, orden: 0, version: 7, noHay: null, tamanos: [], grupos: ['g1'],
};
const AGUA: Platillo = {
  ...PASTOR, id: 'd2', categoria: null, nombre: 'Agua de limón', precio: null, version: 3, grupos: [],
  tamanos: [{ id: 's1', nombre: 'Chica', precio: 1550, noHay: null }, { id: 's2', nombre: 'Grande', precio: 2500, noHay: null }],
};
const MENU: Platillos = {
  seOfrecen: true, hoy: '2026-12-27', grupos: [], platillos: [PASTOR, AGUA],
  categorias: [{ id: 'c1', nombre: 'Tacos', orden: 0, version: 1 }, { id: 'c2', nombre: 'Bebidas', orden: 1, version: 1 }],
};
const con = (id: string, parte: Partial<Platillo>, menu = MENU): Platillos => ({ ...menu, platillos: menu.platillos.map((p) => (p.id === id ? { ...p, ...parte } : p)) });
/** The menu as the database would answer it after that save. */
const guardada = (menu: Platillos, cambios: readonly Cambio[]): Platillos => {
  const { guardado } = aplicar(cambios, menu);
  return { ...menu, platillos: menu.platillos.map((p) => { const van = guardado.platillos?.find((g) => g.id === p.id); return van === undefined ? p : { ...van, version: p.version + 1 }; }) };
};
const precio = (a: number, de = 1800): Cambio => ({ platillo: 'd1', tamano: null, campo: 'precio', de, a });
const subidos = porGuardar(moverPrecios({}, filasDe(MENU.platillos), 'subir', 'porciento', '10')).cambios;

describe('many prices at once', () => {
  it('raises every price in view by a percentage or by pesos, each size its own, and says no price twice', () => {
    expect(subidos.map((c) => [c.platillo, c.tamano, c.a])).toEqual([['d1', null, 2000], ['d2', 's1', 1700], ['d2', 's2', 2800]]);
    const dos = moverPrecios(moverPrecios({}, filasDe(MENU.platillos), 'subir', 'pesos', '5'), filasDe(MENU.platillos), 'subir', 'pesos', '5');
    expect(porGuardar(dos).cambios.map((c) => c.a)).toEqual([2300, 2100, 3000]);
    expect(moverPrecios({}, filasDe([PASTOR]), 'bajar', 'pesos', '500')).toMatchObject({ [claveDe('d1', null, 'precio')]: { a: '0.50' } });
    for (const nada of ['', '0', 'diez']) expect(moverPrecios({}, filasDe(MENU.platillos), 'subir', 'pesos', nada)).toEqual({});
  });

  it('goes in one save, each dish whole with the version read, and comes back the same way', () => {
    const { guardado, hechos, chocan } = aplicar(subidos, MENU);
    expect([hechos.length, chocan.length, cuantosPlatillos(hechos)]).toEqual([3, 0, 2]);
    expect(guardado.platillos).toEqual([{ ...PASTOR, precio: 2000 }, { ...AGUA, tamanos: [{ ...AGUA.tamanos[0], precio: 1700 }, { ...AGUA.tamanos[1], precio: 2800 }] }]);
    const despues = guardada(MENU, subidos);
    const vuelta = aplicar(alReves(hechos), despues);
    expect(vuelta.chocan).toEqual([]);
    expect(vuelta.guardado.platillos?.map(({ version: _v, ...p }) => p)).toEqual(expect.arrayContaining(MENU.platillos.map(({ version: _v, ...p }) => p)));
  });

  it('is no change once it is back as it was, and saves nothing while a price is not one', () => {
    const uno = escribir({}, { platillo: 'd1', tamano: null, campo: 'precio', de: 1800, a: '20' });
    expect(escribir(uno, { platillo: 'd1', tamano: null, campo: 'precio', de: 1800, a: '18' })).toEqual({});
    // Half way it may read as the price there was: it stays as typed, saves nothing, and goes when she leaves the box.
    const casi = escribir(uno, { platillo: 'd1', tamano: null, campo: 'precio', de: 1800, a: '18.0' });
    expect(casi[claveDe('d1', null, 'precio')]?.a).toBe('18.0');
    expect(porGuardar(casi).cambios).toEqual([]);
    expect(enLimpio(casi, claveDe('d1', null, 'precio'))).toEqual({});
    expect(enLimpio(uno, claveDe('d1', null, 'precio'))).toBe(uno);
    for (const mal of ['', '0', 'veinte', '1,2.5.3', '100000']) {
      expect([...porGuardar(escribir({}, { platillo: 'd1', tamano: null, campo: 'precio', de: 1800, a: mal })).malos]).toEqual([claveDe('d1', null, 'precio')]);
    }
  });
});

describe('somebody else changed the menu meanwhile', () => {
  it('a new description does not stop the price from going back, and is kept', () => {
    const otra = con('d1', { descripcion: 'Con piña y cebolla', version: 9 }, guardada(MENU, [precio(2000)]));
    expect(aplicar(alReves([precio(2000)]), otra).guardado.platillos).toEqual([{ ...PASTOR, descripcion: 'Con piña y cebolla', version: 9 }]);
  });

  it('a price somebody changed stays and is named, saving or taking back; the others go back', () => {
    const suyo = con('d1', { precio: 2200, version: 9 }, guardada(MENU, subidos));
    const vuelta = aplicar(alReves(subidos), suyo);
    expect(vuelta.chocan).toMatchObject([{ nombre: 'Tacos al pastor', hay: 2200 }]);
    expect(vuelta.guardado.platillos?.map((p) => p.id)).toEqual(['d2']);
    expect(aplicar([precio(2000)], con('d1', { precio: 1900 }))).toMatchObject({ hechos: [], chocan: [{ hay: 1900 }], guardado: { platillos: [] } });
  });

  it('a dish, a size or a part that is gone is told, never made again', () => {
    expect(aplicar([precio(2000)], { ...MENU, platillos: [AGUA] }).chocan).toMatchObject([{ hay: undefined }]);
    expect(aplicar(subidos, con('d2', { precio: 2000, tamanos: [] })).chocan.map((c) => c.hay)).toEqual([undefined, undefined]);
    const aBebidas: Cambio = { platillo: 'd1', tamano: null, campo: 'parte', de: 'c1', a: 'c2' };
    expect(aplicar([aBebidas], { ...MENU, categorias: MENU.categorias.slice(0, 1) }).hechos).toEqual([]);
  });

  it('she saves hers knowingly after being told, and lets go of what is no longer there', () => {
    const escritos: Escritos = { ...moverPrecios({}, filasDe(MENU.platillos), 'subir', 'porciento', '10') };
    const ahora = { ...con('d1', { precio: 1900 }), platillos: [{ ...PASTOR, precio: 1900 }] };
    const otra = trasElChoque(escritos, aplicar(porGuardar(escritos).cambios, ahora).chocan);
    expect(porGuardar(otra).cambios).toEqual([precio(2000, 1900)]);
    expect(aplicar(porGuardar(otra).cambios, ahora).chocan).toEqual([]);
  });
});

describe('what a save adds', () => {
  const nuevos = {
    categorias: [{ id: 'c9', nombre: 'Postres', orden: 2 }],
    platillos: [{ ...PASTOR, id: 'n1', nombre: 'Flan', categoria: 'c9', version: undefined }],
  };
  const entra: Platillos = { ...MENU, categorias: [...MENU.categorias, { id: 'c9', nombre: 'Postres', orden: 2, version: 1 }], platillos: [PASTOR, { ...AGUA, categoria: 'c9' }, { ...PASTOR, id: 'n1', nombre: 'Flan', categoria: 'c9', version: 1 }] };
  const cambios: Cambio[] = [{ platillo: 'd2', tamano: null, campo: 'parte', de: null, a: 'c9' }];

  it('goes in once, though the answer to it was lost', () => {
    expect(aplicar(cambios, MENU, nuevos).guardado).toMatchObject({ categorias: [{ id: 'c9' }], platillos: [{ id: 'd2', categoria: 'c9' }, { id: 'n1' }] });
    expect(aplicar(cambios, entra, nuevos)).toMatchObject({ guardado: { categorias: [], platillos: [] }, chocan: [] });
  });

  it('is taken off with its part if nobody touched it, and stays with its part if somebody did', () => {
    const hecho = hechoDe(cambios, nuevos, entra);
    expect(deshacerDe(hecho, entra)).toMatchObject({ guardado: { platillos: [{ id: 'd2', categoria: null }], quitar: { platillos: ['n1'], categorias: ['c9'] } }, quedan: [] });
    expect(deshacerDe(hecho, con('n1', { version: 2 }, entra))).toMatchObject({ guardado: { quitar: { platillos: [], categorias: [] } }, quedan: ['Flan'] });
  });
});

describe('the part and what is sold', () => {
  it('many dishes to one part or off sale, with their prices, in the same save', () => {
    const escritos = ponerATodos(ponerATodos(moverPrecios({}, filasDe([PASTOR]), 'subir', 'pesos', '2'), MENU.platillos, 'activo', false), MENU.platillos, 'parte', 'c1');
    expect(aplicar(porGuardar(escritos).cambios, MENU).guardado.platillos).toMatchObject([{ id: 'd1', precio: 2000, activo: false, categoria: 'c1' }, { id: 'd2', activo: false, categoria: 'c1' }]);
    expect(Object.keys(ponerATodos(escritos, MENU.platillos, 'activo', true))).toEqual([claveDe('d1', null, 'precio'), claveDe('d2', null, 'parte')]);
  });

  it('is found with or without accents, by a size too', () => {
    expect(['limon', 'GRANDE', ' pastor ', 'mole'].map((q) => filtrados(MENU.platillos, q).map((p) => p.id))).toEqual([['d2'], ['d2'], ['d1'], []]);
  });
});

describe('what this computer keeps', () => {
  const m = new Map<string, string>();
  const store = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
  const HECHO = hechoDe(subidos, NADA_NUEVO, MENU);
  const las = (h: number) => new Date(2026, 11, 27, h);

  it('the last save, for half a day, for that kitchen, until she signs out', () => {
    dejarDeshacer('k1', HECHO, las(9), store);
    expect(loQueSeDeshace('k1', las(12), store)).toEqual({ hecho: HECHO, en: las(9) });
    expect([loQueSeDeshace('k2', las(12), store), loQueSeDeshace('k1', las(22), store)]).toEqual([null, null]);
    dejarDeshacer('k1', HECHO, las(9), store);
    forgetCache(store);
    expect(m.size).toBe(0);
  });

  it('what she had not saved, and nothing that is not that', () => {
    const escritos = moverPrecios({}, filasDe(MENU.platillos), 'subir', 'pesos', '5');
    expect(escritosDe(JSON.parse(JSON.stringify(escritos)))).toEqual(escritos);
    for (const no of [null, [], 'x', { a: null }, { 'd1||precio': { platillo: 'd1', tamano: null, campo: 'precio', de: 1800, a: 20 } }]) expect(escritosDe(no)).toEqual({});
  });
});

describe('what a slow save and another device may leave behind', () => {
  const clave = claveDe('d1', null, 'precio');
  const escrito = (a: string, de = 1800): Escritos => ({ [clave]: { platillo: 'd1', tamano: null, campo: 'precio', de, a } });

  it('⚠️ a decimal comma is centavos in this table, never a hundred times the price; a thousand is still a thousand', () => {
    expect(['75,50', '75,5', '$75,50', '1,250', '1,250.50', '1.250,50', '75'].map(pesosDe)).toEqual([7550, 7550, 7550, 125000, 125050, null, 7500]);
    expect(porGuardar(escrito('75,50')).cambios[0]?.a).toBe(7550);
    expect(porGuardar(moverPrecios({}, filasDe([{ ...PASTOR, precio: 10000 }]), 'subir', 'porciento', '2,5')).cambios[0]?.a).toBe(10300);
  });

  it('what she typed while it was being saved stays, over what was saved', () => {
    const otra = escribir(escrito('20'), { platillo: 'd2', tamano: 's1', campo: 'precio', de: 1550, a: '17' });
    expect(porGuardar(trasGuardar(otra, escrito('20'))).cambios).toEqual([{ platillo: 'd2', tamano: 's1', campo: 'precio', de: 1550, a: 1700 }]);
    expect(trasGuardar(escrito('21'), escrito('20'))).toEqual(escrito('21', 2000));
    expect(trasGuardar(escrito('20'), escrito('20'))).toEqual({});
  });

  it('a bad price of a dish that is gone holds nothing back', () => {
    expect(porGuardar(escrito('x'), MENU).malos.size).toBe(1);
    expect(porGuardar(escrito('x'), { ...MENU, platillos: [AGUA] }).malos.size).toBe(0);
    expect(porGuardar(escrito('x'), con('d1', { precio: null, tamanos: AGUA.tamanos })).malos.size).toBe(0);
  });
});
