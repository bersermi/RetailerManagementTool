// ============================================================================
// AN ORDER'S MONEY, FROM TWO PHONES AT ONCE: a discount, a refund, a charge.
// ============================================================================
// Card 206 of the board. ⚠️ NOT ONE OF §2.10's ROWS: like `transfer-resend-race.test.ts`, it is here because one connection cannot
// block on its own lock, so `supabase/tests/0117_…` and `0137_…` stay green with the order's lock (`servicio.order_mine`) deleted.
//
//   D  two discounts, each given on an order that showed none
//        → the second waits and is refused `TD044`: $10 come off, not $20.
//   K  the second had SEEN the first → both stand. Without it, D would be green on a function that refuses every second discount.
//   A  the first aborts → the second stands: it must not be refused over a discount that never was.
//   R  two refunds of one payment, whole → the second waits and is refused `TD037`: the money is given back once.
//   C  the same charge sent twice at once, saying which lines it covers → one payment, its lines once, and no error.
//
// ⚠️ EACH ASSERTS FIRST THAT B WAITED FOR A (`blockedBy`): the rest is also true of two calls that never overlapped.
// ⚠️ IT MAKES NO RLS CLAIM: every connection is `postgres`, with an identity (`authenticate`).
// ============================================================================

import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, describe, expect, test } from 'vitest';
import { authenticate, blockedBy, cleanup, close, errcode, open, type Session } from '../src/harness.js';

const OWNER = '11111111-1111-1111-1111-111111111111';
let a: Session;
let b: Session;
let observer: Session;
let kitchen: string;
let wereOn: string[];

type Call = readonly [sql: string, params: readonly unknown[]];
const run = (s: Session, [sql, params]: Call) => s.client.query(sql, [...params]);

beforeAll(async () => {
  [a, b, observer] = [await open(), await open(), await open()];
  await cleanup(observer);
  const { rows: on } = await observer.client.query<{ name: string }>(`select name from servicio.feature_switch where name = 'pedidos' and is_on`);
  wereOn = on.map((r) => r.name);
  await observer.client.query(`update servicio.feature_switch set is_on = true where name = 'pedidos'`);
  await observer.client.query(`insert into auth.users (id, email) values ($1, 'owner.a@example.mx')`, [OWNER]);
  await authenticate(a, OWNER);
  await authenticate(b, OWNER);
  const { rows } = await a.client.query<{ id: string }>(`select public.onboard_workspace('Fonda A', p_kind => 'cocina') as id`);
  kitchen = rows[0]!.id;
}, 60_000);

afterEach(async () => {
  await a.client.query('rollback').catch(() => {});
  await b.client.query('rollback').catch(() => {});
});

afterAll(async () => {
  await cleanup(observer);
  if (wereOn.length === 0) await observer.client.query(`update servicio.feature_switch set is_on = false where name = 'pedidos'`);
  await close(a, b, observer);
});

/** An order of $100, taken and there for everybody. */
async function order(): Promise<{ id: string; line: string }> {
  const [id, line] = [randomUUID(), randomUUID()];
  await run(a, ['select public.take_order($1, $2::jsonb)', [kitchen, JSON.stringify({ id, channel: 'mostrador', eat: 'aqui', lines: [{ id: line, name: 'Comida', price: '50.00', quantity: 2 }] })]]);
  return { id, line };
}
const discount = (id: string, seen: string): Call => ['select public.discount_order($1, $2, $3::jsonb)', [kitchen, id, JSON.stringify({ id: randomUUID(), amount: '10.00', reason: 'Se tardó', seen })]];
const charge = (id: string, payment: string, line?: string): Call => [
  'select public.pay_order($1, $2, $3::jsonb)',
  [kitchen, id, JSON.stringify([{ id: payment, method: 'efectivo', amount: '100.00', ...(line === undefined ? null : { lines: [{ id: line, quantity: 2 }] }) }])],
];
const refund = (payment: string): Call => ['select public.refund_payment($1, $2, $3::jsonb)', [kitchen, payment, JSON.stringify({ id: randomUUID(), amount: '100.00', reason: 'Se fue' })]];
const one = async (sql: string, id: string): Promise<string> => (await observer.client.query<{ v: string }>(sql, [id])).rows[0]!.v;
const off = (id: string) => one(`select coalesce(sum(amount), 0)::text as v from servicio.kitchen_order_discount where order_id = $1 and cancelled_at is null`, id);

/** A does hers and holds it; B sends; A ends. What B was waiting for, and what it was answered. */
async function race(first: Call, second: Call, ends: 'commit' | 'rollback' = 'commit') {
  await a.client.query('begin');
  await run(a, first);
  const answer = errcode(run(b, second));
  const waitedFor = await blockedBy(observer, b.pid);
  await a.client.query(ends);
  return { waitedFor, refused: await answer };
}

describe('two discounts at once', () => {
  test('⚠️ D: neither saw the other → one comes off, and the second is told', async () => {
    const { id } = await order();
    expect(await race(discount(id, '0.00'), discount(id, '0.00'))).toEqual({ waitedFor: [a.pid], refused: 'TD044' });
    expect(await off(id)).toBe('10.00');
  });

  test('K: the second had seen the first → both come off', async () => {
    const { id } = await order();
    expect(await race(discount(id, '0.00'), discount(id, '10.00'))).toEqual({ waitedFor: [a.pid], refused: null });
    expect(await off(id)).toBe('20.00');
  });

  test('A: the first never was → the second comes off', async () => {
    const { id } = await order();
    expect(await race(discount(id, '0.00'), discount(id, '0.00'), 'rollback')).toEqual({ waitedFor: [a.pid], refused: null });
    expect(await off(id)).toBe('10.00');
  });
});

describe('money at once', () => {
  test('⚠️ R: one payment given back from two phones → once', async () => {
    const { id } = await order();
    const payment = randomUUID();
    await run(a, charge(id, payment));
    expect(await race(refund(payment), refund(payment))).toEqual({ waitedFor: [a.pid], refused: 'TD037' });
    expect(await one(`select sum(amount)::text as v from servicio.kitchen_payment where refund_of = $1`, payment)).toBe('100.00');
  });

  test('⚠️ C: one charge sent twice, with what it covers → one payment, its lines once, and no error', async () => {
    const { id, line } = await order();
    const payment = randomUUID();
    expect(await race(charge(id, payment, line), charge(id, payment, line))).toEqual({ waitedFor: [a.pid], refused: null });
    expect(await one(`select count(*)::text as v from servicio.kitchen_payment where order_id = $1`, id)).toBe('1');
    expect(await one(`select sum(quantity)::text as v from servicio.kitchen_payment_line where payment_id = $1`, payment)).toBe('2');
  });
});
