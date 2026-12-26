import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { siguiendoFrom, type Siguiendo } from '@/api/siguiendo';
import { myCardsFrom, type MyCardRow } from '@/api/tarjeta';
import {
  GUARDADAS_FORMA,
  SIGUIENDO_GUARDADO_KEY,
  TARJETAS_GUARDADAS_KEY,
  falloAlguna,
  guardarSiguiendo,
  guardarTarjetas,
  leerSiguiendo,
  leerTarjetas,
  masVieja,
  olvidarGuardadas,
  vistaGuardada,
} from '@/lib/guardadas';
import { detalleDe, misCocinasDe } from '@/lib/misCocinas';
import type { DeviceStore } from '@/lib/store';
import { ES } from '@/strings';

// Her cards and her kitchens, kept on her phone (`10.9p-v`, card wera-mx/pendientes#17; `@/lib/guardadas`).

const ANA = 'u-ana';
/** Local hours, so the suite reads the same in any zone. */
const LEIDO = new Date(2026, 11, 26, 13, 40);
const HOY = new Date(2026, 11, 26, 18, 0);
const MANANA = new Date(2026, 11, 27, 9, 0);

function memoria(): DeviceStore & { readonly datos: Map<string, string> } {
  const datos = new Map<string, string>();
  return { datos, getItem: (k) => datos.get(k) ?? null, setItem: (k, v) => void datos.set(k, v), removeItem: (k) => void datos.delete(k) };
}

function card(id: string, over: Record<string, unknown> = {}): MyCardRow {
  const [row] = myCardsFrom([
    {
      id,
      name: `Fonda ${id}`,
      colonia: 'Santa María la Ribera',
      page: { color: 'chile', logo_path: `${id}/logo.jpg` },
      stamps: 3,
      of: 8,
      reward: 'Una comida corrida',
      expiry_days: 30,
      conditions: null,
      expires_on: '2027-01-20',
      stamped_today: true,
      stamps_today: 1,
      per_day: 1,
      from_first: false,
      rewards: [],
      open: true,
      kept_until: null,
      ...over,
    },
  ]) as MyCardRow[];
  return row;
}
const PREMIO = { id: 'r-1', reward: 'Una comida corrida', won_at: '2026-12-20T20:00:00+00:00' };

const SIGUE = siguiendoFrom({
  kitchens: [
    { id: 'k-1', name: 'Fonda Doña Mari', giro: 'giro-fonda', colonia: 'Santa María la Ribera', page: { color: 'chile', logo_path: 'k-1/logo.jpg', cover_path: 'k-1/c.jpg' }, following: true, bell: true, since: '2026-11-20T20:00:00+00:00', last_day: '2026-12-26' },
    { id: 'k-2', name: 'Solo campana', giro: null, colonia: null, page: null, following: false, bell: true, since: '2026-11-20T20:00:00+00:00', last_day: null },
  ],
  gone: [{ id: 'k-3', name: 'Se fue', gone_at: '2026-12-20T20:00:00+00:00' }],
}) as Siguiendo;

describe('what is kept', () => {
  it('her cards whole, with no logo — and read back as they were the same day', () => {
    const store = memoria();
    guardarTarjetas(store, ANA, LEIDO, [card('k-1', { rewards: [PREMIO] })]);
    expect(store.datos.get(TARJETAS_GUARDADAS_KEY)).not.toMatch(/jpg/);
    const leido = leerTarjetas(store, ANA, HOY);
    expect(leido?.leidoEn).toEqual(LEIDO);
    expect(leido?.valor).toEqual([{ ...card('k-1', { rewards: [PREMIO] }), page: { color: 'chile', logo_path: null } }]);
  });

  it('⚠️ only the fields named here: a key added later to a card is never kept by accident', () => {
    const store = memoria();
    guardarTarjetas(store, ANA, LEIDO, [{ ...card('k-1'), visits: ['2026-12-01'] } as MyCardRow]);
    expect(store.datos.get(TARJETAS_GUARDADAS_KEY)).not.toMatch(/visits/);
  });

  it('of a kitchen she follows, its name, colonia, trade and colour — never when it published, the bell, a photo or one that left', () => {
    const store = memoria();
    guardarSiguiendo(store, ANA, LEIDO, SIGUE);
    const { filas } = JSON.parse(store.datos.get(SIGUIENDO_GUARDADO_KEY) as string);
    expect(filas).toEqual([{ id: 'k-1', nombre: 'Fonda Doña Mari', giro: 'giro-fonda', colonia: 'Santa María la Ribera', color: 'chile' }]);
  });

  it('nothing to keep is a key removed, never an empty list left behind', () => {
    const store = memoria();
    guardarTarjetas(store, ANA, LEIDO, [card('k-1')]);
    guardarSiguiendo(store, ANA, LEIDO, SIGUE);
    guardarTarjetas(store, ANA, LEIDO, []);
    guardarSiguiendo(store, ANA, LEIDO, { cocinas: [], seFueron: [] });
    expect(store.datos.size).toBe(0);
  });
});

describe('what is read back', () => {
  const vuelta = (over: Record<string, unknown>, ahora: Date) => {
    const store = memoria();
    guardarTarjetas(store, ANA, LEIDO, [card('k-1', over)]);
    return leerTarjetas(store, ANA, ahora)?.valor;
  };

  it('only for the login that read it; another shape, or no JSON, is nothing', () => {
    const store = memoria();
    guardarTarjetas(store, ANA, LEIDO, [card('k-1')]);
    guardarSiguiendo(store, ANA, LEIDO, SIGUE);
    for (const quien of ['u-beto', null]) {
      expect(leerTarjetas(store, quien, HOY)).toBeNull();
      expect(leerSiguiendo(store, quien)).toBeNull();
    }
    for (const crudo of ['{nope', 'null', JSON.stringify({ forma: GUARDADAS_FORMA + 1, usuario: ANA, leidoEn: LEIDO.toISOString(), filas: [] })]) {
      store.setItem(TARJETAS_GUARDADAS_KEY, crudo);
      expect(leerTarjetas(store, ANA, HOY)).toBeNull();
    }
  });

  it('⚠️ true today: her stamp of *today* is only of the day it was read', () => {
    expect(vuelta({}, HOY)?.[0]).toMatchObject({ stamped_today: true, stamps_today: 1 });
    expect(vuelta({}, MANANA)?.[0]).toMatchObject({ stamps: 3, stamped_today: false, stamps_today: 0 });
  });

  it('⚠️ past her card’s last day, no stamps — her prizes stay; with none, no card', () => {
    expect(vuelta({ expires_on: '2026-12-26' }, HOY)?.[0].stamps).toBe(3);
    expect(vuelta({ expires_on: '2026-12-26' }, MANANA)).toEqual([]);
    expect(vuelta({ expires_on: '2026-12-26', rewards: [PREMIO] }, MANANA)?.[0]).toMatchObject({ stamps: 0, expires_on: null, rewards: [PREMIO] });
  });

  it('⚠️ closed by the kitchen: until its 30 days end, then nothing — prizes included', () => {
    const cerrada = { open: false, kept_until: MANANA.toISOString(), rewards: [PREMIO] };
    expect(vuelta(cerrada, HOY)).toHaveLength(1);
    expect(vuelta(cerrada, MANANA)).toEqual([]);
  });

  it('a kitchen’s row says its colonia — never *Sin ofertas*, which the phone cannot know', () => {
    const store = memoria();
    guardarSiguiendo(store, ANA, LEIDO, SIGUE);
    const { filas, seFueron } = misCocinasDe(leerSiguiendo(store, ANA)?.valor, HOY);
    expect(filas.map((f) => [f.seguida.nombre, f.seguida.pagina.color, f.publicoHoy, detalleDe(f, true)])).toEqual([
      ['Fonda Doña Mari', 'chile', false, 'Santa María la Ribera'],
    ]);
    expect(seFueron).toEqual([]);
    const sinColonia = { ...filas[0], seguida: { ...filas[0].seguida, colonia: null } };
    expect(detalleDe(sinColonia, true)).toBe('');
    expect(detalleDe(sinColonia)).toBe(ES.misCocinas.sinOfertas);
  });

  it('*Cerrar sesión* forgets both', () => {
    const store = memoria();
    guardarTarjetas(store, ANA, LEIDO, [card('k-1')]);
    guardarSiguiendo(store, ANA, LEIDO, SIGUE);
    olvidarGuardadas(store);
    expect(store.datos.size).toBe(0);
  });
});

describe('which one a screen draws', () => {
  const nada = { data: undefined, dataUpdatedAt: 0, fallo: false };
  const copia = () => ({ leidoEn: LEIDO, valor: 'copia' });

  it('⚠️ this run’s read always wins; the phone’s copy only with no signal, or once the read failed', () => {
    expect(vistaGuardada({ data: 'leida', dataUpdatedAt: HOY.getTime(), fallo: true }, true, copia)).toEqual({ valor: 'leida', leidoEn: HOY, delTelefono: false });
    expect(vistaGuardada<string>(nada, false, copia)).toBeNull();
    expect(vistaGuardada<string>(nada, true, copia)).toEqual({ valor: 'copia', leidoEn: LEIDO, delTelefono: true });
    expect(vistaGuardada<string>({ ...nada, fallo: true }, false, copia)?.delTelefono).toBe(true);
    expect(vistaGuardada<string>(nada, true, () => null)).toBeNull();
  });

  it('⚠️ a failed read asked again is still a failed one, until it lands', () => {
    expect(falloAlguna({ failureCount: 0, errorUpdateCount: 1 })).toBe(true);
    expect(falloAlguna({ failureCount: 1, errorUpdateCount: 0 })).toBe(true);
    expect(falloAlguna({ failureCount: 0, errorUpdateCount: 0 })).toBe(false);
  });

  it('the older of two moments is the one said', () => {
    const v = (leidoEn: Date) => ({ valor: 1, leidoEn, delTelefono: true });
    expect(masVieja(v(HOY), null, v(LEIDO))).toEqual(LEIDO);
    expect(masVieja(null, null)).toBeNull();
  });
});

describe('who writes them, who reads them', () => {
  const src = (path: string) => readFileSync(join(fileURLToPath(new URL('../src', import.meta.url)), path), 'utf8');

  it('written by each read, only while the phone still holds her login', () => {
    const hooks = src('api/hooks.ts');
    expect(hooks).toMatch(/if \(userId !== null && loginGuardado\(\) === userId\) guardarTarjetas\(/);
    expect(hooks).toMatch(/if \(userId !== null && loginGuardado\(\) === userId\) guardarSiguiendo\(/);
    expect(hooks).not.toMatch(/leerTarjetas|leerSiguiendo/);
  });

  it('⚠️ forgotten at *Cerrar sesión*, before and after the session goes, as her tickets', () => {
    const codigo = src('auth/AuthProvider.tsx');
    expect(codigo.match(/olvidarBoletos\(deviceStore\(\)\);\s*olvidarGuardadas\(deviceStore\(\)\);/g)).toHaveLength(2);
  });

  it('⚠️ nothing that acts on her cards or her follows reads the phone’s copy', () => {
    for (const file of ['lib/Festejos.tsx', 'ui/Seguir.tsx', 'ui/PreguntaSeguir.tsx', 'app/(vecino)/escanear.tsx', 'app/(vecino)/gano/[cocina].tsx', 'app/(vecino)/apartados.tsx']) {
      expect(src(file)).not.toMatch(/useGuardadas|guardadas/);
    }
    // *Mi código* names the prize she chose from it, and compares only this run's reads.
    expect(src('app/(vecino)/mi-codigo.tsx')).toMatch(/const data = tarjetas\.data;/);
  });
});
