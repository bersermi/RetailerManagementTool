import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import {
  MY_POWERS,
  MY_TEAM,
  NOMBRE_HASTA,
  PUESTOS,
  REGLAS,
  REMOVE_PERSON,
  SAVE_PERSON,
  SET_MANAGER_RULES,
  SET_PERSON_PIN,
  avisoDePin,
  borradorDePersona,
  cambioPersona,
  conMiembro,
  conPuesto,
  facil,
  hayEquipo,
  trabajanVarios,
  llevaElEquipo,
  miembroFrom,
  personaErrorMessage,
  personaPayload,
  pinSugerido,
  queHace,
  reglasFrom,
  revisarPersona,
  seCambia,
  seQuita,
  sinMiembro,
  soloDigitos,
  teamFrom,
  type Equipo,
  type Miembro,
} from '@/api/personas';
import { ES } from '@/strings';

// ============================================================================
// THE PEOPLE OF HER KITCHEN, AS WERA COCINA READS AND WRITES THEM. Card 150 of the board, on `0120` and
// `0121`: every name repeated here is in the migrations' own text, and what is drawn from an answer.
// ============================================================================

const MIGRATIONS = fileURLToPath(new URL('../../supabase/migrations', import.meta.url));
const migracion = (prefix: string) =>
  readFileSync(join(MIGRATIONS, readdirSync(MIGRATIONS).find((f) => f.startsWith(prefix)) ?? `no ${prefix}`), 'utf8').replace(/\s+/g, ' ');
const calls = readFileSync(new URL('../src/api/calls.ts', import.meta.url), 'utf8').replace(/\s+/g, ' ');

const lupe = { id: 'p-lupe', name: 'Lupe', level: 'staff', posts: ['mesas', 'caja'], works: true, has_account: false, user_id: null, me: false, has_pin: true, pin_closed: null, pin_closed_until: null };
const mari = { ...lupe, id: 'p-mari', name: 'Mari', level: 'owner', posts: [], has_account: true, me: true, has_pin: false };
const beto = { ...lupe, id: 'p-beto', name: 'Beto', level: 'staff', posts: [], has_account: true, user_id: 'u-beto', has_pin: false };
const jefe = { ...lupe, id: 'p-jefe', name: 'Ángel', level: 'manager', posts: [], has_account: false };
const uno = (data: unknown) => miembroFrom(data) as Miembro;
const todos = teamFrom({ offered: true, people: [lupe, beto, jefe, mari] }) as Equipo;

describe('the names, as the migrations write them', () => {
  it('the four of 0120 and the two of 0121, with the arguments they are called with', () => {
    const m0120 = migracion('0120_');
    expect(m0120).toContain(`function public.${MY_TEAM}(p_workspace_id uuid)`);
    expect(m0120).toContain(`function public.${SAVE_PERSON}(p_workspace_id uuid, p_person jsonb)`);
    expect(m0120).toContain(`function public.${REMOVE_PERSON}(p_workspace_id uuid, p_person_id uuid)`);
    expect(m0120).toContain(`function public.${SET_PERSON_PIN}(p_workspace_id uuid, p_person_id uuid, p_pin text)`);
    const m0121 = migracion('0121_');
    expect(m0121).toContain(`function public.${MY_POWERS}(p_workspace_id uuid, p_turn uuid default null)`);
    expect(m0121).toContain(`function public.${SET_MANAGER_RULES}(p_workspace_id uuid, p_rules jsonb)`);
    expect(calls).toContain('supabase.rpc(SET_PERSON_PIN, { p_workspace_id: kitchenId, p_person_id: personId, p_pin: pin })');
    expect(calls).toContain('supabase.rpc(SAVE_PERSON, { p_workspace_id: kitchenId, p_person: persona })');
  });

  it('the posts and the owner’s three rules are theirs, and so is a name’s length', () => {
    expect(migracion('0149_')).toContain(`array[${PUESTOS.map((p) => `'${p}'`).join(', ')}]`);
    expect(migracion('0121_')).toContain(`array[${REGLAS.map((r) => `'${r}'`).join(', ')}]`);
    expect(migracion('0120_')).toContain(`servicio.menu_words(p_person, 'name', ${NOMBRE_HASTA}, false)`);
  });
});

describe('the team, read', () => {
  it('herself first, then who runs it, then by name', () => {
    expect(todos.personas.map((m) => m.nombre)).toEqual(['Mari', 'Ángel', 'Beto', 'Lupe']);
  });

  it('⚠️ an answer not understood is not an empty team', () => {
    expect(teamFrom(null)).toBeUndefined();
    expect(teamFrom({ people: [] })).toBeUndefined();
    expect(teamFrom({ offered: true, people: [{ name: 'x' }] })).toBeUndefined();
    expect(teamFrom({ offered: false, people: [] })).toEqual({ seOfrece: false, personas: [] });
  });

  it('a post this build does not know is left out, and who has no name is called by her level', () => {
    expect(uno({ ...lupe, posts: ['barra', 'caja'] }).puestos).toEqual(['caja']);
    expect(uno({ ...lupe, name: null }).nombre).toBe(ES.equipo.roles.staff);
  });

  it('what she does: her posts in their order; everything with none; her level when she runs it', () => {
    expect(queHace(uno(lupe))).toBe('Caja · Mesas');
    expect(queHace(uno(beto))).toBe(ES.personas.sinPuesto);
    expect(queHace(uno(mari))).toBe(ES.equipo.tu(ES.equipo.roles.owner));
    expect(queHace(uno(jefe))).toBe(ES.equipo.roles.manager);
  });

  it('a PIN is missed only where it is the one way in, and a closed one is always said', () => {
    expect(avisoDePin(uno(lupe))).toBeNull();
    expect(avisoDePin(uno({ ...lupe, has_pin: false }))).toBe(ES.personas.sinPin);
    expect(avisoDePin(uno(beto))).toBeNull();
    expect(avisoDePin(uno({ ...beto, has_pin: true, pin_closed: 'hasta_cambiarlo' }))).toBe(ES.personas.pinCerrado.hasta_cambiarlo);
    expect(avisoDePin(uno({ ...lupe, pin_closed: 'un_rato' }))).toBe(ES.personas.pinCerrado.un_rato);
  });

  it('⚠️ alone, off or not read, *Mi cocina* stays as it was', () => {
    expect(hayEquipo(undefined)).toBe(false);
    expect(hayEquipo(teamFrom({ offered: true, people: [mari] }))).toBe(false);
    expect(hayEquipo({ ...todos, seOfrece: false })).toBe(false);
    // *Quién hizo qué* asks only whether there is a second person, whatever Wera offers.
    expect([trabajanVarios(undefined), trabajanVarios(teamFrom({ offered: true, people: [mari] })), trabajanVarios({ ...todos, seOfrece: false })]).toEqual([false, false, true]);
    expect(hayEquipo(todos)).toBe(true);
  });
});

describe('who changes whom', () => {
  const con = reglasFrom({ manager: ['equipo'] });
  it('the owner, and her manager only when she lets her', () => {
    expect(llevaElEquipo('owner', undefined)).toBe(true);
    expect(llevaElEquipo('manager', undefined)).toBe(false);
    expect(llevaElEquipo('manager', reglasFrom({ manager: ['numeros'] }))).toBe(false);
    expect(llevaElEquipo('manager', con)).toBe(true);
    expect(llevaElEquipo('staff', con)).toBe(false);
    expect(reglasFrom({})).toBeUndefined();
  });

  it('a manager changes who is of the team, never another manager nor the owner', () => {
    expect([lupe, beto, jefe].map((p) => seCambia(uno(p), 'manager'))).toEqual([true, true, false]);
    expect([lupe, beto, jefe, mari].map((p) => seCambia(uno(p), 'owner'))).toEqual([true, true, true, true]);
    expect(seCambia(uno({ ...mari, me: false }), 'owner')).toBe(false);
  });

  it('⚠️ who has an account is taken off by the owner alone; nobody takes herself off, nor an owner', () => {
    expect(seQuita(uno(beto), 'owner')).toBe(true);
    expect(seQuita(uno({ ...beto, user_id: null }), 'owner')).toBe(false);
    expect(seQuita(uno(beto), 'manager')).toBe(false);
    expect(seQuita(uno(lupe), 'manager')).toBe(true);
    expect(seQuita(uno(jefe), 'manager')).toBe(false);
    expect(seQuita(uno(mari), 'owner')).toBe(false);
    expect(seQuita(uno({ ...mari, me: false }), 'owner')).toBe(false);
  });
});

describe('writing one', () => {
  const nueva = { ...borradorDePersona(null, 'p-1'), nombre: ' Rosa  María ', pin: '2749' };

  it('a new one is a name and a PIN; her posts can wait', () => {
    expect(revisarPersona(nueva, null, todos)).toBeNull();
    expect(revisarPersona({ ...nueva, nombre: '  ' }, null, todos)).toBe(ES.personas.faltaNombre);
    expect(revisarPersona({ ...nueva, pin: '' }, null, todos)).toBe(ES.personas.faltaPin);
    expect(revisarPersona({ ...nueva, pin: '123' }, null, todos)).toBe(ES.personas.pinMal);
    expect(personaPayload(nueva, null)).toEqual({ id: 'p-1', name: 'Rosa María', level: 'staff', posts: [] });
  });

  it('two of the same name cannot be told apart on the device, so the second is asked for more', () => {
    expect(revisarPersona({ ...nueva, nombre: 'lupe ' }, null, todos)).toBe(ES.personas.repetido('lupe'));
    expect(revisarPersona(borradorDePersona(uno(lupe), 'x'), uno(lupe), todos)).toBeNull();
  });

  it('an empty PIN leaves hers, and nothing changed sends nothing', () => {
    const b = borradorDePersona(uno(lupe), 'x');
    expect(revisarPersona(b, uno(lupe), todos)).toBeNull();
    expect(personaPayload(b, uno(lupe))).toBeNull();
    expect(personaPayload({ ...b, pin: '1234' }, uno(lupe))).toBeNull();
    expect(cambioPersona(b, { ...b, pin: '1' })).toBe(true);
    expect(cambioPersona(b, { ...b, nombre: 'Lupe ' })).toBe(false);
  });

  it('⚠️ of who has an account only her posts go, or the database refuses it all', () => {
    const b = conPuesto(borradorDePersona(uno(beto), 'x'), 'cocina', true);
    expect(personaPayload(b, uno(beto))).toEqual({ id: 'p-beto', posts: ['cocina'] });
    expect(personaPayload(conPuesto(borradorDePersona(uno(mari), 'x'), 'caja', true), uno(mari))).toBeNull();
  });

  it('the posts keep their order, and who becomes the manager keeps none', () => {
    const b = conPuesto(conPuesto(borradorDePersona(uno(lupe), 'x'), 'cocina', true), 'caja', false);
    expect(b.puestos).toEqual(['mesas', 'cocina']);
    expect(personaPayload({ ...b, encargada: true }, uno(lupe))).toEqual({ id: 'p-lupe', name: 'Lupe', level: 'manager', posts: [] });
  });

  it('a PIN typed keeps its digits; the one suggested is four, and never an easy one', () => {
    expect(soloDigitos(' 12-34 5678')).toBe('123456');
    expect(['0000', '1234', '9876', '4321'].every(facil)).toBe(true);
    expect(['2749', '1122', '1357'].some(facil)).toBe(false);
    const dados = [0.1, 0.2, 0.3, 0.4, 0.2, 0.7, 0.4, 0.9];
    expect(pinSugerido(() => dados.shift() as number)).toBe('2749');
    expect(pinSugerido(() => 1)).toBe('2749');
    for (let i = 0; i < 500; i += 1) expect(pinSugerido(Math.random)).toMatch(/^[0-9]{4}$/);
  });

  it('the list with her in it, and without', () => {
    const rosa = uno({ ...lupe, id: 'p-rosa', name: 'Ana' });
    expect(conMiembro(todos, rosa)?.personas.map((m) => m.nombre)).toEqual(['Mari', 'Ángel', 'Ana', 'Beto', 'Lupe']);
    expect(conMiembro(todos, { ...uno(lupe), nombre: 'Lupita' })?.personas).toHaveLength(4);
    expect(sinMiembro(todos, 'p-lupe')?.personas).toHaveLength(3);
    expect(conMiembro(undefined, rosa)).toBeUndefined();
  });
});

describe('a refusal, said', () => {
  it('⚠️ *not hers to change* is not a session that ended', () => {
    expect(personaErrorMessage({ code: '42501', message: 'that person is not yours to change' })).toBe(ES.personas.noPuedes);
    expect(personaErrorMessage({ code: '42501', message: 'permission denied for function my_team' })).toBe(ES.api.errors.sessionEnded);
    expect(personaErrorMessage({ code: 'TD024' })).toBe(ES.personas.apagado);
    expect(personaErrorMessage({ code: '22023' })).toBe(ES.personas.revisa);
    expect(personaErrorMessage(new TypeError('Network request failed'))).toBe(ES.api.errors.offline);
  });

  it('⚠️ taking off who has an account says what is lost', () => {
    expect(ES.personas.quitarConCuenta).toMatch(/sin enviar.*se pierde/);
    expect(ES.personas.quitarSinCuenta).not.toMatch(/se pierde/);
  });
});
