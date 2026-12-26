import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { JOIN_MY_ACCOUNT, MAKE_JOIN_TOKEN, joinArgs, juntoAlgo, tokenFrom, unionFrom, type Union } from '@/api/cuenta';
import { parseOAuthReturn } from '@/auth/oauth';
import { guardadoDe, nombrePorEscribir } from '@/auth/sinCuenta';
import { festejados, marcarFestejados } from '@/lib/festejado';
import { alVolver, modoDe, resumenDe, trasDe } from '@/lib/guardar';
import type { DeviceStore } from '@/lib/store';
import { formasDe } from '@/lib/tu';
import { UNION_KEY, apuntarPendiente, guardarPendiente, leerPendiente, olvidarPendiente, pasarFestejos, porJuntar, unaVez } from '@/lib/union';
import { ES } from '@/strings';

// ============================================================================
// SAVING HER ACCOUNT, AND JOINING IT INTO THE ONE SHE HAD. Plan task `10.9p-ii-b`
// (wera-mx/pendientes#14). What each answer means, what the phone keeps between the two calls,
// and that the app never leaves a login with no data behind without its token. What the join moves
// is the database's (`supabase/tests/0110_…`).
// ============================================================================

const leer = (path: string) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');
const code = (path: string) => leer(path).replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
const SQL = readFileSync(new URL('../../supabase/migrations/0110_accounts_with_no_data.sql', import.meta.url), 'utf8');

function memoria(): DeviceStore {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
}
const UNO = '11111111-1111-4111-8111-111111111111';
const DOS = '22222222-2222-4222-8222-222222222222';
const PREMIO = '33333333-3333-4333-8333-333333333333';
const TOKEN = 'ab'.repeat(32);

describe('what saving answered', () => {
  it('no error: saved, on the same login', () => {
    expect(guardadoDe(null, 'x')).toEqual({ kind: 'guardada' });
  });

  it('that Google, Apple or address has an account: she is shown the way to it', () => {
    for (const c of ['identity_already_exists', 'email_exists', 'user_already_exists']) {
      expect(guardadoDe({ code: c }, 'x'), c).toEqual({ kind: 'yaTiene' });
    }
    expect(ES.guardar.yaTiene).toContain(`«${ES.guardar.tengo}»`);
  });

  it('a refusal this app has a sentence for says it; any other, the sentence of the button she tapped', () => {
    expect(guardadoDe(new TypeError('Network request failed'), 'x')).toEqual({ kind: 'problema', mensaje: ES.auth.errors.offline });
    expect(guardadoDe({ code: 'weak_password' }, 'x')).toEqual({ kind: 'problema', mensaje: ES.auth.errors.passwordShort });
    expect(guardadoDe({ code: 'manual_linking_disabled' }, 'x')).toEqual({ kind: 'problema', mensaje: 'x' });
    expect(guardadoDe({}, 'x')).toEqual({ kind: 'problema', mensaje: 'x' });
  });

  it('Google’s refusal comes back in the address, with the server’s code', () => {
    // As the local auth server wrote it, 2026-12-26.
    expect(
      parseOAuthReturn('mx.wera.vecino://auth/callback?error=server_error&error_code=identity_already_exists&error_description=Identity+is+already+linked+to+another+user#error=server_error'),
    ).toEqual({ kind: 'failed', detail: 'Identity is already linked to another user', codigo: 'identity_already_exists' });
  });
});

describe('the name a kitchen reads', () => {
  it('a link leaves it on the identity: it is written on the login', () => {
    expect(nombrePorEscribir({ user_metadata: { email_verified: true }, identities: [{ identity_data: { full_name: ' Ana  Ejemplo ' } }] })).toBe('Ana Ejemplo');
    expect(nombrePorEscribir({ user_metadata: {}, identities: [{ identity_data: {} }, { identity_data: { name: 'Ana' } }] })).toBe('Ana');
  });

  it('one already there wins, and with none anywhere nothing is written', () => {
    expect(nombrePorEscribir({ user_metadata: { full_name: 'Ana Uno' }, identities: [{ identity_data: { full_name: 'Otra' } }] })).toBeNull();
    expect(nombrePorEscribir({ user_metadata: {}, identities: [] })).toBeNull();
    expect(nombrePorEscribir(null)).toBeNull();
  });

  it('*Tú* says how she signs in, for an address written on a login that had none', () => {
    expect(formasDe({ app_metadata: {}, identities: [{ provider: 'email' }] })).toEqual(['correo']);
    expect(formasDe({ app_metadata: { providers: ['google'] }, identities: [{ provider: 'google' }] })).toEqual(['google']);
  });
});

describe('the join — `0110`', () => {
  it('asks the two functions it grants, by their argument', () => {
    expect(SQL).toContain(`create function public.${MAKE_JOIN_TOKEN}()`);
    expect(SQL).toContain(`create function public.${JOIN_MY_ACCOUNT}(p_token text)`);
    expect(joinArgs('t')).toEqual({ p_token: 't' });
  });

  it('reads its token and its answer, by the keys the database writes', () => {
    expect(tokenFrom({ token: TOKEN, expires_at: 'x' })).toBe(TOKEN);
    expect(tokenFrom({ token: '' })).toBeNull();
    expect(tokenFrom(null)).toBeNull();
    expect(SQL).toContain("jsonb_build_object('token', v_token, 'expires_at', v_expires)");
    expect(SQL).toContain("jsonb_build_object('kitchens', v_kitchens, 'stamps', v_stamps, 'won', v_won, 'prizes', v_prizes)");
    expect(SQL).toContain("jsonb_build_object('result', 'juntada', 'follows', v_follows)");
    for (const result of ['no_valido', 'ya_guardada']) {
      expect(SQL).toContain(`jsonb_build_object('result', '${result}')`);
      expect(unionFrom({ result })).toMatchObject({ result, stamps: 0, prizes: 0 });
    }
    expect(unionFrom({ result: 'otra' })).toBeNull();
    expect(unionFrom([])).toBeNull();
  });

  const union = (de: Partial<Union>): Union => ({ result: 'juntada', kitchens: 0, stamps: 0, won: 0, prizes: 0, follows: 0, ...de });

  it('says what it did, one sentence each, and nothing at all when the phone had nothing', () => {
    expect(juntoAlgo(union({ prizes: 2 }))).toBe(false);
    expect(juntoAlgo(union({ follows: 1 }))).toBe(true);
    expect(juntoAlgo({ ...union({ kitchens: 1 }), result: 'no_valido' })).toBe(false);
    expect(resumenDe(union({ kitchens: 1, stamps: 3, won: 1, prizes: 2, follows: 1 }))).toEqual([
      'Sumamos 3 sellos a tus tarjetas.',
      'Completaste una tarjeta y ganaste 1 premio.',
      'Tienes 2 premios por cobrar.',
      'Las cocinas que sigues se juntaron.',
      'Ahora todo está en una sola cuenta.',
    ]);
    expect(resumenDe(union({ kitchens: 1, stamps: 1 }))[0]).toBe('Sumamos 1 sello a tus tarjetas.');
  });
});

describe('the token, kept on the phone until the database answers', () => {
  it('is asked about only by another login that has data', () => {
    const store = memoria();
    guardarPendiente(store, { token: TOKEN, de: UNO, a: null });
    expect(porJuntar(store, UNO, true)).toBeNull();
    expect(porJuntar(store, UNO, false)).toBeNull();
    expect(porJuntar(store, null, false)).toBeNull();
    expect(porJuntar(store, DOS, true)).toBeNull();
    expect(porJuntar(store, DOS, false)?.token).toBe(TOKEN);
    olvidarPendiente(store);
    expect(leerPendiente(store)).toBeNull();
  });

  it('is written down as hers at the first open after she signs in, with or without signal', () => {
    const store = memoria();
    guardarPendiente(store, { token: TOKEN, de: UNO, a: null });
    // The login it was made for, and one with no data, write nothing on it.
    expect(apuntarPendiente(store, UNO, true)).toBeNull();
    expect(apuntarPendiente(store, 'otra-vacia', true)).toBeNull();
    expect(leerPendiente(store)?.a).toBeNull();
    expect(apuntarPendiente(store, DOS, false)).toEqual({ token: TOKEN, de: UNO, a: DOS });
    expect(leerPendiente(store)?.a).toBe(DOS);
    expect(apuntarPendiente(store, 'tercera', false)).toBeNull();
    expect(leerPendiente(store)?.a).toBe(DOS);
    expect(code('api/hooks.ts')).toMatch(/apuntarPendiente\(deviceStore\(\), usuario, vacia\);\s*if \(!puede/);
  });

  it('once her account is known, nobody else on this phone gets what was hers', () => {
    const store = memoria();
    guardarPendiente(store, { token: TOKEN, de: UNO, a: DOS });
    expect(porJuntar(store, DOS, false)?.a).toBe(DOS);
    expect(porJuntar(store, PREMIO, false)).toBeNull();
  });

  it('what the phone cannot read is none', () => {
    const store = memoria();
    for (const raw of ['no', 'null', '{}', '{"token":1,"de":"x"}']) {
      store.setItem(UNION_KEY, raw);
      expect(leerPendiente(store), raw).toBeNull();
    }
  });

  it('a prize celebrated before the join is not celebrated again after it', () => {
    const store = memoria();
    marcarFestejados(store, UNO, [PREMIO]);
    pasarFestejos(store, UNO, DOS);
    expect(festejados(store, DOS)?.has(PREMIO)).toBe(true);
    pasarFestejos(store, PREMIO, UNO);
    expect(festejados(store, UNO)?.size).toBe(1);
  });
});

describe('back at the dish she was reserving', () => {
  it('opens *Apartar* again only once it is saved, and only if the plate can still be hers', () => {
    expect(alVolver(true, false, 'apartar')).toBe('abre');
    expect(alVolver(true, false, 'cargando')).toBe('espera');
    for (const pie of ['yaLoApartaste', 'limite', 'calificacion', 'sinHoras', 'falla', null]) expect(alVolver(true, false, pie)).toBe('deja');
    expect(alVolver(true, true, 'apartar')).toBe('deja');
    expect(alVolver(false, false, 'apartar')).toBe('deja');
  });

  it('the route’s words, anything else read as *Tú*’s form', () => {
    expect([trasDe('apartar'), trasDe('premio'), trasDe('x'), trasDe('')]).toEqual(['apartar', 'premio', 'tu', 'tu']);
    expect([modoDe('entrar'), modoDe('listo'), modoDe('sinjuntar'), modoDe('x')]).toEqual(['entrar', 'listo', 'sinjuntar', 'correo']);
  });
});

describe('the wiring', () => {
  it('saving links or writes on the login she has, never signs into another', () => {
    const provider = code('auth/AuthProvider.tsx');
    const guardar = provider.slice(provider.indexOf('const guardarConGoogle ='), provider.indexOf('const askAppleAgain ='));
    expect(guardar).toMatch(/linkIdentity\(\{ provider: 'google', options \}\)/);
    expect(guardar).toMatch(/linkIdentity\(\{\s*provider: APPLE_PROVIDER,\s*token: asked\.identityToken,\s*nonce: rawNonce/);
    expect(guardar).toMatch(/updateUser\(\{\s*email: checked\.email/);
    expect(guardar).not.toMatch(/signIn(With|Anon)|signUp\(|signOut/);
    expect(guardar).toMatch(/escribirNombre\(nombrePorEscribir\(viaje\.user\)\)/);
  });

  it('*Ya tengo cuenta* keeps the token on the phone before she signs in, and signs nobody in without it', () => {
    const hooks = code('api/hooks.ts');
    const entrar = hooks.slice(hooks.indexOf('export function useEntrarConLoMio'), hooks.indexOf('export function useJuntarPendiente'));
    const pasos = ['await makeJoinToken()', 'guardarPendiente(store, { token, de, a: null })', 'await entrar()', 'loginGuardado()', 'await juntar('];
    const lugares = pasos.map((paso) => entrar.indexOf(paso));
    expect(lugares.every((at) => at > 0)).toBe(true);
    expect([...lugares].sort((a, b) => a - b)).toEqual(lugares);
    expect(entrar).toMatch(/catch \(thrown\) \{\s*(?:if \([^\n]*await releer\(\)\)\) return \{ kind: 'guardada' \};\s*)return \{ kind: 'problema', mensaje: apiErrorMessage\(thrown\) \};/);
    // The screen that signs her in with something on this phone goes through it, every way.
    const pantalla = code('app/(vecino)/guardar.tsx');
    expect(pantalla.match(/void entrar\(|\? entrar\(/g)).toHaveLength(4);
    expect(pantalla).toMatch(/await entrarConLoMio\(como\)/);
    expect(code('app/(vecino)/(tabs)/_layout.tsx')).toContain('<JuntarPendiente />');
  });

  it('reserving asks her to save first, in the same sheet, before her yes', () => {
    expect(code('ui/HojaApartar.tsx')).toMatch(/listo !== null \? 'listo' : sinGuardar \? 'guardar' : posicion\?\.siDesde === null/);
  });

  it('with no signal there is a sentence and no button', () => {
    const opciones = code('ui/OpcionesDeGuardar.tsx');
    expect(opciones.indexOf('if (senal === false)')).toBeGreaterThan(0);
    expect(opciones.indexOf('if (senal === false)')).toBeLessThan(opciones.indexOf('<Proveedores'));
    expect(ES.guardar.sinSenal).toBe('Sin señal no se puede guardar. La guardas cuando vuelva.');
  });

  it('Android’s second delivery of Google’s redirect goes back to where she tapped', () => {
    expect(code('app/auth/callback.tsx')).toMatch(/if \(router\.canGoBack\(\)\) router\.back\(\);\s*else router\.replace\('\/'\)/);
  });
});

describe('one ask per token at a time', () => {
  it('her screen and the one that retries share the answer, and the server hears one call', async () => {
    let veces = 0;
    let contesta: (v: string) => void = () => {};
    const pedir = () => {
      veces += 1;
      return new Promise<string>((r) => (contesta = r));
    };
    const dos = [unaVez(TOKEN, pedir), unaVez(TOKEN, pedir)];
    contesta('juntada');
    expect(await Promise.all(dos)).toEqual(['juntada', 'juntada']);
    expect(veces).toBe(1);
  });

  it('one that failed is asked again', async () => {
    await expect(unaVez(TOKEN, () => Promise.reject(new Error('sin señal')))).rejects.toThrow('sin señal');
    await expect(unaVez(TOKEN, () => Promise.resolve('juntada'))).resolves.toBe('juntada');
  });
});

describe('⚠️ back late, or on a phone that would not keep it', () => {
  it('the token lasts as long as the login it opens can go unused', () => {
    expect(SQL).toMatch(/expires_at timestamptz not null default now\(\) \+ interval '90 days'/);
    expect(SQL).toMatch(/v_line timestamptz := p_now - interval '90 days'/);
  });

  it('a phone that could not write it says so, and she is not taken out of her login', () => {
    const lleno: DeviceStore = { getItem: () => null, setItem: () => { throw new Error('disk full'); }, removeItem: () => {} };
    expect(guardarPendiente(lleno, { token: TOKEN, de: UNO, a: null })).toBe(false);
    expect(guardarPendiente(memoria(), { token: TOKEN, de: UNO, a: null })).toBe(true);
    const hooks = code('api/hooks.ts');
    expect(hooks).toMatch(/if \(!guardarPendiente\([^)]*\)\) return \{ kind: 'problema'[^\n]*\n\s*const mensaje = await entrar\(\);/);
  });

  it('only her own login still in forgets the token; one that could not be read keeps it', () => {
    const hooks = code('api/hooks.ts');
    expect(hooks).toMatch(/if \(usuario === de\) \{\s*olvidarPendiente\(store\);/);
    expect(hooks).toMatch(/if \(usuario === null\) return mensaje === null \? \{ kind: 'porJuntar' \}/);
  });

  it('a no is said: on the screen that asked, or on its own when the app asked', () => {
    expect(code('api/hooks.ts')).toMatch(/if \(union\.result === 'no_valido'\) return \{ kind: 'sinJuntar' \};/);
    expect(code('lib/JuntarPendiente.tsx')).toMatch(/params: \{ modo: 'sinjuntar' \}/);
    expect(ES.guardar.sinJuntar.detalle).toBe('No pudimos juntar los sellos que tenías en este teléfono.');
  });
});
