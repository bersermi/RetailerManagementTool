// Card 208: which dish of her menu an offer is (`@/lib/ofertaDelMenu`, `@/api/ofertaDelMenu`).
import { describe, expect, it } from 'vitest';

import { emptyLine, publishBody, type LineDraft, type Listing } from '@/api/listing';
import { platillosDeOfertasFrom } from '@/api/ofertaDelMenu';
import type { Platillo, Platillos } from '@/api/platillos';
import { planDeRepetir } from '@/lib/hoy';
import { conPlatilloRepetido, conSuPlatillo, delMenuDe, paraElegir } from '@/lib/ofertaDelMenu';

const platillo = (id: string, nombre: string, cambio: Partial<Platillo> = {}): Platillo => ({
  id, nombre, categoria: null, descripcion: null, foto: null, precio: 6000, dias: null, desde: null, hasta: null, activo: true, orden: 0, version: 1, noHay: null, tamanos: [], grupos: [], ...cambio,
});
const MENU: Platillos = {
  seOfrecen: true, hoy: '2026-12-27', categorias: [], grupos: [],
  platillos: [platillo('corrida', 'Comida corrida'), platillo('mole', 'Enchiladas de mole'), platillo('t1', 'Torta'), platillo('t2', 'torta'), platillo('ya', 'Pozole', { activo: false })],
};
const linea = (cambio: Partial<LineDraft> = {}): LineDraft => ({ ...emptyLine('k'), name: 'Comida corrida', price: '60', usual: '120', count: '5', ...cambio });
const W = { start: new Date(2026, 11, 27, 13), end: new Date(2026, 11, 27, 16) };
const CORRIDA = { platillo: 'corrida', tamano: null };

describe('which one it is', () => {
  it('the one with its name, however it is written, and none when two share it', () => {
    expect(delMenuDe(linea({ name: '  comída   CORRIDA ' }), MENU)).toEqual(CORRIDA);
    expect([delMenuDe(linea({ name: 'Torta' }), MENU), delMenuDe(linea({ name: '' }), MENU), delMenuDe(linea({ name: 'Comida' }), MENU)]).toEqual([null, null, null]);
  });

  it('what she said is not guessed over, and a surprise is none', () => {
    expect(delMenuDe(linea({ delMenu: null }), MENU)).toBeNull();
    expect(delMenuDe(linea({ delMenu: { platillo: 'mole', tamano: null } }), MENU)).toEqual({ platillo: 'mole', tamano: null });
    expect(delMenuDe(linea({ delMenu: { platillo: 'se-fue', tamano: null } }), MENU)).toBeNull();
    expect(delMenuDe(linea({ surprise: true, delMenu: CORRIDA }), MENU)).toBeNull();
  });

  it('to choose from: with nothing typed, those that share a word first; what she stopped selling, never', () => {
    expect(paraElegir(MENU, '', 'Mole con pollo').map((p) => p.id)).toEqual(['mole', 'corrida', 't1', 't2']);
    expect(paraElegir(MENU, 'MÓLE ench', '').map((p) => p.id)).toEqual(['mole']);
    expect(paraElegir(MENU, 'pozole', '')).toEqual([]);
  });
});

describe('as it is sent', () => {
  it('⚠️ of a kitchen that keeps no supplies, and of one of which nobody said, the call is today’s; said to be none, it says so', () => {
    const hoy = publishBody('p', [linea()], W);
    expect(publishBody('p', conSuPlatillo([linea({ delMenu: CORRIDA })], null), W)).toEqual(hoy);
    expect(publishBody('p', conSuPlatillo([linea({ delMenu: null })], null), W)).toEqual(hoy);
    const otra = { name: 'Birria' };
    expect(publishBody('p', conSuPlatillo([linea(otra)], MENU), W)).toEqual(publishBody('p', [linea(otra)], W));
    expect(publishBody('p', conSuPlatillo([linea({ delMenu: null })], MENU), W).p_lines[0].dish_id).toBeNull();
    expect(hoy.p_lines[0]).not.toHaveProperty('dish_id');
  });

  it('says the dish, and its size only when she said it', () => {
    const [uno, dos] = publishBody('p', conSuPlatillo([linea(), linea({ delMenu: { platillo: 'mole', tamano: 'chico' } })], MENU), W).p_lines;
    expect(uno).toMatchObject({ dish_id: 'corrida' });
    expect(uno).not.toHaveProperty('size_id');
    expect(dos).toMatchObject({ dish_id: 'mole', size_id: 'chico' });
  });
});

describe('*Repetir*', () => {
  const ayer: Listing = {
    id: 'o1', placeId: 'p', start: new Date(2026, 11, 26, 13), end: new Date(2026, 11, 26, 16), createdAt: new Date(2026, 11, 26, 9), withdrawnAt: null, desechableCentavos: null,
    lines: [{ name: 'Lo de hoy', description: null, tags: [], priceCentavos: 6000, count: 5, surprise: false, usualCentavos: 12000, imagePath: null, llevar: true, aqui: false }],
  };
  const dichos = [{ ofertaId: 'o1', linea: 1, dicho: { platillo: 'mole', tamano: null } }, { ofertaId: 'otra', linea: 1, dicho: CORRIDA }];

  it('is the dish it was; one nobody said keeps its name’s', () => {
    expect(conPlatilloRepetido([linea()], ayer, dichos)[0].delMenu).toEqual({ platillo: 'mole', tamano: null });
    expect(conPlatilloRepetido([linea()], { ...ayer, id: 'sin' }, dichos)[0]).toEqual(linea());
    expect(conPlatilloRepetido([linea()], ayer, undefined)[0]).toEqual(linea());
  });

  it('⚠️ said to be none of her menu, it is none again though one has its name', () => {
    const [l] = conPlatilloRepetido([linea()], ayer, [{ ofertaId: 'o1', linea: 1, dicho: null }]);
    expect(delMenuDe(l, MENU)).toBeNull();
    expect(publishBody('p', conSuPlatillo([l], MENU), W).p_lines[0].dish_id).toBeNull();
  });

  it('⚠️ in one tap says it; the form opens only while it is being read', () => {
    const con = (delMenu?: Parameters<typeof planDeRepetir>[6]) => {
      const plan = planDeRepetir(ayer, 'p', new Date(2026, 11, 27, 10), () => 'k', null, null, delMenu);
      return plan.kind === 'publicar' ? plan.body.p_lines[0] : plan.kind;
    };
    expect(con({ menu: MENU, dichos })).toMatchObject({ dish_id: 'mole' });
    expect(con({ menu: MENU, dichos: undefined, porLeer: true })).toBe('formulario');
    expect(con({ menu: MENU, dichos: undefined })).toEqual(con());
    expect(con({ menu: null, dichos })).toEqual(con());
  });
});

it('reads the database’s answer, leaving out only what it cannot read', () => {
  expect(platillosDeOfertasFrom([{ listing_id: 'o1', line_no: 2, dish_id: 'd', size_id: null }, { listing_id: 'o1', line_no: 3, dish_id: null, size_id: null }, { listing_id: 'o1', line_no: 4 }, 3])).toEqual([
    { ofertaId: 'o1', linea: 2, dicho: { platillo: 'd', tamano: null } }, { ofertaId: 'o1', linea: 3, dicho: null }]);
  expect(platillosDeOfertasFrom({})).toBeUndefined();
});
