import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { KITCHEN_TABLES, SAVE_TABLES, conPlano, mesasFrom, planoErrorMessage, planoFrom, planoGuardadoFrom, planoPayload } from '@/api/mesas';
import {
  COLUMNAS,
  LUGARES_DE_ENTRADA,
  MESAS_HASTA,
  NOMBRE_DE_MESA_HASTA,
  NOMBRE_DE_ZONA_HASTA,
  ZONAS_HASTA,
  acomodar,
  agregarZona,
  cambiarMesa,
  cambiarZona,
  cambioPlano,
  columnasDelPlano,
  conUnaZona,
  cuantasMesas,
  filasDelPlano,
  mesaDicha,
  moverMesa,
  ponerMesaEn,
  ponerMesas,
  quitarMesa,
  quitarZona,
  revisarPlano,
  type Mesa,
  type Plano,
} from '@/lib/plano';
import { ES } from '@/strings';

// ============================================================================
// HER TABLES, DRAWN AND SAVED. Card 196 of the board, on `0133`: every name repeated here is in the
// migration's own text, and what she draws is what is sent.
// ============================================================================

const MIGRATIONS = fileURLToPath(new URL('../../supabase/migrations', import.meta.url));
const sql = readFileSync(join(MIGRATIONS, readdirSync(MIGRATIONS).find((f) => f.endsWith('_the_tables.sql')) ?? 'none'), 'utf8').replace(/\s+/g, ' ');
const calls = readFileSync(new URL('../src/api/calls.ts', import.meta.url), 'utf8').replace(/\s+/g, ' ');

const ids = () => {
  let n = 0;
  return () => `n${(n += 1)}`;
};
const nada: Plano = { lugarId: 'l', version: 'v0', zonas: [] };
const conZona = conUnaZona(nada, 'z1');
const fonda = ponerMesas(conZona, 'z1', 8, ids());
const cuadros = (p: Plano, z = 0) => p.zonas[z].mesas.map((m) => `${m.nombre}@${m.x},${m.y}`).join(' ');

describe('the names, as the migration writes them', () => {
  it('the two functions, with the arguments they are called with, and the limits', () => {
    expect(sql).toContain(`create function public.${KITCHEN_TABLES}(p_workspace_id uuid)`);
    expect(sql).toContain(`create function public.${SAVE_TABLES}(p_workspace_id uuid, p_plan jsonb, p_turn uuid default null)`);
    expect(calls).toContain('supabase.rpc(KITCHEN_TABLES, await deTurno({ p_workspace_id: kitchenId }))');
    expect(calls).toContain('supabase.rpc(SAVE_TABLES, await deTurno({ p_workspace_id: kitchenId, p_plan: planoPayload(plano) }))');
    expect(sql).toContain(`> ${ZONAS_HASTA} then`);
    expect(sql).toContain(`cardinality(v_tables) > ${MESAS_HASTA}`);
    expect(sql).toContain(`servicio.menu_words(v_table, 'name', ${NOMBRE_DE_MESA_HASTA}, true)`);
    expect(sql).toContain(`servicio.menu_words(v_area, 'name', ${NOMBRE_DE_ZONA_HASTA}, true)`);
  });
});

describe('a place that has none', () => {
  it('begins with one area, and eight tables are one tap', () => {
    expect(conZona.zonas.map((z) => z.nombre)).toEqual(['Salón']);
    expect(cuadros(fonda)).toBe('1@0,0 2@1,0 3@2,0 4@3,0 5@4,0 6@0,1 7@1,1 8@2,1');
    expect(new Set(fonda.zonas[0].mesas.map((m) => m.id)).size).toBe(8);
    expect(fonda.zonas[0].mesas.every((m) => m.lugares === LUGARES_DE_ENTRADA)).toBe(true);
    expect([columnasDelPlano(fonda.zonas[0]), filasDelPlano(fonda.zonas[0])]).toEqual([COLUMNAS, 2]);
  });

  it('an area with nothing in it loses nothing when she leaves', () => {
    expect(cambioPlano(nada, conZona)).toBe(false);
    expect(cambioPlano(nada, fonda)).toBe(true);
    expect(cambioPlano(fonda, agregarZona(fonda, 'z2'))).toBe(false);
    expect(cambioPlano(fonda, quitarZona(fonda, 'z1'))).toBe(true);
    expect(cambioPlano(fonda, cambiarZona(fonda, 'z1', 'Patio'))).toBe(true);
  });
});

describe('changing it', () => {
  it('puts another where she taps, with the next number of the whole place', () => {
    const dos = ponerMesas(agregarZona(fonda, 'z2'), 'z2', 2, ids());
    expect(dos.zonas[1].nombre).toBe('Terraza');
    expect(cuadros(dos, 1)).toBe('9@0,0 10@1,0');
    expect(ponerMesaEn(dos, 'z1', 4, 2, 'm').zonas[0].mesas.at(-1)).toEqual({ id: 'm', nombre: '11', lugares: LUGARES_DE_ENTRADA, x: 4, y: 2 });
  });

  it('moves one to an empty square, and over another they change places', () => {
    expect(cuadros(moverMesa(fonda, 'n1', 'z1', 4, 3))).toContain('1@4,3 2@1,0');
    expect(cuadros(moverMesa(fonda, 'n1', 'z1', 2, 1))).toBe('1@2,1 2@1,0 3@2,0 4@3,0 5@4,0 6@0,1 7@1,1 8@0,0');
  });

  it('moves one to another area, and nobody is left without a square', () => {
    const dos = ponerMesaEn(agregarZona(fonda, 'z2'), 'z2', 0, 0, 'm');
    const movida = moverMesa(dos, 'n1', 'z2', 0, 0);
    expect(cuadros(movida, 1)).toBe('9@1,0 1@0,0');
    expect(movida.zonas[0].mesas).toHaveLength(7);
    expect(cuantasMesas(movida)).toBe(9);
    expect(moverMesa(fonda, 'nadie', 'z1', 0, 0)).toBe(fonda);
  });

  it('renames, seats and takes off', () => {
    const barra = cambiarMesa(fonda, 'n2', { nombre: 'Barra', lugares: 2 });
    expect(barra.zonas[0].mesas[1]).toMatchObject({ nombre: 'Barra', lugares: 2, x: 1, y: 0 });
    expect(quitarMesa(fonda, 'n2').zonas[0].mesas.map((m) => m.nombre)).toEqual(['1', '3', '4', '5', '6', '7', '8']);
  });

  it('never more than the database takes', () => {
    const lleno = ponerMesas(conZona, 'z1', 999, ids());
    expect(cuantasMesas(lleno)).toBe(MESAS_HASTA);
    expect(ponerMesaEn(lleno, 'z1', 0, 90, 'x')).toBe(lleno);
  });

  it('names every area, past the usual ones too', () => {
    let p = nada;
    for (let i = 0; i < 7; i += 1) p = agregarZona(p, `z${i}`);
    expect(p.zonas.map((z) => z.nombre)).toEqual([...ES.plano.zonas, 'Zona 6', 'Zona 7']);
    expect(revisarPlano(p)).toBeNull();
  });
});

describe('what a table is called', () => {
  it('a number is said as a table; a name, as she wrote it', () => {
    expect(mesaDicha('4')).toBe('Mesa 4');
    expect(mesaDicha(' Barra 2 ')).toBe('Barra 2');
  });
});

describe('before it is sent', () => {
  it('says what is missing or repeated', () => {
    expect(revisarPlano(fonda)).toBeNull();
    expect(revisarPlano(cambiarMesa(fonda, 'n1', { nombre: '  ' }))).toBe(ES.plano.faltaNombre);
    expect(revisarPlano(cambiarMesa(fonda, 'n1', { nombre: '2 ' }))).toBe(ES.plano.repetida('Mesa 2'));
    const dos = agregarZona(fonda, 'z2');
    expect(revisarPlano(cambiarZona(dos, 'z2', ' '))).toBe(ES.plano.faltaZona);
    expect(revisarPlano(cambiarZona(dos, 'z2', 'salón'))).toBe(ES.plano.zonaRepetida('salón'));
    // One name in two areas is two tables.
    expect(revisarPlano(cambiarMesa(ponerMesaEn(dos, 'z2', 0, 0, 'm'), 'm', { nombre: '1' }))).toBeNull();
  });

  it('is sent whole, by the names the database reads', () => {
    const uno = cambiarMesa(ponerMesaEn(conZona, 'z1', 3, 1, 'm'), 'm', { nombre: ' Barra ' });
    expect(planoPayload(uno)).toEqual({
      location_id: 'l',
      version: 'v0',
      areas: [{ id: 'z1', name: 'Salón', tables: [{ id: 'm', name: 'Barra', seats: 4, x: 3, y: 1 }] }],
    });
    for (const clave of ['location_id', 'version', 'areas']) expect(sql).toContain(`'${clave}'`);
    expect(sql).toContain("array['id', 'name', 'seats', 'x', 'y']");
  });
});

describe('what the database answers', () => {
  const plano = { location_id: 'l', version: 'v1', areas: [{ id: 'z', name: 'Salón', tables: [{ id: 'a', name: '1', seats: null, x: null, y: null }, { id: 'b', name: '2', seats: 6, x: 0, y: 0 }] }] };
  const respuesta = { offered: true, places: [plano], sittings: [] };

  it('is read, and one with no square is given one', () => {
    const mesas = mesasFrom(respuesta);
    expect(mesas?.seOfrece).toBe(true);
    expect(mesas && cuadros(mesas.planos[0])).toBe('1@1,0 2@0,0');
    expect(planoGuardadoFrom({ saved: false, why: 'cambio', plan: plano })).toMatchObject({ guardado: false, plano: { version: 'v1' } });
  });

  it('⚠️ and one it cannot read is not a place with no tables', () => {
    expect(mesasFrom({ offered: true })).toBeUndefined();
    expect(mesasFrom({ ...respuesta, places: [{ ...plano, areas: [{ id: 'z', name: 'Salón', tables: [{ id: 'a' }] }] }] })).toBeUndefined();
    expect(planoFrom({ ...plano, areas: [{ id: 'z' }] })).toBeNull();
    expect(planoGuardadoFrom({ saved: true })).toBeUndefined();
  });

  it('a place saved takes its place among the others', () => {
    const mesas = { seOfrece: true, planos: [fonda, { ...fonda, lugarId: 'otro' }] };
    const nueva = { ...fonda, version: 'v2' };
    expect(conPlano(mesas, nueva)?.planos.map((p) => p.version)).toEqual(['v2', 'v0']);
    expect(conPlano(undefined, nueva)).toBeUndefined();
  });

  it('two on one square are told apart', () => {
    const m = (id: string): Mesa => ({ id, nombre: id, lugares: null, x: 2, y: 2 });
    expect(acomodar([m('a'), m('b')]).map((x) => `${x.x},${x.y}`)).toEqual(['2,2', '0,0']);
  });
});

describe('a refusal, said', () => {
  const dice = (code: string, resto = {}) => planoErrorMessage({ code, message: 'save_tables: x', ...resto }, fonda);

  it('names the tables that have people, by the names she knew them by', () => {
    expect(dice('TD041', { details: 'n1' })).toBe(ES.plano.hayGente(['Mesa 1']));
    expect(dice('TD041', { details: 'n1,n3' })).toContain('Mesa 1, Mesa 3');
    expect(dice('TD041')).toBe(ES.plano.hayGente([]));
  });

  it('and the rest', () => {
    expect(dice('TD024')).toBe(ES.plano.apagado);
    expect(dice('42501')).toBe(ES.plano.noPuedes);
    expect(dice('22023')).toBe(ES.plano.revisa);
    expect(planoErrorMessage(new TypeError('Network request failed'), fonda)).toBe(ES.api.errors.offline);
  });
});
