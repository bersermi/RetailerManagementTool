import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { COSAS, NADA_LLEVA, type Cosa, type Poderes } from '@/api/poderes';
import type { LoQueUsa, Servicio } from '@/api/servicios';
import { comoSeUsa } from '@/lib/comoSeUsa';
import { menuDe } from '@/navigation/menu';

const DUENA = { duena: true, promociones: true, numeros: true };
const usa = (...estos: Servicio[]): LoQueUsa => ({
  elecciones: Object.fromEntries(estos.map((s) => [s, { estado: 'on' as const, desde: new Date(2026, 11, 20) }])),
  ofrecidos: ['tarjeta', 'promociones', 'numeros', 'pedidos', 'caja', 'insumos', 'mesas', 'comandas'],
  proximamente: false,
  pedidosDeMenu: 0,
});
const SOLO = { ventas: false, equipo: false };
const code = (f: string) => readFileSync(join(__dirname, '../src', f), 'utf8');

describe('*Cómo se usa*', () => {
  it('names what she uses by the word on its door, and nothing she has off', () => {
    expect(comoSeUsa(menuDe(DUENA, usa()), SOLO)).toEqual([]);
    expect(comoSeUsa(menuDe(DUENA, usa('caja', 'pedidos'), true), { ventas: true, equipo: false }).map((c) => [c.servicio, c.titulo])).toEqual([
      ['menu', 'Menú'],
      ['pedidos', 'Pedidos'],
      ['caja', 'Caja'],
      ['ventas', 'Ventas y cortes'],
    ]);
    expect(comoSeUsa([], { ventas: false, equipo: true }).map((c) => c.servicio)).toEqual(['equipo']);
  });

  it('to who cooks, only what a cook does', () => {
    const cocina = Object.fromEntries(COSAS.map((c) => [c, (['comandas', 'agotar', 'insumos'] as Cosa[]).includes(c) ? 'si' : 'no'])) as unknown as Poderes;
    const filas = menuDe(NADA_LLEVA, usa('pedidos', 'caja', 'insumos', 'mesas', 'comandas'), true, cocina);
    expect(comoSeUsa(filas, SOLO).map((c) => c.servicio)).toEqual(['menu', 'insumos', 'comandas']);
  });

  it('its door is under *Ayuda*, the owner’s and a helper’s', () => {
    expect(code('app/(cocina)/(tabs)/mi-cocina.tsx').match(/<FilaComoSeUsa kitchenId=\{kitchen\.id\} \/>/g)).toHaveLength(2);
  });
});
