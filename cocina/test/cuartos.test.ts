import { existsSync, readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { TODO_SI, leToca, poderesFrom, veLosPedidos } from '@/api/poderes';
import { DE_LA_DUENA, DE_PEDIDOS, DE_QUIEN_LLEVA, DE_SU_LUGAR, DE_SUS_PLATILLOS, puedeAbrir } from '@/lib/cuartos';

// Card 232: what an address typed on a computer opens, by her post.

const APP = new URL('../src/app/', import.meta.url);
const SQL = readFileSync(new URL('../../supabase/migrations/0151_who_reads_the_orders.sql', import.meta.url), 'utf8');
const con = (powers: Record<string, string>) => poderesFrom({ offered: true, powers: { publicar: 'no', insumos: 'no', ...powers } });
const OFERTAS = con({ publicar: 'si' });
const MESERA = con({ pedir: 'si', cobrar: 'si' });

describe('an address typed opens only what is of her post', () => {
  it('⚠️ offers and purchases read no order nor table; who takes, charges, delivers or cooks does', () => {
    for (const cuarto of DE_PEDIDOS) {
      expect(puedeAbrir(`(cocina)/${cuarto}`, 'staff', OFERTAS), cuarto).toBe(false);
      expect(puedeAbrir(`(cocina)/${cuarto}`, 'staff', con({ compras: 'si', insumos: 'si' })), cuarto).toBe(false);
      for (const suyo of [MESERA, con({ cobrar: 'domicilio' }), con({ comandas: 'si' }), TODO_SI, undefined]) expect(puedeAbrir(`(cocina)/${cuarto}`, 'staff', suyo), cuarto).toBe(true);
    }
  });

  it('asks what the database asks, and is never narrower than what is drawn for her', () => {
    expect([...SQL.matchAll(/p_turn, '(\w+)'\) = 'no'/g)].map((m) => m[1])).toEqual(['pedir', 'cobrar', 'comandas']);
    for (const p of [OFERTAS, MESERA, con({ cobrar: 'domicilio' }), con({ comandas: 'si' }), con({ caja: 'si' })]) {
      if (leToca(p, 'pedidos', false) || leToca(p, 'mesas', false)) expect(veLosPedidos(p)).toBe(true);
    }
  });

  it('the page, the settings, the team and the dishes are of whoever runs the kitchen; unread, nobody is sent away', () => {
    for (const cuarto of [...DE_QUIEN_LLEVA, ...DE_SUS_PLATILLOS]) {
      expect(puedeAbrir(`(cocina)/${cuarto}`, 'staff', TODO_SI), cuarto).toBe(false);
      for (const rol of ['owner', 'manager', null, undefined] as const) expect(puedeAbrir(`(cocina)/${cuarto}`, rol, undefined), cuarto).toBe(true);
    }
    // Her PIN on the owner's own phone: the login is the owner's, the dishes are not hers.
    for (const cuarto of DE_SUS_PLATILLOS) expect(puedeAbrir(`(cocina)/${cuarto}`, 'owner', MESERA), cuarto).toBe(false);
  });

  it('the plan and the deliveries are of whoever runs that place, a manager of some places too; unread, nobody is sent away', () => {
    const DE_UN_LUGAR = poderesFrom({ offered: true, powers: { menu: 'si' } });
    for (const cuarto of DE_SU_LUGAR) {
      for (const suyo of [OFERTAS, MESERA, TODO_SI]) expect(puedeAbrir(`(cocina)/${cuarto}`, 'staff', suyo), cuarto).toBe(false);
      expect(puedeAbrir(`(cocina)/${cuarto}`, 'staff', DE_UN_LUGAR), cuarto).toBe(true);
      for (const rol of ['owner', 'manager', 'staff', null, undefined] as const) expect(puedeAbrir(`(cocina)/${cuarto}`, rol, undefined), cuarto).toBe(true);
    }
  });

  it('what the kitchen uses is chosen by its owner alone', () => {
    for (const cuarto of DE_LA_DUENA) {
      for (const rol of ['staff', 'manager'] as const) expect(puedeAbrir(`(cocina)/${cuarto}`, rol, TODO_SI), cuarto).toBe(false);
      for (const rol of ['owner', null, undefined] as const) expect(puedeAbrir(`(cocina)/${cuarto}`, rol, TODO_SI), cuarto).toBe(true);
    }
  });

  it('nothing else is asked here, and each name is a screen', () => {
    for (const ruta of ['(cocina)/(tabs)', '(cocina)/platillos', '(cocina)/comandas', '(cocina)/publicar', '(cocina)/caja', '(onboarding)', 'auth/callback']) expect(puedeAbrir(ruta, 'staff', OFERTAS), ruta).toBe(true);
    for (const cuarto of [...DE_PEDIDOS, ...DE_QUIEN_LLEVA, ...DE_SUS_PLATILLOS, ...DE_SU_LUGAR, ...DE_LA_DUENA]) expect(existsSync(new URL(`(cocina)/${cuarto}.tsx`, APP)) || existsSync(new URL(`(cocina)/${cuarto}/_layout.tsx`, APP)), cuarto).toBe(true);
    expect(readFileSync(new URL('_layout.tsx', APP), 'utf8')).toMatch(/<SoloLoSuyo ruta=\{route\.name\}>\{children\}<\/SoloLoSuyo>/);
  });
});
