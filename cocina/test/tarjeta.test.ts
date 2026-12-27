import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import {
  AL_DIA_MAX,
  CARD_OF_CODE,
  CLOSE_CARD,
  CONDICION_MAX,
  DIAS_AL_CERRAR,
  DIAS_MAX,
  DIAS_MIN,
  GIVE_REWARD,
  GIVE_STAMP,
  KITCHEN_CARD,
  PREMIO_MAX,
  REGISTER_KITCHEN_KEY,
  RESULTADOS,
  SELLOS_MAX,
  SELLOS_MIN,
  SET_CARD_TERMS,
  SIN_LIMITE,
  TARJETA_KEY,
  cardFrom,
  codeArgs,
  diasValidos,
  keyFrom,
  kitchenArgs,
  kitchenCardFrom,
  rewardArgs,
  stampArgs,
  tarjetaKey,
  termsArgs,
} from '@/api/tarjeta';
import { PLAZOS } from '@/lib/tarjeta';

// ============================================================================
// THE LOYALTY CARD, AS WERA COCINA ASKS FOR IT. Plan task `10.9e-i`, on `0085`.
//
// ⚠️ WHAT ONLY A REAL POSTGREST CAN SAY — that each name and argument is one the database answers,
// and every key of every answer — is `docs/checks/10.9e-i-card-contract.sh`'s. Here: each name and
// its arguments are in the migration's own TEXT (whichever defines the function last), who may call
// each, the bounds, every result the database writes, and what the app does with an answer.
// ============================================================================

const MIGRATIONS = fileURLToPath(new URL('../../supabase/migrations', import.meta.url));

/** The text of the last migration that defines `fn`, its whitespace folded. */
function ultimaQueDefine(fn: string): { readonly file: string; readonly body: string } {
  const files = readdirSync(MIGRATIONS).filter((f) => f.endsWith('.sql')).sort();
  const pattern = new RegExp(`create (or replace )?function public\\.${fn}\\(`, 'i');
  const hits = files.filter((f) => pattern.test(readFileSync(join(MIGRATIONS, f), 'utf8')));
  if (hits.length === 0) throw new Error(`no migration defines ${fn}`);
  const file = hits[hits.length - 1];
  const text = readFileSync(join(MIGRATIONS, file), 'utf8');
  const start = text.search(pattern);
  const end = text.indexOf('$$;', text.indexOf('$$', start) + 2);
  return { file, body: text.slice(start, end).replace(/\s+/g, ' ') };
}

/**
 * Where each function is defined last: `0085`, but `set_card_terms` — re-made by `0089` (`10.9k`) with its signature, by
 * `0099` (`10.9m`) with a fifth argument and by `0107` (`10.9o`) with two more, each defaulted — `kitchen_card`, re-made by
 * `0099` and `0107` with what its terms say, and `give_stamp`, by `0107` with how many and the give's own id.
 * `0121` made `set_card_terms` and `close_card` again, with who the owner lets.
 */
const DEFINIDA_EN: Readonly<Record<string, string>> = { [SET_CARD_TERMS]: '0121_', [CLOSE_CARD]: '0121_', [KITCHEN_CARD]: '0107_', [GIVE_STAMP]: '0107_' };

/** The last `card_terms_expiry` check a migration sets, its whitespace folded. */
function ultimoCheckDeDias(): string {
  const files = readdirSync(MIGRATIONS).filter((f) => f.endsWith('.sql')).sort();
  const checks = files
    .map((f) => readFileSync(join(MIGRATIONS, f), 'utf8').replace(/\s+/g, ' '))
    .flatMap((text) => [...text.matchAll(/constraint card_terms_expiry check \(([^;]*?)\)(?:,|;| \))/g)].map((m) => m[1]));
  if (checks.length === 0) throw new Error('no migration sets card_terms_expiry');
  return checks[checks.length - 1];
}

describe('the names and their arguments, held to `0085` (and `0089`, `0099`, `0107`)', () => {
  const cases: Array<[string, RegExp, string[]]> = [
    [
      SET_CARD_TERMS,
      /set_card_terms\( p_workspace_id uuid, p_reward text, p_stamps integer, p_expiry_days integer, p_conditions text default null, p_per_day integer default null, p_from_first boolean default null \) returns jsonb/,
      Object.keys(termsArgs('k', 'r', 8, 30, null, null, null)),
    ],
    [CLOSE_CARD, /close_card\(p_workspace_id uuid\) returns jsonb/, Object.keys(kitchenArgs('k'))],
    [KITCHEN_CARD, /kitchen_card\(p_workspace_id uuid\) returns jsonb/, Object.keys(kitchenArgs('k'))],
    [REGISTER_KITCHEN_KEY, /register_kitchen_key\(p_workspace_id uuid\) returns jsonb/, Object.keys(kitchenArgs('k'))],
    [
      CARD_OF_CODE,
      /card_of_code\( p_workspace_id uuid, p_code text, p_key uuid default null \) returns jsonb/,
      Object.keys(codeArgs('k', '123456', null)),
    ],
    [
      GIVE_STAMP,
      /give_stamp\( p_workspace_id uuid, p_code text, p_key uuid default null, p_at timestamptz default null, p_stamps integer default 1, p_give uuid default null \) returns jsonb/,
      Object.keys(stampArgs('k', '123456', null, null, null)),
    ],
    [
      GIVE_REWARD,
      /give_reward\( p_workspace_id uuid, p_code text, p_reward_id uuid, p_key uuid default null, p_at timestamptz default null \) returns jsonb/,
      Object.keys(rewardArgs('k', '123456', 'r', null, null)),
    ],
  ];

  for (const [name, signature, args] of cases) {
    it(`${name}: its signature, and the app sends exactly its arguments by the names PostgREST matches on`, () => {
      const { file, body } = ultimaQueDefine(name);
      expect(file.startsWith(DEFINIDA_EN[name] ?? '0085_'), file).toBe(true);
      expect(body).toMatch(signature);
      const declared = [...body.slice(0, body.indexOf(') returns')).matchAll(/\b(p_[a-z_]+) /g)].map((m) => m[1]);
      // ⚠️ `10.9o`: how many stamps is never sent — a stamp is a scan (the owner, 2026-12-12); the database's default is one.
      expect(args).toEqual(name === GIVE_STAMP ? declared.filter((a) => a !== 'p_stamps') : declared);
    });
  }
});

describe('who may call each (G18), held to `0085`', () => {
  it('the terms and closing are the owner’s', () => {
    for (const fn of [SET_CARD_TERMS, CLOSE_CARD]) {
      // The owner; since `0121` her manager too, once the owner lets her (`servicio.runs`, off with the team).
      expect(ultimaQueDefine(fn).body).toContain("not servicio.runs(p_workspace_id, 'promociones')");
    }
  });

  it('reading the card, a phone’s key, a scan, a stamp and a reward: any member — her helper too', () => {
    for (const fn of [KITCHEN_CARD, REGISTER_KITCHEN_KEY, CARD_OF_CODE, GIVE_STAMP, GIVE_REWARD]) {
      const { body } = ultimaQueDefine(fn);
      expect(body, fn).toContain('p_workspace_id not in (select public.my_workspaces())');
      expect(body, fn).not.toContain('has_role');
    }
  });

  it('a stamp or a reward from the kitchen records who gave it (G19)', () => {
    expect(ultimaQueDefine(GIVE_STAMP).body).toContain(
      "servicio.give_card_stamps(p_workspace_id, v_her, v_at, v_user, 'su_codigo', null, p_stamps, p_give)",
    );
    expect(ultimaQueDefine(GIVE_REWARD).body).toContain(
      "set claimed_at = v_at, claimed_by = v_user, claimed_via = 'su_codigo'",
    );
  });
});

describe('the bounds and the results, held to `0085`', () => {
  const sql = readFileSync(
    join(MIGRATIONS, readdirSync(MIGRATIONS).find((f) => f.startsWith('0085_')) as string),
    'utf8',
  ).replace(/\s+/g, ' ');

  it('a reward of 1 to 60 characters, 4 to 12 stamps; Nunca or 14 to 365 days, the chips 2 semanas, 1 mes, 2 meses and 3 meses (G7, G15, G34; `0089`, `10.9k`)', () => {
    expect(PREMIO_MAX).toBe(60);
    expect([SELLOS_MIN, SELLOS_MAX]).toEqual([4, 12]);
    expect([DIAS_MIN, DIAS_MAX]).toEqual([14, 365]);
    expect([...PLAZOS]).toEqual([0, 14, 21, 30, 60, 90, 120, 150, 180, 365]);
    const terms = ultimaQueDefine(SET_CARD_TERMS).body;
    expect(terms).toContain('char_length(v_reward) not between 1 and 60');
    expect(terms).toContain('p_stamps not between 4 and 12');
    expect(terms).toContain(`(p_expiry_days <> 0 and p_expiry_days not between ${DIAS_MIN} and ${DIAS_MAX})`);
    expect(ultimoCheckDeDias()).toBe(`expiry_days between ${DIAS_MIN} and ${DIAS_MAX}`);
  });

  it('the app takes the days the database takes: 0, every chip, 14 to 365 whole — never 13, 366, a fraction or a sign (`10.9k`)', () => {
    for (const d of [...PLAZOS, 15, 45]) expect(diasValidos(d), String(d)).toBe(true);
    for (const d of [1, 7, 13, 366, 999, -14, 20.5, Number.NaN]) expect(diasValidos(d), String(d)).toBe(false);
    expect(termsArgs('k', 'Un taco', 8, 21, null, 4, true)).toEqual({
      p_workspace_id: 'k',
      p_reward: 'Un taco',
      p_stamps: 8,
      p_expiry_days: 21,
      p_conditions: '',
      p_per_day: 4,
      p_from_first: true,
    });
  });

  it('several stamps a day (`10.9o`, the owner’s rulings of 2026-12-12): 1 to 12 or no limit, one a scan, each scan once', () => {
    expect([AL_DIA_MAX, SIN_LIMITE]).toEqual([12, 0]);
    const terms = ultimaQueDefine(SET_CARD_TERMS).body;
    expect(terms).toContain(`p_per_day not between ${SIN_LIMITE} and ${AL_DIA_MAX}`);
    // ⚠️ How many is never sent (the owner's ruling of 2026-12-12): the database's own default is one.
    expect(stampArgs('k', '123456', 'llave', '2026-12-12T18:00:00Z', 'dada')).toEqual({
      p_workspace_id: 'k',
      p_code: '123456',
      p_key: 'llave',
      p_at: '2026-12-12T18:00:00Z',
      p_give: 'dada',
    });
  });

  it('her condition (`10.9m`): up to 60 characters, sent trimmed — none is `\'\'`, which clears it, never left out', () => {
    expect(CONDICION_MAX).toBe(60);
    const terms = ultimaQueDefine(SET_CARD_TERMS).body;
    expect(terms).toContain('char_length(btrim(p_conditions)) > 60');
    expect(terms).toContain("else nullif(btrim(p_conditions), '') end");
    expect(termsArgs('k', 'Un taco', 8, 21, '  Compra mínima de $80 ', null, null).p_conditions).toBe('Compra mínima de $80');
    expect(termsArgs('k', 'Un taco', 8, 21, null, null, null).p_conditions).toBe('');
    expect(termsArgs('k', 'Un taco', 8, 21, '   ', null, null).p_conditions).toBe('');
  });

  it('a closed card is kept 30 days for those who started it (G12)', () => {
    expect(DIAS_AL_CERRAR).toBe(30);
    expect(sql).toContain("else t.closed_at + interval '30 days' end");
  });

  it('every result the database writes for a kitchen’s scan is one this app knows', () => {
    const nuevo = readFileSync(join(MIGRATIONS, readdirSync(MIGRATIONS).find((f) => f.startsWith('0107_')) as string), 'utf8').replace(/\s+/g, ' ');
    const desde = nuevo.indexOf('create function servicio.give_card_stamps(');
    const dando = nuevo.slice(desde, nuevo.indexOf('$$;', nuevo.indexOf('$$', desde) + 2));
    const written = new Set(
      [...sql.matchAll(/jsonb_build_object\('result', '([a-z_]+)'/g)].map((m) => m[1]).concat(
        [...sql.matchAll(/return '([a-z_]+)';/g)].map((m) => m[1]),
        // `0107`'s loop says why it stopped, and what it gave, in a `case`.
        [...dando.matchAll(/v_stopped := '([a-z_]+)'|(?:then|else) '([a-z_]+)'/g)].map((m) => m[1] ?? m[2]),
      ),
    );
    written.delete('apagada'); // the trigger's alone, which answers nobody
    for (const r of ['primer', 'sello', 'gano', 'ya_hoy', 'cerrada']) expect(dando, r).toContain(`'${r}'`);
    expect(written.size).toBeGreaterThanOrEqual(10);
    for (const r of written) expect(RESULTADOS as readonly string[], r).toContain(r);
  });
});

describe('the answers read', () => {
  const card = {
    terms: { reward: 'Una comida corrida', stamps: 8, expiry_days: 30, since: '2026-11-19T17:00:00Z' },
    open: true,
    closed_at: null,
    kept_until: null,
    cards: 12,
    stamps_today: 3,
    rewards_to_give: 2,
    today: [
      { at: '2026-11-19T17:20:00Z', kind: 'sello', name: 'Ana R.', stamps: 5, of: 8, reward: null, via: 'su_codigo' },
      { at: '2026-11-19T17:10:00Z', kind: 'cobro', name: null, stamps: null, of: null, reward: 'Un agua', via: 'codigo_cocina' },
    ],
  };

  it('kitchen_card: its counts, its terms and its lines', () => {
    const read = kitchenCardFrom(card);
    expect(read?.cards).toBe(12);
    expect(read?.terms?.expiry_days).toBe(30);
    expect(read?.today.map((l) => l.kind)).toEqual(['sello', 'cobro']);
    expect(kitchenCardFrom({ ...card, terms: null })?.terms).toBeNull();
  });

  it('her condition (`10.9m`): read from the terms and from a scan; missing — an answer from before `0099` — or empty, none', () => {
    expect(kitchenCardFrom(card)?.terms?.conditions).toBeNull();
    expect(kitchenCardFrom({ ...card, terms: { ...card.terms, conditions: 'Compra mínima de $80' } })?.terms?.conditions).toBe('Compra mínima de $80');
    expect(kitchenCardFrom({ ...card, terms: { ...card.terms, conditions: '' } })?.terms?.conditions).toBeNull();
    expect(cardFrom({ result: 'suya', stamps: 5, of: 8, conditions: 'Compra mínima de $80', rewards: [] })?.conditions).toBe('Compra mínima de $80');
    expect(cardFrom({ result: 'suya', stamps: 5, of: 8, rewards: [] })?.conditions).toBeNull();
  });

  it('several a day and the days from the first (`10.9o`): no limit is `null`; an answer from before `0107` is one a day, from the last', () => {
    const antes = kitchenCardFrom(card)?.terms;
    expect([antes?.per_day, antes?.from_first]).toEqual([1, false]);
    const bar = kitchenCardFrom({ ...card, terms: { ...card.terms, per_day: 4, from_first: true } })?.terms;
    expect([bar?.per_day, bar?.from_first]).toEqual([4, true]);
    expect(kitchenCardFrom({ ...card, terms: { ...card.terms, per_day: null } })?.terms?.per_day).toBeNull();
    expect(kitchenCardFrom(card)?.today.map((l) => l.given)).toEqual([null, null]);
    expect(kitchenCardFrom({ ...card, today: [{ ...card.today[0], given: 3 }] })?.today[0].given).toBe(3);
    const suya = cardFrom({ result: 'sello', given: 3, won: 0, stamps: 3, of: 4, stamped_today: true, stamps_today: 3, per_day: 4, from_first: true, rewards: [] });
    expect([suya?.given, suya?.won, suya?.stamps_today, suya?.per_day, suya?.from_first]).toEqual([3, 0, 3, 4, true]);
    const vieja = cardFrom({ result: 'sello', stamps: 3, of: 8, stamped_today: true, rewards: [] });
    expect([vieja?.given, vieja?.stamps_today, vieja?.per_day, vieja?.from_first]).toEqual([undefined, 1, 1, false]);
    expect(cardFrom({ result: 'suya', stamps: 0, stamped_today: false, per_day: null, rewards: [] })?.per_day).toBeNull();
  });

  it('anything else is `null` — never zeros that are not counts', () => {
    for (const v of [null, [], { ...card, cards: -1 }, { ...card, today: [{ ...card.today[0], kind: 'otro' }] }, { ...card, open: 'yes' }]) {
      expect(kitchenCardFrom(v), JSON.stringify(v)).toBeNull();
    }
  });

  it('a scan: her name, her card and her stack; an unknown result is `null`', () => {
    const read = cardFrom({
      result: 'suya',
      name: 'Ana R.',
      stamps: 5,
      of: 8,
      reward: 'Una comida corrida',
      expiry_days: 30,
      expires_on: '2026-12-19',
      stamped_today: false,
      rewards: [{ id: 'r1', reward: 'Una comida corrida', won_at: '2026-11-05T17:00:00Z' }],
      open: true,
      kept_until: null,
    });
    expect(read?.name).toBe('Ana R.');
    expect(read?.rewards).toHaveLength(1);
    expect(cardFrom({ result: 'propia' })?.result).toBe('propia');
    expect(cardFrom({ result: 'apagada' })).toBeNull();
    expect(cardFrom({ result: 'suya', rewards: [{ id: 1 }] })).toBeNull();
  });

  it('a phone’s key: its id and 40 hex characters', () => {
    expect(keyFrom({ key: 'k', secret: 'a'.repeat(40) })).toEqual({ key: 'k', secret: 'a'.repeat(40) });
    expect(keyFrom({ key: 'k', secret: 'a'.repeat(39) })).toBeNull();
  });

  it('cached under the login and the kitchen', () => {
    expect(tarjetaKey('u', 'k')).toEqual([...TARJETA_KEY, 'u', 'k']);
    expect(tarjetaKey(null, null)).toEqual([...TARJETA_KEY, '', '']);
  });
});
