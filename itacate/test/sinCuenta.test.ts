import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { cuentaDe } from '@/lib/tu';
import { entradaDe, sinDatos } from '@/auth/sinCuenta';
import { readKey, readKeyOrThrow } from '@/lib/store';
import { ES } from '@/strings';

// ============================================================================
// IN WITH NO ACCOUNT. Plan task `10.9p-ii-a`. What *Empezar*'s answer means, and who has
// no data. The walls themselves are the database's (`supabase/tests/0110_…`).
// ============================================================================

describe('a login with no data', () => {
  it('is the one the library says is anonymous, and no other', () => {
    expect(sinDatos({ is_anonymous: true })).toBe(true);
    expect(sinDatos({ is_anonymous: false })).toBe(false);
    // A session stored before this build, and none.
    expect(sinDatos({})).toBe(false);
    expect(sinDatos(null)).toBe(false);
    expect(sinDatos(undefined)).toBe(false);
  });

  it('has no account row of its own on *Tú*: no name, no address, no way she signs in', () => {
    expect(cuentaDe({ email: '', user_metadata: {}, app_metadata: {} })).toEqual({ titulo: null, detalle: null });
  });
});

describe('what *Empezar* did', () => {
  it('no error: she is in', () => {
    expect(entradaDe(null)).toEqual({ kind: 'dentro' });
  });

  it('switched off, or too many from her carrier’s address: *Crear cuenta*, never a closed door', () => {
    for (const code of ['anonymous_provider_disabled', 'signup_disabled', 'over_request_rate_limit']) {
      expect(entradaDe({ code, message: 'x' }), code).toEqual({ kind: 'crear' });
    }
  });

  it('no signal, or anything else, is a sentence and stays there', () => {
    expect(entradaDe({ name: 'AuthRetryableFetchError', message: 'x' })).toEqual({ kind: 'problema', mensaje: ES.auth.errors.offline });
    expect(entradaDe(new TypeError('Network request failed'))).toEqual({ kind: 'problema', mensaje: ES.auth.errors.offline });
    expect(entradaDe({ code: 'unexpected_failure' })).toEqual({ kind: 'problema', mensaje: ES.auth.errors.unknown });
  });
});

describe('the provider', () => {
  const provider = readFileSync(new URL('../src/auth/AuthProvider.tsx', import.meta.url), 'utf8').replace(/^\s*\/\/.*$/gm, '');

  it('never starts a new login over one this phone still holds — with no data it could not be signed into again', () => {
    const empezar = provider.slice(provider.indexOf('const empezar = useCallback'), provider.indexOf('const signIn = useCallback'));
    expect(empezar).toMatch(/const guardado = heldSession\(readKeyOrThrow\(deviceStore\(\), SESSION_KEY\)\);\s*if \(guardado !== null\) \{\s*setSession\(guardado\);\s*return \{ kind: 'dentro' \};/);
    expect(empezar.indexOf('guardado !== null')).toBeLessThan(empezar.indexOf('signInAnonymously()'));
    expect(empezar.indexOf('signInAnonymously()')).toBeGreaterThan(0);
  });

  it('a store that cannot be read is not a store with nothing in it: she is told, and nothing new is started', () => {
    const rota = { getItem: () => { throw new Error('database is locked'); }, setItem: () => {}, removeItem: () => {} };
    expect(readKey(rota, 'k')).toBeNull();
    expect(() => readKeyOrThrow(rota, 'k')).toThrow('database is locked');
    expect(readKeyOrThrow({ ...rota, getItem: () => null }, 'k')).toBeNull();
    const empezar = provider.slice(provider.indexOf('const empezar = useCallback'), provider.indexOf('const signIn = useCallback'));
    expect(empezar.indexOf('try {')).toBeLessThan(empezar.indexOf('readKeyOrThrow('));
    expect(empezar).toMatch(/catch \(thrown\) \{\s*return entradaDe\(thrown\);/);
    expect(entradaDe(new Error('database is locked'))).toEqual({ kind: 'problema', mensaje: ES.auth.errors.unknown });
  });
});
