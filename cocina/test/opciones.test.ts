// Card 130: the lists of options as the sheet holds them (`@/lib/opciones`).
import { describe, expect, it } from 'vitest';

import { LIMITES, saveDishesArgs, type Grupo, type Platillo, type Platillos } from '@/api/platillos';
import {
  cambioLista, cuantasSePuede, enCuantos, limites, listaDe, listaGuardada, listaNueva, listaTrasOtroTelefono, opcionesTexto, reglaTexto, revisarLista, type Lista,
} from '@/lib/opciones';
import { ES } from '@/strings';

const GUISADO: Grupo = {
  id: 'g1', nombre: 'Guisado', minimo: 1, maximo: 1, orden: 3, version: 4,
  opciones: [{ id: 'o1', nombre: 'Mole', extra: 0, noHay: '2026-12-27' }, { id: 'o2', nombre: 'Bistec', extra: 1500, noHay: null }],
};
const PLATILLO: Platillo = {
  id: 'd1', categoria: null, nombre: 'Comida', descripcion: null, foto: null, precio: 9000, dias: null, desde: null, hasta: null,
  activo: true, orden: 0, version: 7, noHay: null, tamanos: [], grupos: ['g1'],
};
const MENU: Platillos = {
  seOfrecen: true, hoy: '2026-12-27', categorias: [], grupos: [GUISADO],
  platillos: [PLATILLO, { ...PLATILLO, id: 'd2' }, { ...PLATILLO, id: 'd3', grupos: [] }],
};
const IDS = ['n', 'a', 'b'] as const;
const F = ES.opciones.falta;
const llena = (parte: Partial<Lista> = {}): Lista => ({
  ...listaNueva(MENU, 'elegir', IDS), nombre: 'Salsa', opciones: [{ id: 'a', nombre: 'Verde', extra: '' }, { id: 'b', nombre: 'Roja', extra: '' }], ...parte,
});

describe('a list of options', () => {
  it('starts as one she must choose from, or as extras nobody has to take', () => {
    expect(limites(listaNueva(MENU, 'elegir', IDS))).toEqual({ minimo: 1, maximo: 1 });
    expect(listaNueva(MENU, 'extras', IDS)).toMatchObject({ nombre: 'Extras', orden: 4 });
    expect(limites(listaNueva(MENU, 'extras', IDS))).toEqual({ minimo: 0, maximo: null });
  });

  it('is of every dish that uses it, and says how many', () => {
    expect([enCuantos(MENU, 'g1'), enCuantos(MENU, 'otro')]).toEqual([2, 0]);
  });

  it('shows a price only on what costs more', () => {
    expect(opcionesTexto(GUISADO)).toMatch(/^Mole, Bistec \+\$15/);
    expect(opcionesTexto(GUISADO)).not.toContain('$0');
  });

  it('opened and saved without a change goes back as it came', () => {
    const l = listaDe(GUISADO);
    expect(cambioLista(l, listaDe(GUISADO))).toBe(false);
    expect(listaGuardada(l).grupos?.[0]).toEqual({ ...GUISADO, opciones: GUISADO.opciones.map((o) => ({ ...o, noHay: null })) });
    for (const [minimo, maximo] of [[0, null], [0, 1], [0, 3], [1, null], [2, null], [1, 3], [2, 3], [2, 2], [5, 7]] as const) {
      expect(limites(listaDe({ ...GUISADO, minimo, maximo }))).toEqual({ minimo, maximo });
    }
  });

  it('never asks for more than it lets her take', () => {
    for (const obligatoria of [true, false]) for (const menos of [true, false]) for (const minimo of [0, 1, 3, 9]) {
      for (const cuantas of cuantasSePuede(llena())) {
        const { minimo: min, maximo: max } = limites(llena({ obligatoria, menos, minimo, cuantas }));
        expect(max === null || min <= max).toBe(true);
        expect(min > 0).toBe(obligatoria);
      }
    }
    expect(cuantasSePuede(listaDe({ ...GUISADO, maximo: 7 }))).toEqual([1, 2, 3, 4, 7, null]);
  });

  it('cannot be saved with no name, no option, an option with no name, or fewer than it asks for', () => {
    expect(revisarLista(llena())).toBeNull();
    expect(revisarLista(llena({ nombre: ' ' }))).toBe(F.nombre);
    expect(revisarLista(llena({ opciones: [{ id: 'a', nombre: ' ', extra: '' }] }))).toBe(F.opciones);
    expect(revisarLista(llena({ opciones: [{ id: 'a', nombre: '', extra: '5' }] }))).toBe(F.opcion);
    expect(revisarLista(llena({ opciones: [{ id: 'a', nombre: 'Verde', extra: 'cinco' }] }))).toBe(F.extra('Verde'));
    expect(revisarLista(llena({ cuantas: 3 }))).toBe(F.pocas(3));
    expect(revisarLista(llena({ cuantas: 3, menos: true }))).toBeNull();
    expect(revisarLista(llena({ nombre: 'x'.repeat(LIMITES.grupo + 1) }))).toBe(ES.platillos.falta.largo(LIMITES.grupo));
  });

  it('leaves an empty row out, and sends what costs nothing as 0.00', () => {
    const l = llena({ opciones: [...llena().opciones, { id: 'c', nombre: 'Macha', extra: '5.5' }, { id: 'd', nombre: '', extra: '' }] });
    const [grupo] = saveDishesArgs('k', listaGuardada(l)).p_changes.groups;
    expect(grupo).toEqual({
      id: 'n', name: 'Salsa', min_choices: 1, max_choices: 1, position: 4,
      options: [{ id: 'a', name: 'Verde', extra_price: '0.00' }, { id: 'b', name: 'Roja', extra_price: '0.00' }, { id: 'c', name: 'Macha', extra_price: '5.50' }],
    });
  });

  it('says what it asks for', () => {
    const R = ES.opciones.regla;
    const regla = (minimo: number, maximo: number | null) => reglaTexto({ minimo, maximo });
    expect([regla(1, 1), regla(2, 2), regla(1, 3), regla(1, null), regla(0, 1), regla(0, 3), regla(0, null)]).toEqual([
      R.elige(1), R.elige(2), R.entre(1, 3), R.alMenos(1), R.siQuiereUna, R.siQuiereHasta(3), R.lasQueQuiera,
    ]);
  });

  it('changed on another phone: her words stay, she is told, and the next save is over the newer one', () => {
    const mia = { ...listaDe(GUISADO), nombre: 'Guisados' };
    const ahora = { ...MENU, grupos: [{ ...GUISADO, version: 5, opciones: [GUISADO.opciones[0]!] }] };
    const { lista, aviso } = listaTrasOtroTelefono(mia, ahora);
    expect(aviso).toContain('Mole');
    expect(lista).toMatchObject({ nombre: 'Guisados', version: 5 });
    expect(listaTrasOtroTelefono(mia, { ...MENU, grupos: [] }).lista.version).toBeUndefined();
  });
});
