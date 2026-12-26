import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { MY_WALL, pideFrom } from '@/api/cuenta';
import { MURO_KEY, faseDe, guardarPide, leerPide, pasaElMuro } from '@/lib/muro';
import { anotarIntento, falloLaRed } from '@/lib/sinRed';
import type { DeviceStore } from '@/lib/store';
import { ES } from '@/strings';

// ============================================================================
// THE COUNTDOWN AND THE WALL. Plan task `10.9p-iii` (wera-mx/pendientes#15): which day says what, what the
// wall leaves alone, and that a phone which knows no day stops nobody.
// ============================================================================

const code = (path: string) =>
  readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8').replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
const SQL = readFileSync(new URL('../../supabase/migrations/0110_accounts_with_no_data.sql', import.meta.url), 'utf8');
const EMPEZO = Date.parse('2027-01-10T18:00:00Z');
const PIDE = '2027-01-17T18:00:00+00:00';
const alDia = (dias: number) => new Date(EMPEZO + dias * 86_400_000);
const UNO = '11111111-1111-4111-8111-111111111111';
const DOS = '22222222-2222-4222-8222-222222222222';

function memoria(): DeviceStore {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
}

describe('which day says what', () => {
  it('days 0 to 3: nothing over her screens', () => {
    for (const dia of [0, 1, 2, 3, 3.99]) expect(faseDe(PIDE, alDia(dia))).toEqual({ kind: 'nada' });
  });

  it('days 4, 5 and 6: the band, counting down', () => {
    expect(faseDe(PIDE, alDia(4))).toEqual({ kind: 'banda', dias: 3 });
    expect(faseDe(PIDE, alDia(5.5))).toEqual({ kind: 'banda', dias: 2 });
    expect(faseDe(PIDE, alDia(6))).toEqual({ kind: 'banda', dias: 1 });
    expect(faseDe(PIDE, alDia(6.999))).toEqual({ kind: 'banda', dias: 1 });
  });

  it('day 7: the wall, and from then on', () => {
    expect(faseDe(PIDE, alDia(7))).toEqual({ kind: 'muro' });
    expect(faseDe(PIDE, alDia(40))).toEqual({ kind: 'muro' });
  });

  it('⚠️ no day known, or one nobody can read: nobody is stopped', () => {
    expect(faseDe(null, alDia(40))).toEqual({ kind: 'nada' });
    expect(faseDe('ayer', alDia(40))).toEqual({ kind: 'nada' });
  });

  it('its words, one day in the singular', () => {
    expect(ES.muro.banda(3)).toBe('Te quedan 3 días para guardar tu cuenta');
    expect(ES.muro.banda(1)).toBe('Te queda 1 día para guardar tu cuenta');
  });
});

describe('what the wall leaves alone', () => {
  it('saving, and the way back from Google — never another screen', () => {
    expect(pasaElMuro('/guardar', false)).toBe(true);
    expect(pasaElMuro('/auth/callback', false)).toBe(true);
    for (const otra of ['/', '/tu', '/mis-cocinas', '/cocina/x', '/escanear', '/premios/x', '/guardar/x']) {
      expect(pasaElMuro(otra, false)).toBe(false);
      expect(pasaElMuro(otra, true)).toBe(false);
    }
  });

  it('⚠️ her code, only while there is no signal', () => {
    expect(pasaElMuro('/mi-codigo', true)).toBe(true);
    expect(pasaElMuro('/mi-codigo', false)).toBe(false);
  });

  it('⚠️ or after trying to save on a network that did not answer, until something else does', () => {
    expect(falloLaRed()).toBe(false);
    anotarIntento(ES.auth.errors.offline);
    expect(falloLaRed()).toBe(true);
    anotarIntento(ES.guardar.yaTiene);
    expect(falloLaRed()).toBe(false);
    anotarIntento(ES.api.errors.offline);
    expect(falloLaRed()).toBe(true);
    anotarIntento(ES.auth.errors.badCredentials);
    expect(falloLaRed()).toBe(false);
    expect(code('ui/Muro.tsx')).toMatch(/const sinSenal = useSenal\(\) === false \|\| noContesto;/);
    for (const donde of ['ui/OpcionesDeGuardar.tsx', 'app/(vecino)/guardar.tsx']) {
      expect(code(donde), donde).toMatch(/if \(problema !== null\) anotarIntento\(problema\);/);
    }
  });

  it('⚠️ her account can be deleted from the wall', () => {
    expect(code('ui/Muro.tsx')).toMatch(/<Salidas \/>\s*<\/ScrollView>/);
    // With large text it scrolls, and what scrolls ends below the clock.
    expect(code('ui/Muro.tsx')).toMatch(/styles\.muro, \{ paddingTop: insets\.top \}\]\} accessibilityViewIsModal>\s*<ScrollView/);
  });
});

describe('the day, as the database says it and the phone keeps it', () => {
  it('reads my_wall: a day while nothing is saved, none once it is', () => {
    expect(SQL).toContain(`create function public.${MY_WALL}()`);
    for (const clave of ["'saved'", "'asks_at'"]) expect(SQL).toContain(clave);
    expect(pideFrom({ saved: false, days: 7, since: PIDE, asks_at: PIDE })).toBe(PIDE);
    expect(pideFrom({ saved: true, days: 7, since: null, asks_at: null })).toBeNull();
    for (const raro of [null, [], {}, { saved: false }, { saved: false, asks_at: 'pronto' }]) expect(pideFrom(raro)).toBeUndefined();
  });

  it('kept for the login it was said to, gone once she has saved', () => {
    const store = memoria();
    guardarPide(store, UNO, PIDE);
    expect(leerPide(store, UNO)).toBe(PIDE);
    expect(leerPide(store, DOS)).toBeNull();
    guardarPide(store, UNO, null);
    expect(store.getItem(MURO_KEY)).toBeNull();
    store.setItem(MURO_KEY, '{');
    expect(leerPide(store, UNO)).toBeNull();
    expect(leerPide(undefined, UNO)).toBeNull();
  });
});

describe('where it is drawn', () => {
  it('⚠️ around the whole stack, so no link or notification goes past it', () => {
    expect(code('app/_layout.tsx')).toMatch(/<ConMuro>\s*<Stack screenOptions=\{\{ headerShown: false \}\} \/>\s*<\/ConMuro>/);
  });

  it('the band on Mis cocinas and Tú', () => {
    for (const tab of ['mis-cocinas', 'tu']) expect(code(`app/(vecino)/(tabs)/${tab}.tsx`)).toMatch(/<\/Cabeza>\s*<BandaGuardar \/>/);
  });

  it('⚠️ a prize won behind the wall waits for her', () => {
    expect(code('lib/Festejos.tsx')).toMatch(/\|\| conMuro;/);
  });

  it('⚠️ no notification is scheduled for it: that one is for the product analyst to rule', () => {
    for (const path of ['lib/muro.ts', 'ui/Muro.tsx', 'ui/BandaGuardar.tsx']) expect(code(path)).not.toMatch(/notifications/i);
  });
});
