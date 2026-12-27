// Card 131: what there is none of today (`@/lib/agotados`), and a landed tap drawn into the read (`@/api/llegada`).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';

import type { AgotadoEnCola } from '@/api/cola';
import { dibujarLlegada } from '@/api/llegada';
import { platillosKey, type Grupo, type Platillo, type Platillos } from '@/api/platillos';
import { conNoHay, cuantosNoHay, hoyDe, menuConCola, porqueNoHay } from '@/lib/agotados';

const HOY = '2026-12-27';
const AYER = '2026-12-26';
const mediodia = new Date(2026, 11, 27, 12);
const opcion = (id: string, noHay: string | null = null) => ({ id, nombre: id, extra: 0, noHay });
const grupo = (id: string, minimo: number, opciones: Grupo['opciones']): Grupo => ({ id, nombre: id, minimo, maximo: null, orden: 0, version: 1, opciones });
const platillo = (id: string, parte: Partial<Platillo> = {}): Platillo => ({
  id, categoria: null, nombre: id, descripcion: null, foto: null, precio: 2000, dias: null, desde: null, hasta: null,
  activo: true, orden: 0, version: 1, noHay: null, tamanos: [], grupos: [], ...parte,
});
const tamano = (id: string, noHay: string | null = null) => ({ id, nombre: id, precio: 1000, noHay });
const menu = (platillos: Platillo[], grupos: Grupo[] = []): Platillos => ({ seOfrecen: true, hoy: HOY, categorias: [], grupos, platillos });
const tap = (que: AgotadoEnCola['que'], cosa: string, noHay: boolean, en = mediodia): AgotadoEnCola => ({
  tipo: 'agotado', usuario: 'u1', cocina: 'k1', reserva: `${que}:${cosa}`, en: en.toISOString(), version: 1, que, cosa, noHay,
});

describe('why a dish is out today', () => {
  const por = (p: Platillo, grupos: Grupo[] = []) => porqueNoHay(menu([p], grupos), p, HOY)?.kind ?? null;

  it('she marked it today; yesterday’s mark is over', () => {
    expect([por(platillo('a', { noHay: HOY })), por(platillo('a', { noHay: AYER })), por(platillo('a'))]).toEqual(['marcado', null, null]);
  });

  it('no size is left', () => {
    expect(por(platillo('a', { tamanos: [tamano('ch', HOY), tamano('gr', HOY)] }))).toBe('tamanos');
    expect(por(platillo('a', { tamanos: [tamano('ch', HOY), tamano('gr')] }))).toBeNull();
  });

  it('nothing is left of a list they must choose from — and extras that ran out stop nothing', () => {
    const p = platillo('a', { grupos: ['g'] });
    expect(por(p, [grupo('g', 1, [opcion('mole', HOY), opcion('tinga', HOY)])])).toBe('opciones');
    expect(por(p, [grupo('g', 1, [opcion('mole', HOY), opcion('tinga', AYER)])])).toBeNull();
    expect(por(p, [grupo('g', 0, [opcion('aguacate', HOY)])])).toBeNull();
    expect(por(platillo('b'), [grupo('g', 1, [opcion('mole', HOY)])])).toBeNull();
  });

  it('⚠️ is the database’s own rule: marked, every size, a list that must be chosen from', () => {
    const sql = readFileSync(join(__dirname, '../../supabase/migrations/0113_a_kitchens_dishes.sql'), 'utf8');
    const regla = /create function servicio\.dish_out\([\s\S]*?\$\$;/.exec(sql)?.[0] ?? '';
    expect(regla).toMatch(/i\.out_on = p_day[\s\S]*bool_and\(s\.out_on is not distinct from p_day\)[\s\S]*g\.min_choices > 0[\s\S]*o\.out_on is distinct from p_day/);
    expect(sql).not.toMatch(/create or replace function servicio\.dish_out/);
  });

  it('counts the dishes she sells, not the ones she took off sale', () => {
    expect(cuantosNoHay(menu([platillo('a', { noHay: HOY }), platillo('b', { noHay: HOY, activo: false }), platillo('c')]), HOY)).toBe(1);
  });
});

describe('the day', () => {
  it('ends at midnight on a phone left open, with no read and no tap', () => {
    const m = menu([platillo('a', { noHay: HOY })]);
    expect(cuantosNoHay(m, hoyDe(m, new Date(2026, 11, 27, 23, 59)))).toBe(1);
    expect(cuantosNoHay(m, hoyDe(m, new Date(2026, 11, 28, 0, 1)))).toBe(0);
  });

  it('is never earlier than her kitchen’s own when it was read', () => {
    expect(hoyDe(menu([]), new Date(2026, 11, 26, 23))).toBe(HOY);
  });
});

describe('her tap', () => {
  const m = menu([platillo('a', { tamanos: [tamano('ch'), tamano('gr')] }), platillo('b', { noHay: HOY })], [grupo('g', 1, [opcion('mole')])]);

  it('is laid over the read while it waits, on the day it was made', () => {
    const con = menuConCola(m, [tap('tamano', 'gr', true), tap('opcion', 'mole', true, new Date(2026, 11, 26, 20)), tap('platillo', 'b', false)]);
    expect(con.platillos[0]?.tamanos.map((t) => t.noHay)).toEqual([null, HOY]);
    expect(con.grupos[0]?.opciones[0]?.noHay).toBe(AYER);
    expect(con.platillos[1]?.noHay).toBeNull();
    expect(menuConCola(m, [tap('platillo', 'ya-no-esta', true)])).toEqual(m);
  });

  it('⚠️ landed, what stands is what the database answered: a later tap from another phone wins', async () => {
    const client = new QueryClient();
    const key = platillosKey('u1', 'k1');
    client.setQueryData(key, m, { updatedAt: 1000 });
    await dibujarLlegada(client, tap('platillo', 'a', true), { sigue: true, noHay: HOY });
    expect(client.getQueryData<Platillos>(key)?.platillos[0]?.noHay).toBe(HOY);
    await dibujarLlegada(client, tap('platillo', 'a', true), { sigue: true, noHay: null });
    expect(client.getQueryData<Platillos>(key)?.platillos[0]?.noHay).toBeNull();
    expect(client.getQueryState(key)?.dataUpdatedAt).toBe(1000);
    client.clear();
  });

  it('changes that one thing and nothing else', () => {
    expect(conNoHay(conNoHay(m, 'opcion', 'mole', HOY), 'opcion', 'mole', null)).toEqual(m);
  });
});
