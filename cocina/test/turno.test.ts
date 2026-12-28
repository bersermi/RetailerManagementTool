import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { sinLoQueDebe, soloCuales, type Cajas } from '@/api/caja';
import { VACIA, adoptar, crearDrenaje, encolar, escribirCola, leerCola, llamadaDe, type EstadoDeCola, type Llamada } from '@/api/cola';
import { teamFrom } from '@/api/personas';
import { SE_BLOQUEA_MS, SIN_TURNOS, abrirTurnoArgs, cerrarTurnoArgs, entradaFrom, escribirTurnos, leerTurnos, mudados, nadieContesto, nuncaEntra, porCerrar, quienesEntran, seBloquea, sinSobras, type Turno, type Turnos } from '@/api/turno';
import { timedOutError } from '@/lib/plazo';
import { alPie } from '@/lib/teclado';
import type { DeviceStore } from '@/lib/store';

// ============================================================================
// WHO IS AT THE KITCHEN'S OWN DEVICE. Card wera-mx/pendientes#151. What a phone cannot show wrong until the day is counted: a
// sale under the last one's name, a refund lost because its turn was closed first, a PIN written down.
// ============================================================================

const SRC = fileURLToPath(new URL('../src/', import.meta.url));
const leer = (f: string) => readFileSync(`${SRC}${f}`, 'utf8');
const T0 = new Date('2026-12-27T18:00:00.000Z');

const turno = (con: Partial<Turno> = {}): Turno => ({ id: 't1', usuario: 'pc1', cocina: 'fonda', persona: 'lupita', nombre: 'Lupita', en: T0.toISOString(), llego: true, como: 'pin', cerro: null, ...con });
const entrega = (reserva: string, deTurno?: string) => ({ tipo: 'entrega' as const, usuario: 'pc1', cocina: 'fonda', reserva, en: T0, ...(deTurno === undefined ? null : { turno: deTurno }) });
const cola = (...nuevos: Parameters<typeof encolar>[1][]): EstadoDeCola => nuevos.reduce(encolar, VACIA);

function almacen(): DeviceStore & { readonly mapa: Map<string, string> } {
  const mapa = new Map<string, string>();
  return { mapa, getItem: (k) => mapa.get(k) ?? null, setItem: (k, v) => void mapa.set(k, v), removeItem: (k) => void mapa.delete(k) };
}

describe('who is asked', () => {
  const persona = (id: string, name: string, has_pin: boolean) => ({ id, name, level: 'staff', posts: [], has_pin });

  it('⚠️ the team off, or nobody with a PIN: nobody is asked, and the device works as it did', () => {
    const people = [persona('b', 'Lupita', true), persona('a', 'Beto', true), persona('c', 'Ana', false)];
    expect(quienesEntran(teamFrom({ offered: false, people })!)).toEqual([]);
    expect(quienesEntran(teamFrom({ offered: true, people: [people[2]] })!)).toEqual([]);
    expect(quienesEntran(teamFrom({ offered: true, people })!)).toEqual([{ id: 'a', nombre: 'Beto' }, { id: 'b', nombre: 'Lupita' }]);
  });

  it('two minutes with nobody touching it, and a clock set back does not keep it open', () => {
    expect(SE_BLOQUEA_MS).toBe(120_000);
    expect(seBloquea(1_000, 1_000 + SE_BLOQUEA_MS - 1)).toBe(false);
    expect(seBloquea(1_000, 1_000 + SE_BLOQUEA_MS)).toBe(true);
    expect(seBloquea(1_000, 0)).toBe(true);
  });
});

describe('what the database is told, and what it answers', () => {
  it('a PIN, or how the device knew: never both, never neither', () => {
    expect(abrirTurnoArgs(turno(), '4821')).toEqual({ p_workspace_id: 'fonda', p_turn: { id: 't1', person_id: 'lupita', at: T0.toISOString(), pin: '4821' } });
    expect(abrirTurnoArgs(turno({ como: 'sin_revisar' }), null).p_turn).toEqual({ id: 't1', person_id: 'lupita', at: T0.toISOString(), checked: 'sin_revisar' });
    expect(abrirTurnoArgs(turno({ como: 'aparato' }), null).p_turn.checked).toBe('aparato');
    expect(cerrarTurnoArgs(turno({ cerro: '2026-12-27T18:05:00.000Z' }), T0).p_at).toBe('2026-12-27T18:05:00.000Z');
  });

  it('in, or why not, and an answer it cannot read is not a yes', () => {
    expect(entradaFrom({ entered: true, turn: 't1' })).toEqual({ si: true });
    expect(entradaFrom({ entered: false, why: 'pin', tries_left: 2 })).toEqual({ si: false, porQue: 'pin', quedan: 2 });
    expect(entradaFrom({ entered: false, why: 'cerrado' })).toEqual({ si: false, porQue: 'cerrado', quedan: null });
    // `0144`: ⚠️ never «ese PIN no es», which would have her try it again.
    expect(entradaFrom({ entered: false, why: 'otra_sucursal' })).toEqual({ si: false, porQue: 'otra_sucursal', quedan: null });
    for (const raro of [null, {}, { entered: 'yes' }, 'true']) expect(entradaFrom(raro)).toBeUndefined();
  });

  it('⚠️ a turn is given up only when the database read it and will never take it', () => {
    expect(nuncaEntra({ code: '22023', message: 'open_turn: nobody with that id' })).toBe(true);
    for (const espera of [timedOutError(30_000), new TypeError('Network request failed'), { code: '42501', message: 'open_turn: that business is not one of yours' }, { code: 'PGRST301', message: 'JWT expired' }, { code: '40001' }]) {
      expect(nuncaEntra(espera)).toBe(false);
    }
  });
});

describe('with nobody to check her PIN', () => {
  it('⚠️ no signal, too slow or the server down: she may go in by her name; a refusal never opens that door', () => {
    for (const nadie of [timedOutError(30_000), { code: '', message: 'TypeError: Network request failed' }, new TypeError('Network request failed'), new Error('An invalid response was received from the upstream server'), { code: 'PGRST002' }, { code: '57014' }]) {
      expect(nadieContesto(nadie)).toBe(true);
    }
    for (const no of [{ code: '42501', message: 'open_turn: that business is not one of yours' }, { code: '22023' }, { code: 'PGRST301', message: 'JWT expired' }, { code: 'PGRST202' }]) {
      expect(nadieContesto(no)).toBe(false);
    }
  });
});

describe('on the device', () => {
  it('⚠️ no PIN is ever written, and the app opened again finds nobody inside', () => {
    const a = almacen();
    escribirTurnos(a, { turnos: [turno()], gente: { cocina: 'fonda', personas: [{ id: 'lupita', nombre: 'Lupita' }] } });
    const leido = leerTurnos(a, new Date('2026-12-27T19:00:00.000Z'));
    expect(leido.turnos).toEqual([turno({ cerro: '2026-12-27T19:00:00.000Z' })]);
    expect(leido.gente?.personas).toEqual([{ id: 'lupita', nombre: 'Lupita' }]);
    // The store is given a turn, and a turn has no place for it.
    expect(Object.keys(turno())).not.toContain('pin');
    expect(leer('lib/turno.ts')).not.toMatch(/writeKey|setItem/);
  });

  it('what it cannot read is nobody', () => {
    const a = almacen();
    for (const raro of ['', '{', '[]', 'null', '{"turnos":[{"id":1}],"gente":{"cocina":"fonda","personas":[{"id":""}]}}']) {
      a.setItem('cocina.turnos', raro);
      expect(leerTurnos(a, T0).turnos).toEqual([]);
    }
  });

  it('⚠️ a turn is closed only once nothing of it is left, what waits for a PIN counted', () => {
    const cerrado = turno({ cerro: T0.toISOString() });
    const estado: Turnos = { ...SIN_TURNOS, turnos: [cerrado, turno({ id: 't2' })] };
    expect(porCerrar(estado, cola(entrega('a', 't1')).envios, 'pc1')).toEqual([]);
    expect(porCerrar(estado, cola(entrega('a', 't1')).envios.map((e) => ({ ...e, pidePin: true as const })), 'pc1')).toEqual([]);
    expect(porCerrar(estado, cola(entrega('a', 't2')).envios, 'pc1')).toEqual([cerrado]);
    expect(porCerrar(estado, [], 'pc2')).toEqual([]);
  });

  it('a turn with no signal and nothing done in it is forgotten, and whoever is inside never is', () => {
    const vacio = turno({ id: 'v', llego: false, cerro: T0.toISOString() });
    const dentro = turno({ id: 'd', llego: false });
    const debe = turno({ id: 'c', cerro: T0.toISOString() });
    expect(sinSobras({ ...SIN_TURNOS, turnos: [vacio, dentro, debe] }, [], 'pc1').turnos).toEqual([dentro, debe]);
    expect(sinSobras({ ...SIN_TURNOS, turnos: [{ ...vacio }] }, cola(entrega('a', 'v')).envios, 'pc1').turnos).toHaveLength(1);
  });

  it('⚠️ opened again under another login, what was unsent keeps its person', () => {
    const antes = cola(entrega('a', 't1'), entrega('b'));
    const { estado, por } = mudados({ ...SIN_TURNOS, turnos: [turno({ cerro: T0.toISOString() }), turno({ id: 'nada' })] }, antes.envios, 'pc2', 'fonda', () => 'otro');
    expect([...por]).toEqual([['t1', 'otro']]);
    expect(estado.turnos[0]).toEqual(turno({ id: 'otro', usuario: 'pc2', llego: false, como: 'aparato', cerro: T0.toISOString() }));
    expect(adoptar(antes, ['pc1'], 'pc2', 'fonda', por)?.envios.map((e) => [e.usuario, e.reserva, e.turno])).toEqual([['pc2', 'a', 'otro'], ['pc2', 'b', undefined]]);
  });
});

describe('what is done carries it', () => {
  it('kept in the queue, read back, and sent; with nobody inside the call is what it was', () => {
    const a = almacen();
    escribirCola(a, cola(entrega('a', 't1'), entrega('b')), T0);
    const [suyo, deNadie] = leerCola(a).envios;
    expect(llamadaDe(suyo).args).toMatchObject({ p_id: 'a', p_turn: 't1' });
    expect('p_turn' in llamadaDe(deNadie).args).toBe(false);
    expect('p_turn' in llamadaDe(suyo, T0, null).args).toBe(false);
  });

  it('never the neighbour’s thumb or card, whose functions take none', () => {
    const [pulgar] = cola({ tipo: 'pulgar', usuario: 'pc1', cocina: 'fonda', reserva: 'a', en: T0, arriba: true, etiquetas: [], turno: 't1' }).envios;
    expect('p_turn' in llamadaDe({ ...pulgar, turno: 't1' }).args).toBe(false);
  });

  const drenar = async (deTurno: (id: string) => Promise<string | null>) => {
    let estado = cola(entrega('a', 't1'));
    const enviadas: Llamada[] = [];
    const r = await crearDrenaje({
      leer: () => estado,
      escribir: (s) => {
        estado = s;
      },
      usuario: () => 'pc1',
      esMostrador: () => true,
      turno: deTurno,
      enviar: async (l) => void enviadas.push(l),
      llego: () => undefined,
      ahora: () => T0,
    }).drenar();
    return { stop: r.stop, cortado: r.cortado === true, turnos: enviadas.map((l) => ('p_turn' in l.args ? l.args.p_turn : null)), esperan: estado.envios.length };
  };

  it('⚠️ its turn goes first: no signal for it, or the device closed, and what was done waits; never taken, it goes without', async () => {
    expect(await drenar(async (id) => id)).toEqual({ stop: 'drained', cortado: false, turnos: ['t1'], esperan: 0 });
    expect(await drenar(async () => Promise.reject(new TypeError('Network request failed')))).toEqual({ stop: 'failed', cortado: true, turnos: [], esperan: 1 });
    expect(await drenar(async () => Promise.reject({ code: '42501', message: 'open_turn: that business is not one of yours' }))).toEqual({ stop: 'failed', cortado: true, turnos: [], esperan: 1 });
    expect(await drenar(async () => null)).toEqual({ stop: 'drained', cortado: false, turnos: [null], esperan: 0 });
  });

  it('⚠️ what each did goes in her own turn, whoever is at the device by then: nothing waits for her to come back', async () => {
    let estado = cola(entrega('a', 't1'), entrega('b', 't2'), entrega('c'));
    const van: unknown[] = [];
    const r = await crearDrenaje({
      leer: () => estado,
      escribir: (s) => {
        estado = s;
      },
      usuario: () => 'pc1',
      esMostrador: () => true,
      turno: async (id) => id,
      enviar: async (l) => void van.push('p_turn' in l.args ? l.args.p_turn : null),
      llego: () => undefined,
      ahora: () => T0,
    }).drenar();
    expect([r.stop, van, estado.envios.length]).toEqual(['drained', ['t1', 't2', null], 0]);
    // The one inside is asked only when something is written, never when it is sent.
    expect(leer('lib/cola.ts')).toMatch(/turno: turnoDeEnvio,/);
  });

  it('⚠️ every function it goes to takes it, as the last migration writes it', () => {
    const carpeta = fileURLToPath(new URL('../../supabase/migrations/', import.meta.url));
    const sql = readdirSync(carpeta).filter((f) => f.endsWith('.sql')).sort().map((f) => readFileSync(`${carpeta}${f}`, 'utf8')).join('\n');
    const de0151 = readFileSync(`${carpeta}0151_who_reads_the_orders.sql`, 'utf8');
    const toma = (fn: string): boolean => {
      // `0151` adds it to every one it names.
      if (new RegExp(`^ *\\('${fn}', `, 'm').test(de0151)) return true;
      const veces = [...sql.matchAll(new RegExp(`create (?:or replace )?function public\\.${fn}\\(([^;]*?)\\)\\s*returns`, 'gi'))];
      // `0149` adds it to those it names, each with a `true` at its end.
      if (new RegExp(`^ *\\('public', '${fn}',.*, true\\),?$`, 'm').test(sql)) return true;
      return veces.length > 0 && /\bp_turn uuid default null/.test(veces[veces.length - 1][1]);
    };
    const calls = leer('api/calls.ts');
    const nombre = (constante: string) => {
      for (const f of readdirSync(`${SRC}api`)) {
        const m = leer(`api/${f}`).match(new RegExp(`export const ${constante} = '(\\w+)'`));
        if (m !== null) return m[1];
      }
      throw new Error(constante);
    };
    const deLaCola = [...leer('lib/cola.ts').matchAll(/return (\w+)\(llamada\.args\)/g)].map((m) => m[1]).filter((f) => !['rateNeighbour', 'giveStamp', 'giveReward'].includes(f));
    expect(deLaCola.length).toBe(22);
    const suyas = deLaCola.map((f) => {
      const cuerpo = calls.slice(calls.search(new RegExp(`export (?:const|async function) ${f}\\b`)));
      return nombre(cuerpo.match(/\b([A-Z]+(?:_[A-Z]+)+)\b/)![1]);
    });
    const directas = [...calls.matchAll(/rpc\((\w+), (?:await deTurno|suyos)|deTurno\([^)]*\)?\)\.then\(\(suyos\) => \w+\((\w+)/g)].map((m) => nombre(m[1] ?? m[2]));
    expect(directas.length).toBe(38);
    for (const fn of [...suyas, ...directas]) expect(toma(fn), fn).toBe(true);
  });
});

describe('what the last one could see is not the next one’s', () => {
  it('⚠️ what should be in the till, and how far off each count was', () => {
    const cajas = { dia: '2026-12-27', seOfrece: true, aCiegas: true, sinCaja: 500, cajas: [{ id: 'c', nombre: 'Caja', fondo: 100, debe: 9_900, conteos: [{ id: 'k', contado: 9_000, debia: 9_900, diferencia: -900, tarde: 0 }] }] } as unknown as Cajas;
    const sin = sinLoQueDebe(cajas);
    expect(JSON.stringify(sin)).not.toMatch(/9900|-900/);
    expect(sin.cajas[0]).toMatchObject({ fondo: 100, debe: null, conteos: [{ contado: 9_000, debia: null, diferencia: null, tarde: null }] });
    expect(sin.sinCaja).toBeNull();
  });

  it('⚠️ who neither works a till nor may see what should be in it reads no money of it, waiting here or read before', () => {
    const caja = { id: 'c', nombre: 'Caja', fondo: 100, abrio: 'Ana', debe: 9_900, movimientos: [{ id: 'm', monto: 777 }], conteos: [{ id: 'k', contado: 9_000 }] };
    const nada = soloCuales({ dia: '2026-12-27', seOfrece: true, aCiegas: true, sinCaja: 500, sinCajaPorLugar: { l1: 500 }, cajas: [caja] } as unknown as Cajas);
    expect(nada).toMatchObject({ sinCaja: null, sinCajaPorLugar: null, cajas: [{ id: 'c', nombre: 'Caja', fondo: null, abrio: null, debe: null, movimientos: [], conteos: [] }] });
  });

  it('⚠️ every screen is begun anew when another person enters: what the last one typed is in no box of the next one', () => {
    expect(leer('ui/DeCadaQuien.tsx')).toMatch(/<Fragment key=\{useDeQuienEs\(\)\}>/);
    // The ones hers to be in: every navigator of the app hands its screens over, or is inside one that does.
    const navegan = readdirSync(`${SRC}app`, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('_layout.tsx') && /<(Stack|Tabs)\b/.test(leer(`app/${f}`)));
    const sin = navegan.filter((f) => !/screenLayout=\{[^\n]*<DeCadaQuien>/.test(leer(`app/${f}`)));
    expect(sin.filter((f) => !f.startsWith('(cocina)/direccion') && !f.startsWith('(onboarding)') && !f.startsWith('(auth)'))).toEqual([]);
    expect(leer('lib/turno.ts')).toMatch(/dentro = turno\.id;\s*tocado\(\);\s*\/\/.*\s*ponerDeQuienEs\(turno\.persona\);/);
  });

  it('beside a list the button goes up with a tablet’s keyboard, unless too little would be left over it', () => {
    // The room from 0 to 800: the keyboard at 420, one of a screen 560 tall at 250, and none under it.
    expect([alPie(0, 800, 420), alPie(0, 560, 250), alPie(0, 800, 800)]).toEqual([380, 0, 0]);
  });

  it('⚠️ every sheet is put away while it asks: none is React Native’s own window', () => {
    const sueltas = readdirSync(SRC, { recursive: true, encoding: 'utf8' })
      .filter((f) => /\.tsx?$/.test(f) && !f.endsWith('Encima.tsx'))
      .filter((f) => /import \{[^}]*\bModal\b[^}]*\} from 'react-native'/.test(leer(f)));
    expect(sueltas).toEqual([]);
  });
});
