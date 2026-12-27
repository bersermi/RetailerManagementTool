import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { KITCHEN_MENU, SET_KITCHEN_MENU, TEXTO_MAXIMO, cabe, letrasDe, menuFrom, seOfrece, setMenuArgs } from '@/api/menu';
import { NADA } from '@/api/servicios';
import { ES } from '@/strings';
import { menuDe } from '@/vecinos/menu';

// Card 75: *Tu menú* — what is sent, what is offered, and the screen's three rules.

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const lee = (path: string) => readFileSync(join(ROOT, path), 'utf8');
const sql = lee('supabase/migrations/0111_a_kitchens_menu.sql');

describe('the claim, against `0111`’s text', () => {
  it('its two functions, and the limit in both of its places', () => {
    expect(sql).toContain(`create function public.${KITCHEN_MENU}(p_workspace_id uuid)`);
    expect(sql).toContain(`create function public.${SET_KITCHEN_MENU}(p_workspace_id uuid, p_body text)`);
    expect(sql).toContain(`char_length(v_body) > ${TEXTO_MAXIMO}`);
    expect(sql).toContain(`char_length(body) between 1 and ${TEXTO_MAXIMO}`);
  });

  it('the text goes whole, trimmed at its ends and nowhere else', () => {
    expect(setMenuArgs('k', '\n# Desayunos\n\nMolletes  $45 \n')).toEqual({ p_workspace_id: 'k', p_body: '# Desayunos\n\nMolletes  $45' });
  });

  it('letters are counted as the database counts them', () => {
    expect(letrasDe(' 🌮ñ ')).toBe(2);
    expect([cabe('🌮'.repeat(TEXTO_MAXIMO)), cabe('ñ'.repeat(TEXTO_MAXIMO + 1))]).toEqual([true, false]);
  });

  it('an answer it cannot read is not *none*', () => {
    expect(menuFrom({ body: null, updated_on: null })).toBeNull();
    expect(menuFrom({ body: 'x', updated_on: '2026-01-12' })).toEqual({ texto: 'x', dia: '2026-01-12' });
    expect(menuFrom({ body: 'x' })).toBeUndefined();
  });
});

describe('offered', () => {
  it('while Wera’s switch is on — unread or off, no', () => {
    expect(seOfrece(undefined)).toBe(false);
    expect(seOfrece(NADA)).toBe(false);
    expect(seOfrece({ ...NADA, ofrecidos: ['menu'] })).toBe(true);
  });
});

describe('the screen', () => {
  const pantalla = lee('cocina/src/app/(cocina)/menu.tsx');

  it('its example is read as the page will read it: two sections, every dish with its price', () => {
    const menu = menuDe(ES.tuMenu.ejemplo);
    expect(menu.map((s) => s.titulo)).toEqual(['Desayunos', 'Bebidas']);
    expect(menu.flatMap((s) => s.renglones).every((r) => r.precio !== null)).toBe(true);
  });

  it('⚠️ never cuts a paste: no `maxLength`, and too long is refused in words', () => {
    expect(pantalla).not.toMatch(/maxLength/);
    expect(pantalla).toContain('if (!cabe(texto)) return setProblema(ES.tuMenu.muyLargo(TEXTO_MAXIMO));');
  });

  it('⚠️ opens its box only once her menu has been read', () => {
    expect(pantalla).toContain('if (kitchen !== null && ofrecido && menu.data !== undefined) return <Form');
  });

  it('its row in *Tu página*, and her preview, only while it is offered', () => {
    expect(lee('cocina/src/app/(cocina)/pagina.tsx')).toMatch(/platillos\?\.seOfrecen === true \? \([\s\S]*?router\.push\('\/platillos'\)[\s\S]*?\) : ofrecido && \(\s*<Grupo>/);
    expect(lee('cocina/src/app/(cocina)/como-la-ven.tsx')).toContain('ofrecido && menu.data != null ? menuDe(menu.data.texto) : []');
  });
});
