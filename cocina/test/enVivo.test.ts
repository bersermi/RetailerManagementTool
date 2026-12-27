import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { APARTADOS_KEY } from '@/api/apartados';
import { CAMBIO, JUNTA_MS, SE_LEE, clavesDe, crearEscucha, temaDeCocina } from '@/api/enVivo';
import { COMANDAS_KEY } from '@/api/comandas';
import { INSUMOS_KEY } from '@/api/insumos';
import { MESAS_KEY } from '@/api/mesas';
import { PEDIDOS_DE_UN_DIA_KEY, PEDIDOS_KEY } from '@/api/pedidos';

// ============================================================================
// EVERY DEVICE AT ONCE. Card 172 of the board: what is announced is `0135`'s own words and `0137`'s, and what was missed is read.
// ============================================================================

const MIGRATIONS = fileURLToPath(new URL('../../supabase/migrations', import.meta.url));
const una = (nombre: string) => readFileSync(join(MIGRATIONS, readdirSync(MIGRATIONS).find((f) => f.endsWith(nombre)) ?? 'none'), 'utf8');
const sql = una('_every_device_at_once.sql');
// What later ones announce, in the same words.
const despues = una('_what_each_dish_takes.sql');

function prueba() {
  const lineas: { tema: string; entro: () => void; oyo: (p: unknown) => void; abierta: boolean }[] = [];
  const leidas: (readonly unknown[])[] = [];
  let reloj: (() => void)[] = [];
  const escucha = crearEscucha({
    entrar(tema, entro, oyo) {
      const linea = { tema, entro, oyo, abierta: true };
      lineas.push(linea);
      return () => void (linea.abierta = false);
    },
    leer: (c) => void leidas.push(c),
    luego(hacer, ms) {
      expect(ms).toBe(JUNTA_MS);
      reloj.push(hacer);
      return () => void (reloj = reloj.filter((h) => h !== hacer));
    },
  });
  const pasa = () => {
    const ya = reloj;
    reloj = [];
    for (const h of ya) h();
    return leidas.splice(0);
  };
  return { escucha, lineas, pasa };
}

describe('the words, as the migration writes them', () => {
  it('the topic, the event and every kind', () => {
    expect(sql).toContain(`'${CAMBIO}', 'cocina:' || p_workspace_id::text, true`);
    expect(temaDeCocina('k')).toBe('cocina:k');
    const kinds = new Set([...`${sql}${despues}`.matchAll(/\('(?:servicio|public)\.\w+',\s+'(\w+)'\)/g)].map((m) => m[1]));
    expect([...kinds].sort()).toEqual(Object.keys(SE_LEE).sort());
  });
  it('a kind newer than this build, or nothing legible, reads nothing', () => {
    expect(clavesDe({ que: 'mesas', id: 'x' })).toEqual([MESAS_KEY, COMANDAS_KEY]);
    for (const p of [{ que: 'otra' }, { que: 'toString' }, {}, null, 'mesas']) expect(clavesDe(p)).toEqual([]);
  });
});

describe('one line, and nothing missed', () => {
  it('⚠️ on joining, and each time it joins again, everything is read', () => {
    const { escucha, lineas, pasa } = prueba();
    escucha.puede(true);
    escucha.mirar('k');
    expect(lineas.map((l) => l.tema)).toEqual(['cocina:k']);
    lineas[0].entro();
    expect(pasa()).toEqual(expect.arrayContaining([MESAS_KEY, APARTADOS_KEY]));
    lineas[0].entro();
    expect(pasa()).toContain(MESAS_KEY);
  });
  it('ten changes in a moment are one read of each', () => {
    const { escucha, lineas, pasa } = prueba();
    escucha.puede(true);
    escucha.mirar('k');
    for (let i = 0; i < 10; i += 1) lineas[0].oyo({ que: i % 2 === 0 ? 'pedidos' : 'mesas' });
    expect(pasa()).toEqual([PEDIDOS_KEY, PEDIDOS_DE_UN_DIA_KEY, MESAS_KEY, COMANDAS_KEY, INSUMOS_KEY]);
    expect(pasa()).toEqual([]);
  });
  it('it closes behind another app or with no signal, and opens again on coming back', () => {
    const { escucha, lineas, pasa } = prueba();
    escucha.mirar('k');
    expect(lineas).toHaveLength(0);
    escucha.puede(true);
    lineas[0].oyo({ que: 'mesas' });
    escucha.puede(false);
    expect(lineas[0].abierta).toBe(false);
    lineas[0].oyo({ que: 'mesas' });
    expect(pasa()).toEqual([]);
    escucha.puede(true);
    expect(lineas).toHaveLength(2);
    escucha.puede(true);
    expect(lineas).toHaveLength(2);
  });
  it('two screens are one line; the last one gone closes it; another kitchen is another line', () => {
    const { escucha, lineas } = prueba();
    escucha.puede(true);
    const una = escucha.mirar('k');
    const otra = escucha.mirar('k');
    una();
    una();
    expect(lineas.map((l) => l.abierta)).toEqual([true]);
    const vecina = escucha.mirar('j');
    expect(lineas.map((l) => l.abierta)).toEqual([false, true]);
    vecina();
    expect(lineas.map((l) => l.tema)).toEqual(['cocina:k', 'cocina:j', 'cocina:k']);
    otra();
    expect(lineas.every((l) => !l.abierta)).toBe(true);
  });
});
