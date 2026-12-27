import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import type { Platillos } from '@/api/platillos';
import { platillosPropuestos } from '@/lib/propuestaDeMenu';
import { borradorDe, cambiarExtras, cambiarGrupo, cambiarRenglon, conLoQueDijo, conLoQueTiene, claveDeTraer, cuantasSeEligen, dejarAMedias, deshacerDe, extrasDe, guardadoDe, loQueDejo, noCabe, platillosDe, porResponder, siCuesta, tamanoDe, yaEstan, yaGuardado, type Borrador, type Importado, type MenuActual } from '@/lib/traerMenu';

// Card 128: from the menu she wrote to one save of platillos, with nothing in doubt in it.

const VACIO: MenuActual = { categorias: [], grupos: [], platillos: [] };
const de = (texto: string) => borradorDe(platillosPropuestos(texto));
const ids = () => {
  let n = 0;
  return () => `id${(n += 1)}`;
};
const clave = (borrador: Borrador, nombre: string) => {
  const uno = borrador.renglones.find((r) => r.nombre === nombre);
  if (uno === undefined) throw new Error(`no line ${nombre}`);
  return uno.clave;
};
const di = (borrador: Borrador, nombre: string, parte: Parameters<typeof cambiarRenglon>[2]) => cambiarRenglon(borrador, clave(borrador, nombre), parte);
const falta = (borrador: Borrador, actual = VACIO) => porResponder(borrador, actual).size;
/** Her menu as the database answers it after a save. */
const queda = (hecho: Importado, antes: MenuActual = VACIO): Platillos => {
  const version = <T extends { id: string; version?: number }>(uno: T) => ({ ...uno, version: (uno.version ?? 0) + 1 });
  return {
    seOfrecen: true,
    hoy: '2026-12-26',
    categorias: [...antes.categorias, ...hecho.cambios.categorias.map(version)],
    grupos: [...antes.grupos, ...hecho.cambios.grupos.map(version)],
    platillos: [...antes.platillos.filter((p) => !hecho.cambios.platillos.some((c) => c.id === p.id)), ...hecho.cambios.platillos.map(version)],
  };
};
const hecho = (borrador: Borrador, actual = VACIO): Importado => {
  const uno = guardadoDe(borrador, actual, ids());
  if (uno === null) throw new Error('nothing to save');
  return uno;
};
const guardar = (borrador: Borrador, actual = VACIO) => guardadoDe(borrador, actual, ids());

describe('⚠️ nothing in doubt is saved, and the rest is', () => {
  it('leaves out what waits', () => {
    const borrador = de('Mole $80\nPastor 18\nFlan\nEnvío $20\nTacos 3 por $50');
    expect(falta(borrador)).toBe(4);
    expect(guardar(borrador)?.cambios.platillos.map((d) => [d.nombre, d.precio])).toEqual([['Mole', 8000]]);
    expect(guardar(de('Flan'))).toBeNull();
  });

  it('takes her yes to a number with no `$`, and a price she types', () => {
    let borrador = de('Pastor 18\nFlan');
    borrador = siCuesta(borrador, clave(borrador, 'Pastor 18'));
    borrador = di(borrador, 'Flan', { precio: '35.50', estado: 'listo' });
    expect(falta(borrador)).toBe(0);
    expect(guardar(borrador)?.cambios.platillos.map((d) => [d.nombre, d.precio])).toEqual([['Pastor', 1800], ['Flan', 3550]]);
  });

  it('a yes with no price, a price of zero or a name too long still waits', () => {
    for (const parte of [{ precio: '' }, { precio: '0' }, { precio: '-5' }, { precio: '100000' }, { precio: 'mucho' }, { precio: '20', nombre: 'a'.repeat(81) }, { precio: '20', nombre: ' ' }]) {
      const borrador = di(de('Flan'), 'Flan', { ...parte, estado: 'listo' });
      expect(falta(borrador)).toBe(1);
      expect(guardar(borrador)).toBeNull();
    }
  });
});

describe('sizes on their own lines', () => {
  it('join the dish above, which then needs no price', () => {
    let borrador = de('# Bebidas\nAgua del día\nVaso $18\nJarra $60\nCafé $20');
    expect(tamanoDe(borrador, clave(borrador, 'Jarra'))).toBe('Agua del día');
    borrador = di(di(borrador, 'Vaso', { estado: 'tamano' }), 'Jarra', { estado: 'tamano' });
    expect(falta(borrador)).toBe(0);
    expect(guardar(borrador)?.cambios.platillos.map((d) => [d.nombre, d.precio, d.tamanos.map((s) => [s.nombre, s.precio])])).toEqual([
      ['Agua del día', null, [['Vaso', 1800], ['Jarra', 6000]]],
      ['Café', 2000, []],
    ]);
  });

  it('or the title, when no dish is above', () => {
    let borrador = de('GRINGAS\nChica $45\nGrande $70\nPastor $18');
    expect(tamanoDe(borrador, clave(borrador, 'Chica'))).toBe('GRINGAS');
    borrador = di(di(borrador, 'Chica', { estado: 'tamano' }), 'Grande', { estado: 'tamano' });
    expect(platillosDe(borrador).map((p) => [p.nombre, p.tamanos.map((t) => t.nombre)])).toEqual([['GRINGAS', ['Chica', 'Grande']], ['Pastor', []]]);
  });

  it('⚠️ never a dish that has its own price, and an answer can be taken back', () => {
    const borrador = de('Mole $80\nVaso $18');
    expect(tamanoDe(borrador, clave(borrador, 'Vaso'))).toBeNull();
    const agua = de('Agua del día\nVaso $18');
    expect(di(di(agua, 'Vaso', { estado: 'tamano' }), 'Vaso', { estado: 'pendiente' })).toEqual(agua);
  });

  it('⚠️ a price typed on the dish above takes no size to another dish', () => {
    let borrador = di(de('# Bebidas\nAgua del día\nVaso $18\nJarra $60'), 'Vaso', { estado: 'tamano' });
    borrador = di(borrador, 'Agua del día', { precio: '30', estado: 'listo' });
    expect(tamanoDe(borrador, clave(borrador, 'Jarra'))).toBe('Agua del día');
    expect(platillosDe(di(borrador, 'Jarra', { estado: 'tamano' })).map((p) => [p.nombre, p.tamanos.length, p.falta])).toEqual([['Agua del día', 2, null]]);
    // And a line under a dish with its own price is never the title's.
    const refresco = de('# Bebidas\nRefresco $25\nVaso $18');
    expect(tamanoDe(refresco, clave(refresco, 'Vaso'))).toBeNull();
  });

  it('the same size twice waits', () => {
    let borrador = de('Agua del día\nVaso $18\nVaso $20');
    borrador = { ...borrador, renglones: borrador.renglones.map((r) => (r.nombre === 'Vaso' ? { ...r, estado: 'tamano' as const } : r)) };
    expect(platillosDe(borrador)[0].falta).toBe('tamanosRepetidos');
    expect(guardar(borrador)).toBeNull();
  });
});

describe('choices and extras', () => {
  const corrida = '# Comida corrida $85\nElige tu guisado:\nMole\nBistec\nCon queso + $10';

  it('⚠️ wait until she says which platillos use them', () => {
    const borrador = de(corrida);
    expect(falta(borrador)).toBe(2);
    expect(guardar(borrador)?.cambios).toMatchObject({ grupos: [], platillos: [{ nombre: 'Comida corrida', grupos: [] }] });
  });

  it('then go in the same save, by the ids it makes', () => {
    let borrador = de(corrida);
    const plato = clave(borrador, 'Comida corrida');
    borrador = cambiarGrupo(borrador, 'g0', { para: [plato] });
    const [{ seccion }] = extrasDe(borrador);
    borrador = cambiarExtras(borrador, seccion, [plato]);
    expect(falta(borrador)).toBe(0);
    const cambios = guardar(borrador)?.cambios;
    expect(cambios?.grupos.map((g) => [g.nombre, g.minimo, g.maximo, g.opciones.map((o) => [o.nombre, o.extra])])).toEqual([
      ['Elige tu guisado', 1, 1, [['Mole', 0], ['Bistec', 0]]],
      ['Extras', 0, null, [['Con queso', 1000]]],
    ]);
    expect(cambios?.platillos[0].grupos).toEqual(cambios?.grupos.map((g) => g.id));
  });

  it('a description’s choices are one only when she says so', () => {
    const borrador = de('Chilaquiles - verdes o rojos $75');
    expect(guardar(borrador)?.cambios.grupos).toEqual([]);
    expect(guardar(di(borrador, 'Chilaquiles', { seElige: true }))?.cambios.grupos).toMatchObject([{ nombre: 'Chilaquiles', minimo: 1, maximo: 1 }]);
  });

  it('how many are chosen, when her title says it', () => {
    expect(cuantasSeEligen('Elige 2 guisados')).toEqual({ minimo: 2, maximo: 2 });
    expect(cuantasSeEligen('Hasta tres salsas')).toEqual({ minimo: 1, maximo: 3 });
    for (const titulo of ['Elige tu guisado', '1er tiempo', '2do tiempo', 'Guisados']) expect(cuantasSeEligen(titulo)).toEqual({ minimo: 1, maximo: 1 });
  });
});

describe('on a menu she already has', () => {
  const [pastor] = queda(hecho(de('Pastor $18'))).platillos;
  const actual: MenuActual = { categorias: [{ id: 'c1', nombre: 'Tacos', orden: 4, version: 1 }], grupos: [], platillos: [{ ...pastor, id: 'd1', nombre: 'PÁSTOR ', orden: 7 }] };

  it('⚠️ adds only what is missing, in the category she has, after the rest', () => {
    const cambios = guardar(de('# TACOS\nPastor $18\nSuadero $20\n# Bebidas\nAgua $15'), actual)?.cambios;
    expect(cambios?.categorias).toMatchObject([{ nombre: 'Bebidas', orden: 5 }]);
    expect(cambios?.platillos.map((d) => [d.nombre, d.orden])).toEqual([['Suadero', 8], ['Agua', 9]]);
    expect(cambios?.platillos[0].categoria).toBe('c1');
  });

  it('two of the same name read, one saved: one is missing', () => {
    const borrador = de('# Tacos\nPastor $18\n# Volcanes\nPastor $30');
    expect(yaEstan(borrador, platillosDe(borrador), actual).size).toBe(1);
  });

  it('⚠️ the same menu twice proposes nothing the second time, its choices included', () => {
    for (const menu of ['fonda', 'taqueria', 'cocina-economica']) {
      let borrador = de(readFileSync(new URL(`./menus/${menu}.txt`, import.meta.url), 'utf8'));
      const [{ clave: uno }] = platillosDe(borrador);
      for (const g of borrador.grupos) borrador = cambiarGrupo(borrador, g.clave, { modo: 'elige', para: [uno] });
      const primero = hecho(borrador);
      expect(primero.cambios.platillos.length).toBeGreaterThan(4);
      expect(primero.cambios.grupos.length).toBe(borrador.grupos.length);
      expect(guardar(borrador, queda(primero))).toBeNull();
    }
  });
});

it('⚠️ what she answered the last time is not asked again; a price that moved is', () => {
  const texto = 'Pambazo 45\nAgua del día\nVaso $18\nJarra $60\nCon queso $5';
  const leido = de(texto);
  let borrador = siCuesta(leido, 'p0');
  for (const [nombre, estado] of [['Vaso', 'tamano'], ['Jarra', 'tamano'], ['Con queso', 'extra']] as const) borrador = di(borrador, nombre, { estado });
  const menu = queda(hecho(cambiarExtras(borrador, 0, ['p0'])));
  const otraVez = conLoQueTiene(leido, menu);
  expect([falta(leido, menu) > 0, falta(otraVez, menu), guardar(otraVez, menu)]).toEqual([true, 0, null]);
  expect(falta(conLoQueTiene(de(texto.replace('$18', '$20')), menu), menu)).toBe(1);
});

describe('⚠️ saved now, answered later', () => {
  it('what was saved is closed, and its new name or price makes no second dish', () => {
    const borrador = de('Mole $80\nFlan');
    const primero = hecho(borrador);
    const despues = queda(primero);
    const cerrado = yaGuardado(borrador, primero, despues);
    expect(cerrado.renglones.map((r) => r.guardado)).toEqual(['id1', null]);
    expect(falta(cerrado, despues)).toBe(1);
    const renombrado = { ...despues, platillos: despues.platillos.map((p) => ({ ...p, nombre: 'Mole poblano' })) };
    expect(guardar(di(cerrado, 'Flan', { precio: '30', estado: 'listo' }), renombrado)?.cambios.platillos.map((p) => p.nombre)).toEqual(['Flan']);
    // Taken off her menu since: it is not brought back.
    expect(guardar(cerrado, VACIO)).toBeNull();
  });

  it('a choice answered after its dish was saved goes to that dish, and *Deshacer* gives the dish back as it was', () => {
    const borrador = de('Comida corrida $85\nElige tu guisado:\nMole\nBistec');
    const primero = hecho(borrador);
    const despues = queda(primero);
    const cerrado = cambiarGrupo(yaGuardado(borrador, primero, despues), 'g0', { para: ['p0'] });
    const segundo = guardadoDe(cerrado, despues, () => 'otro');
    if (segundo === null) throw new Error('the choice was lost');
    expect(segundo.cambios.platillos).toEqual([{ ...despues.platillos[0], grupos: ['otro'] }]);
    const alGuardar = queda(segundo, despues);
    expect(deshacerDe(segundo, alGuardar, alGuardar)).toEqual({
      deshacer: { platillos: [{ ...despues.platillos[0], version: 2 }], quitar: { categorias: [], grupos: ['otro'], platillos: [] } },
      quedan: [],
    });
    const cambiado = { ...alGuardar, platillos: alGuardar.platillos.map((p) => ({ ...p, version: 3 })) };
    expect(deshacerDe(segundo, alGuardar, cambiado)).toEqual({ deshacer: { platillos: [], quitar: { categorias: [], grupos: [], platillos: [] } }, quedan: ['Comida corrida'] });
  });

  it('a dish with a size in doubt waits whole, under it or under the title', () => {
    for (const [texto, dish] of [['Agua del día\nVaso $18\nJarra $60', 'Agua del día'], ['GRINGAS\nVaso $45\nJarra $70', 'GRINGAS']]) {
      let borrador = di(de(texto), 'Vaso', { estado: 'tamano' });
      expect(platillosDe(borrador)).toMatchObject([{ nombre: dish, falta: 'espera' }]);
      expect(falta(borrador)).toBe(1);
      expect(guardar(borrador)).toBeNull();
      borrador = di(borrador, 'Jarra', { estado: 'tamano' });
      const uno = hecho(borrador);
      expect(uno.cambios.platillos[0].tamanos).toHaveLength(2);
      const cerrado = yaGuardado(borrador, uno, queda(uno));
      expect(cerrado.renglones.every((r) => r.guardado !== null)).toBe(true);
      expect(falta(cerrado, queda(uno))).toBe(0);
    }
  });

  it('an extra answered after the others were saved is asked again, alone', () => {
    let borrador = cambiarExtras(de('Pastor $18\nCon queso + $5\nCon piña $3'), 0, ['p0']);
    const primero = hecho(borrador);
    expect(primero.cambios.grupos[0].opciones.map((o) => o.nombre)).toEqual(['Con queso']);
    borrador = di(yaGuardado(borrador, primero, queda(primero)), 'Con piña', { estado: 'extra' });
    expect(extrasDe(borrador).map((e) => e.extras.map((x) => x.nombre))).toEqual([['Con piña']]);
    expect(falta(borrador, queda(primero))).toBe(1);
  });
});

describe('what sells nothing', () => {
  it('a greeting and her hours start left out, and she can say one is a dish', () => {
    const borrador = de('Buenos días vecinos!!\nHorario 8 am a 5 pm\nMole $80\nEnvío $20');
    expect(borrador.renglones.map((r) => r.estado)).toEqual(['fuera', 'fuera', 'listo', 'pendiente']);
    expect(falta(cambiarRenglon(borrador, 'p0', { estado: 'pendiente' }))).toBe(2);
  });

  it('a list a dish brings goes in its description, once she says so', () => {
    const borrador = de('Desayuno $90\nDesayuno: café, fruta y huevos');
    const grupo = borrador.grupos[0];
    expect([grupo.modo, falta(borrador)]).toEqual([null, 1]);
    const dicho = cambiarGrupo(borrador, grupo.clave, { modo: 'trae', para: ['p0'] });
    expect(falta(dicho)).toBe(0);
    expect(guardar(dicho)?.cambios).toMatchObject({ grupos: [], platillos: [{ descripcion: 'café, fruta, huevos' }] });
  });
});
it('⚠️ every id in a save is its own, and every price is one she wrote', () => {
  for (const menu of ['fonda', 'taqueria', 'cocina-economica']) {
    const texto = readFileSync(new URL(`./menus/${menu}.txt`, import.meta.url), 'utf8');
    const cambios = guardar(de(texto))?.cambios;
    if (cambios === undefined) throw new Error(menu);
    const todos = [...cambios.categorias, ...cambios.grupos, ...cambios.grupos.flatMap((g) => g.opciones), ...cambios.platillos, ...cambios.platillos.flatMap((d) => d.tamanos)].map((x) => x.id);
    expect(new Set(todos).size).toBe(todos.length);
    for (const precio of cambios.platillos.flatMap((d) => (d.precio === null ? d.tamanos.map((s) => s.precio) : [d.precio]))) expect(texto).toContain(String(precio / 100));
  }
});

it('a menu past what the database holds is known before it is sent', () => {
  const uno = hecho(de('Pastor $18\nSuadero $20'));
  const importado = queda(uno);
  const llena = (n: number): MenuActual => ({ ...VACIO, platillos: Array.from({ length: n }, (_, i) => ({ ...importado.platillos[0], id: `d${i}`, nombre: `D${i}` })) });
  expect([noCabe(uno, llena(398)), noCabe(uno, llena(399))]).toEqual([false, true]);
});

describe('left half-way', () => {
  const guardadas = new Map<string, string>();
  const store = { getItem: (k: string) => guardadas.get(k) ?? null, setItem: (k: string, v: string) => void guardadas.set(k, v), removeItem: (k: string) => void guardadas.delete(k) };
  const leido = de('Pastor 18\nVaso $20\nSalsas: verde o roja\nCon queso + $5');
  const amedias = { texto: 'Pastor 18', leido, dicho: cambiarExtras(siCuesta(leido, 'p0'), 0, ['p0']) };

  it('comes back as she left it, in that kitchen alone, until it is forgotten', () => {
    dejarAMedias(store, 'k1', amedias);
    expect(loQueDejo(store, 'k1')).toEqual(amedias);
    expect(loQueDejo(store, 'k2')).toBeNull();
    dejarAMedias(store, 'k1', null);
    expect(loQueDejo(store, 'k1')).toBeNull();
  });

  it('one that cannot be read is none', () => {
    for (const roto of ['{', '{}', '{"forma":0}', '{"forma":1,"texto":"x"}', '{"forma":1,"texto":"x","leido":{},"dicho":{}}']) {
      guardadas.set(claveDeTraer('k1'), roto);
      expect(loQueDejo(store, 'k1')).toBeNull();
    }
  });
});

it('⚠️ a text she changes keeps her answers, wherever the line went', () => {
  const leido = de('Pastor 18\nMole $80\nSalsas: verde o roja');
  const dicho = cambiarGrupo(siCuesta(leido, 'p0'), 'g0', { para: ['p1'] });
  const nuevo = conLoQueDijo(de('Flan\nPastor 18\nMole $80\nSalsas: verde o roja'), leido, dicho);
  expect(nuevo.renglones.map((r) => [r.clave, r.nombre, r.estado])).toEqual([['p0', 'Flan', 'pendiente'], ['p1', 'Pastor', 'listo'], ['p2', 'Mole', 'listo']]);
  expect(nuevo.grupos[0].para).toEqual(['p2']);
  const conExtras = de('# Tacos\nPastor $18\nCon queso + $5');
  const movidos = conLoQueDijo(de('# Aguas\nJamaica $15\n# Tacos\nPastor $18\nCon queso + $5'), conExtras, cambiarExtras(conExtras, 0, ['p0']));
  expect(movidos.extrasPara).toEqual({ 1: ['p1'] });
  // A line she changed in the text is read again: her old answer was about other words.
  expect(conLoQueDijo(de('Pastor 20'), leido, dicho).renglones[0]).toMatchObject({ nombre: 'Pastor 20', estado: 'pendiente' });
});

describe('⚠️ *Deshacer* never takes back what somebody changed since', () => {
  const borrador = de('# Tacos\nPastor $18\nSuadero $20\n# Bebidas\nAgua $15');
  const importado = hecho(borrador);
  const alGuardar = queda(importado);
  const [tacos, bebidas] = alGuardar.categorias;
  const [pastor, suadero, agua] = alGuardar.platillos;

  it('untouched, all of it goes', () => {
    expect(deshacerDe(importado, alGuardar, alGuardar)).toEqual({
      deshacer: { platillos: [], quitar: { categorias: [tacos.id, bebidas.id], grupos: [], platillos: [pastor.id, suadero.id, agua.id] } },
      quedan: [],
    });
  });

  it('a changed dish stays, with its category', () => {
    const ahora = { ...alGuardar, platillos: [{ ...pastor, version: 2 }, suadero, agua] };
    expect(deshacerDe(importado, alGuardar, ahora)).toEqual({
      deshacer: { platillos: [], quitar: { categorias: [bebidas.id], grupos: [], platillos: [suadero.id, agua.id] } },
      quedan: ['Pastor'],
    });
  });

  it('a dish added since keeps the category it was put in; one already gone is not named', () => {
    const ahora = { ...alGuardar, platillos: [suadero, agua, { ...agua, id: 'nuevo', nombre: 'Horchata' }] };
    expect(deshacerDe(importado, alGuardar, ahora)).toEqual({
      deshacer: { platillos: [], quitar: { categorias: [tacos.id], grupos: [], platillos: [suadero.id, agua.id] } },
      quedan: [],
    });
  });
});
