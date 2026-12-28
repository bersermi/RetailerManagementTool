// Card 129: her dishes as the screen holds them (`@/lib/platillos`).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { LIMITES, type Platillo, type Platillos } from '@/api/platillos';
import { borradorDe, cambio, conLista, conOtroTamano, guardadoDe, nuevo, partesDe, precioTexto, revisar, sinLista, sinTamano, tieneMas, trasOtroTelefono, usaPlatillos } from '@/lib/platillos';
import { menuDe } from '@/navigation/menu';
import { ES } from '@/strings';
import { CAJA_ANCHO, columnaDe, columnasDe } from '@/theme/ventanaAncha';

const TAMAL: Platillo = {
  id: 'd1', categoria: null, nombre: 'Tamal', descripcion: null, foto: null, precio: 2000, dias: null, desde: null, hasta: null,
  activo: true, orden: 0, version: 7, noHay: null, tamanos: [], grupos: [],
};
const CAFE: Platillo = {
  ...TAMAL, id: 'd2', categoria: 'c1', nombre: 'Café', precio: null, dias: [1, 2], desde: 480, hasta: 720, orden: 4, version: 9, noHay: '2026-12-27',
  tamanos: [{ id: 's1', nombre: 'Chico', precio: 1550, noHay: null }, { id: 's2', nombre: 'Grande', precio: 2500, noHay: '2026-12-27' }], grupos: ['g1'],
};
const MENU: Platillos = {
  seOfrecen: true, hoy: '2026-12-27',
  categorias: [{ id: 'c1', nombre: 'Bebidas', orden: 0, version: 3 }, { id: 'c2', nombre: 'Postres', orden: 1, version: 3 }],
  grupos: [{ id: 'g1', nombre: 'Leche', minimo: 0, maximo: 1, orden: 0, version: 4, opciones: [] }],
  platillos: [TAMAL, CAFE],
};
const VACIO: Platillos = { ...MENU, categorias: [], grupos: [], platillos: [] };
const escrito = (menu: Platillos, nombre: string, precio: string) => ({ ...nuevo(menu, 'n1'), nombre, precio });
const enviado = (b: ReturnType<typeof nuevo>, menu = MENU) => guardadoDe(b, menu).platillos?.[0];

describe('the list', () => {
  it('draws no heading for one part, and leaves an empty part out', () => {
    expect(partesDe({ ...MENU, platillos: [TAMAL] }).map((p) => p.nombre)).toEqual([null]);
    expect(partesDe({ ...MENU, platillos: [CAFE] }).map((p) => p.nombre)).toEqual([null]);
    expect(partesDe(MENU).map((p) => [p.nombre, p.platillos.map((d) => d.id)])).toEqual([['Bebidas', ['d2']], [ES.platillos.sinParte, ['d1']]]);
    expect(partesDe(VACIO)).toEqual([]);
  });

  it('says one price, or each size’s', () => {
    expect(precioTexto(TAMAL)).toMatch(/^\$20/);
    expect(precioTexto(CAFE)).toMatch(/^Chico \$15\.50 · Grande \$25/);
  });

  it('is on *Hoy* and in the computer’s menu only once she has a dish, and never while Wera’s switch is off', () => {
    expect([undefined, VACIO, MENU, { ...MENU, seOfrecen: false }].map(usaPlatillos)).toEqual([false, false, true, false]);
    expect(menuDe({ duena: true, promociones: true, numeros: true }, undefined).map((f) => f.ruta)).not.toContain('/platillos');
    expect(menuDe({ duena: false, promociones: false, numeros: false }, undefined, true).at(-1)?.ruta).toBe('/platillos');
  });
});

describe('one dish', () => {
  it('is a name and a price, and *Más* stays shut', () => {
    const b = escrito(VACIO, '  Tamal   de mole ', '20');
    expect(tieneMas(b)).toBe(false);
    expect(revisar(b)).toBeNull();
    expect(guardadoDe(b, VACIO)).toEqual({
      platillos: [{
        id: 'n1', categoria: null, nombre: 'Tamal de mole', descripcion: null, foto: null, precio: 2000, dias: null, desde: null, hasta: null,
        activo: true, orden: 0, noHay: null, tamanos: [], grupos: [],
      }],
    });
  });

  it('goes last in her menu', () => {
    expect(nuevo(MENU, 'n1').resto.orden).toBe(5);
  });

  it('says the first thing missing', () => {
    const F = ES.platillos.falta;
    expect(revisar(escrito(MENU, ' ', '20'))).toBe(F.nombre);
    expect(revisar(escrito(MENU, 'x'.repeat(LIMITES.nombre + 1), '20'))).toBe(F.largo(LIMITES.nombre));
    expect(revisar(escrito(MENU, 'Tamal', ''))).toBe(F.precio);
    for (const mal of ['0', 'veinte', '-3', '100000']) expect(revisar(escrito(MENU, 'Tamal', mal)), mal).toBe(F.precioRaro);
    const dos = conOtroTamano(escrito(MENU, 'Café', '15'), ['a', 'b']);
    // *Chico* and *Grande* come written: with the prices alone she can save (an iPhone's walk of card 129).
    expect(revisar(dos)).toBe(F.precioDe('Grande'));
    expect(revisar({ ...dos, tamanos: dos.tamanos.map((t) => ({ ...t, precio: '20' })) })).toBeNull();
    expect(revisar({ ...dos, tamanos: [{ id: 'a', nombre: ' ', precio: '15' }, { id: 'b', nombre: 'Grande', precio: '20' }] })).toBe(F.tamano);
    expect(revisar({ ...dos, tamanos: [{ id: 'a', nombre: 'Chico', precio: '15' }, { id: 'b', nombre: 'Grande', precio: '' }] })).toBe(F.precioDe('Grande'));
  });

  it('opened and saved without a change goes back as it came: its days, hours, options and place', () => {
    const b = borradorDe(CAFE);
    expect(tieneMas(b)).toBe(true);
    expect(cambio(b, borradorDe(CAFE))).toBe(false);
    expect(enviado(b)).toEqual({ ...CAFE, noHay: null, tamanos: CAFE.tamanos.map((t) => ({ ...t, noHay: null })) });
  });

  it('keeps its photo, and stays off sale when she took it off', () => {
    const b = borradorDe({ ...TAMAL, foto: 'k/f', activo: false });
    expect(tieneMas(b)).toBe(true);
    expect(enviado(b)).toMatchObject({ foto: 'k/f', activo: false });
    expect(cambio(b, { ...b, foto: { kind: 'ninguna' } })).toBe(true);
  });

  it('keeps the price she wrote as the first size’s, and the last size’s as the dish’s', () => {
    const dos = conOtroTamano(escrito(MENU, 'Café', '15'), ['a', 'b']);
    expect(dos.tamanos.map((t) => t.precio)).toEqual(['15', '']);
    expect(conOtroTamano(dos, ['c', 'd']).tamanos.map((t) => [t.id, t.nombre])).toEqual([['a', 'Chico'], ['b', 'Grande'], ['c', '']]);
    expect(sinTamano(dos, 'b')).toMatchObject({ precio: '15', tamanos: [] });
  });

  it('a part named like one she has is that one; a new one goes with the dish, last', () => {
    const b = escrito(MENU, 'Flan', '30');
    expect(guardadoDe({ ...b, parteNueva: { id: 'p9', nombre: ' postres ' } }, MENU)).toMatchObject({ platillos: [{ categoria: 'c2' }] });
    expect(guardadoDe({ ...b, parteNueva: { id: 'p9', nombre: ' postres ' } }, MENU).categorias).toBeUndefined();
    expect(guardadoDe({ ...b, parteNueva: { id: 'p9', nombre: 'Sopas' } }, MENU)).toMatchObject({
      categorias: [{ id: 'p9', nombre: 'Sopas', orden: 2 }], platillos: [{ categoria: 'p9' }],
    });
    expect(enviado({ ...b, parte: 'c1', parteNueva: { id: 'p9', nombre: ' ' } })?.categoria).toBe('c1');
  });
});

describe('the lists of options it asks for', () => {
  it('are ticked and unticked, the last ticked last', () => {
    const b = conLista(conLista(borradorDe(CAFE), 'g2', true), 'g1', true);
    expect(b.grupos).toEqual(['g2', 'g1']);
    expect(conLista(b, 'g2', false).grupos).toEqual(['g1']);
    expect(tieneMas(conLista(nuevo(MENU, 'n1'), 'g1', true))).toBe(true);
    const doce = Array.from({ length: LIMITES.gruposPorPlatillo + 1 }, (_, i) => `x${i}`);
    expect(revisar({ ...borradorDe(CAFE), grupos: doce })).toBe(ES.platillos.falta.muchasListas(LIMITES.gruposPorPlatillo));
  });

  it('one taken off from inside the dish moves its version by that step, and never past another phone', () => {
    const tras = (version: number) => ({ ...MENU, grupos: [], platillos: [{ ...CAFE, version, grupos: [] }] });
    expect(sinLista(borradorDe(CAFE), 'g1', tras(10))).toMatchObject({ grupos: [], version: 10 });
    expect(sinLista(borradorDe(CAFE), 'g1', tras(11))).toMatchObject({ grupos: [], version: 9 });
  });
});

describe('another phone changed it', () => {
  it('keeps her words, says how it stands, and the next save is over the newer one', () => {
    const b = { ...borradorDe(TAMAL), precio: '25' };
    const ahora = { ...MENU, platillos: [{ ...TAMAL, precio: 2200, version: 8, grupos: ['g1'] }] };
    const { borrador, aviso } = trasOtroTelefono(b, borradorDe(TAMAL), ahora);
    expect(aviso).toContain('$22');
    expect(enviado(borrador, ahora)).toMatchObject({ precio: 2500, version: 8, grupos: ['g1'] });
    // The lists of options are the newer one's only while she touched none.
    const conOtra = trasOtroTelefono(conLista(b, 'g2', true), borradorDe(TAMAL), { ...ahora, grupos: [...MENU.grupos, { ...MENU.grupos[0]!, id: 'g2' }] });
    expect(conOtra.borrador.grupos).toEqual(['g2']);
  });

  it('taken off there: it can be put back as a new one, without what is gone', () => {
    const { borrador, aviso } = trasOtroTelefono(borradorDe(CAFE), borradorDe(CAFE), VACIO);
    expect(aviso).toBe(ES.platillos.loQuitaron);
    const vuelve = enviado(borrador, VACIO);
    expect(vuelve).toMatchObject({ categoria: null, grupos: [], nombre: 'Café' });
    expect(vuelve).not.toHaveProperty('version');
  });
});

describe('the screens, read as text', () => {
  const lee = (archivo: string) => readFileSync(join(__dirname, '../src', archivo), 'utf8');

  it('a photo goes through the one door that takes the place and the date off it', () => {
    const editor = lee('ui/EditorDePlatillo.tsx');
    expect(editor).toMatch(/from '@\/lib\/foto'/);
    expect(editor).not.toMatch(/expo-image-picker/);
  });

  it('leaving with something written asks first, on a phone and in a wide window', () => {
    expect(lee('app/(cocina)/platillo.tsx')).toMatch(/sucio \? setSaliendo\(true\) : volverAlMenu\(\)/);
    expect(lee('app/(cocina)/platillo.tsx')).toMatch(/gestureEnabled: !sucio/);
    expect(lee('app/(cocina)/platillos.tsx')).toMatch(/if \(sucio\) setPendiente\(destino\)/);
  });

  it('the list has the room of a counter, and its columns are counted', () => {
    expect(columnaDe('/platillos')).toBe(columnaDe('/'));
    expect([columnaDe('/platillos'), columnaDe('/platillo')]).toEqual([1240, 680]);
    expect(columnaDe('/platillo')).toBe(columnaDe('/menu'));
    expect([columnasDe(200, 250, 10, 4), columnasDe(510, 250, 10, 4), columnasDe(5000, 250, 10, 4)]).toEqual([1, 2, 4]);
    expect(CAJA_ANCHO).toBeGreaterThan(300);
  });
});
