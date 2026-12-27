-- ============================================================================
-- Between-suite cleanup — NOT a test suite
-- ============================================================================
-- Files in this directory whose name begins with `_` are harness, not suites.
-- The CI loop in .github/workflows/db.yml skips them when choosing what to run,
-- and runs this one before each suite.
--
-- WHY THIS EXISTS. Every suite assumes a database holding nothing but its own
-- fixture: they share hardcoded user uuids, they all create `public._verify`,
-- and many assert absolute counts (`count(*) = 2`) that are only true on a clean
-- database. The gate used to satisfy that with a full `supabase db reset` before
-- each file — correct, and 20.5s each. This does the same job in 0.56s.
--
-- WHAT IS NOT TRADED AWAY. The full reset still runs ONCE, before any suite, and
-- that is the run proving every migration applies from scratch — the ADR-035 §9
-- claim itself. This file only replaces the repeats.
--
-- WHY TRUNCATE IS EVEN LEGAL HERE. Documents, batches and movements all carry a
-- `before update or delete` trigger that raises `restrict_violation`, so a DELETE
-- would be refused — as it should be. TRUNCATE does not fire row triggers. That
-- is the whole reason this approach works, and it is also why nothing here
-- weakens the append-only guarantee: no row is ever deleted, the tables are
-- emptied wholesale between suites and never during one.
--
-- THE TABLE SWEEP IS DYNAMIC, deliberately. It reads pg_tables rather than
-- naming tables, so a table added by a future migration is covered on the day it
-- lands and nobody has to remember this file. The known gap is non-table objects:
-- a suite that creates a TYPE or a standalone SEQUENCE would leak it, so add it
-- to the explicit drops below if that day comes. The self-check at the end is
-- what stops any of this failing quietly.
-- ============================================================================

-- TRUNCATE ... CASCADE announces every table it reaches, which is roughly 85
-- NOTICE lines per run and four runs a job. That noise lands in the same CI log a
-- reviewer has to read the check counts out of by name, so it is suppressed here
-- and only here. Warnings and errors still surface. Session-scoped rather than
-- `set local`, which would need a transaction and would expire before the block
-- below ever ran — this file is its own psql invocation, so the session ends with
-- it and nothing leaks into a suite.
set client_min_messages = warning;

do $$
declare
  r       record;
  v_rows  bigint;
  v_units bigint;
begin
  -- 1. Test scratch. Every suite writes `public._verify`; 0005 also leaves a
  --    dozen `_a1`.. `_t3` result tables behind. All are `_`-prefixed by
  --    convention, which is what makes this sweepable rather than a list.
  for r in select tablename from pg_tables
            where schemaname = 'public' and left(tablename, 1) = '_'
  loop
    execute format('drop table if exists public.%I cascade', r.tablename);
  end loop;

  -- 2. The two helper functions every suite defines. Explicit, because there is
  --    no naming convention that separates them from schema functions.
  drop function if exists public.chk(text, boolean, text);
  drop function if exists public.chk_raises(text, text, text);
  -- ⚠️ ADDED 2026-09-04 (task 4e-ii-a). This is the "known gap" the header
  -- above names, arriving: a suite that ABORTS partway never reaches its own
  -- drop, so a helper it created survives into the NEXT suite of the same CI
  -- job and every one after it dies on "function already exists". Found while
  -- falsifying 0021 — five mutations in a row reported a harness error rather
  -- than the defect they injected. Dropping it HERE rather than only at the end
  -- of the suite is what makes that impossible.
  drop function if exists public.chk_succeeds(text, text, text);

  -- ⚠️ ADDED 2026-09-05 (task 4f). The known gap arriving a SECOND time, and it
  -- cost the same hour: `0022` defines `chk_json`, the same catch-and-record
  -- mirror of chk_raises that 4e-ii-a added `chk_succeeds` for, and five
  -- falsifications in a row reported "function chk_json already exists" instead
  -- of the defect they injected — a mutation that turns NOTHING red and a
  -- mutation whose suite never ran look identical from the outside. The lesson
  -- is not "remember to drop"; it is that EVERY helper a suite creates belongs
  -- in this block on the day the suite lands, because the suite's own drop is
  -- unreachable in exactly the case that matters.
  drop function if exists public.chk_json(text, text, text, text);
  drop function if exists public._adj(uuid, uuid, numeric, text, timestamptz, boolean);
  drop function if exists public._bal(uuid, uuid);
  drop function if exists public._pl(uuid, numeric, numeric, date);

  -- ⚠️ ADDED 2026-09-05 (task 4.5a), and this time BEFORE the falsifications
  -- rather than after five of them reported a harness error. 4f wrote the rule
  -- above and this is it being followed: every helper `0023` creates is listed
  -- here on the day the suite lands. `_sl` was ALREADY a gap — `0022` creates it
  -- and drops it at its own end, which is unreachable in exactly the case that
  -- matters — so it is closed here too rather than left for the next abort.
  drop function if exists
    public._asd(uuid, uuid, numeric, text, text, timestamptz, boolean, uuid);
  drop function if exists public._sl(uuid, numeric, numeric);
  drop function if exists public._lot(uuid);

  -- ⚠️ ADDED 2026-09-05 (task 4.5b). Same rule, same day the suite lands.
  drop function if exists public._rfw(uuid, text, uuid, jsonb, text, text, uuid);
  drop function if exists public._pay(uuid, jsonb, timestamptz);
  drop function if exists public._fwq(uuid);
  drop function if exists public._fwn(uuid);
  drop function if exists public.chk_raises_like(text, text, text, text);

  -- ⚠️ ADDED 2026-09-05 (task 4.5c-i). `0025` reuses `_pay` and `_wl` at the
  -- EXACT signatures 0024 and 0019 gave them, adding only defaults, so neither
  -- needs a new drop — a different arity would not replace the older helper, it
  -- would sit beside it and make a short call ambiguous rather than wrong. The
  -- five below are new shapes and do.
  drop function if exists public._rs(uuid, uuid, jsonb, timestamptz, boolean, uuid);
  drop function if exists public._rp(uuid, uuid, uuid, jsonb, timestamptz, boolean, uuid);
  drop function if exists public._rw(uuid, uuid, jsonb, timestamptz, boolean, uuid);
  drop function if exists public._rt(uuid, uuid, uuid, jsonb, timestamptz, boolean, uuid);
  drop function if exists public._vt(text, uuid);
  drop function if exists public._tl(uuid, numeric);
  drop function if exists public._occ(text, uuid);
  drop function if exists public._recd(text, uuid);
  drop function if exists public._mark(text, uuid);

  -- ⚠️ ADDED 2026-09-05 (task 4.5c-ii), on the day the suite lands, which is the
  -- rule 4f wrote and 4.5a started following. `0026` reuses `_rs`, `_pl`, `_sl`,
  -- `_wl`, `_tl`, `_bal`, `_fwq`, `_fwn`, `_occ` and `_mark` at the EXACT
  -- signatures the suites above gave them, so none of those needs a second drop.
  -- The seven below are new shapes and do. ⚠️ `_pload*` are deliberately NOT a
  -- new arity of `_pay`: a different arity would sit BESIDE 0024's helper and
  -- make a short call ambiguous rather than wrong.
  -- ⚠️ ADDED 2026-09-13 (task 4.6a-ii), on the day the suite lands, which is the
  -- rule 4f wrote and every suite since has followed. `0028`'s suite creates one
  -- helper of its own: `_as`, which sets `request.jwt.claims` so a check can be
  -- made AS somebody. It cost this session the hour the rule predicts — a run
  -- that aborted at check 33 left the function standing, and the next run died
  -- on "function _as already exists" instead of on the defect it was injecting.
  drop function if exists public._as(uuid);

  -- ⚠️ ADDED 2026-09-14 (task 4.6b), on the day the suite lands. `0030`'s suite
  -- creates ONE helper of its own — `_src`, which returns a function's applied
  -- body from `pg_proc` so the fence can be read out of the catalog rather than
  -- out of the migration file (ADR-035 §9). Everything else it uses — `chk`,
  -- `chk_raises_like`, `_rep`, `_sl`, `_pl` — is created at the EXACT signature
  -- an earlier suite gave it, defaults included, so none of those needs a
  -- second drop. That is deliberate rather than lucky: `_pl` carries a fourth
  -- argument `0030` never passes, precisely so it REPLACES 0026's helper on a
  -- re-run instead of sitting beside it.
  drop function if exists public._src(text);

  -- ⚠️ ADDED 2026-09-25 (task `5g-ii-b`), on the day the suite lands, and for the
  -- reason the paragraph above gives: `0040`'s suite creates ONE helper of its own —
  -- `_qual`, which returns a POLICY's applied predicate from `pg_policies`, so the
  -- fence is read out of the catalog rather than out of the migration file
  -- (ADR-035 §9). ⚠️ **It was found by a re-run dying on *"function _qual already
  -- exists"*** rather than on the defect being injected — which is exactly the
  -- failure `_as` is documented above for, hit a second time eleven days later.
  drop function if exists public._qual(text, text);

  drop function if exists public._rep(uuid);
  drop function if exists public._pload(uuid, jsonb, timestamptz, boolean);
  drop function if exists public._pload_p(uuid, uuid, jsonb, timestamptz, boolean);
  drop function if exists public._pload_t(uuid, uuid, jsonb, timestamptz, boolean);
  drop function if exists public._lots(uuid, uuid);
  drop function if exists public._adjlots(uuid, uuid);
  drop function if exists public._drift();

  -- ⚠️ ADDED 2026-09-18 (task 5b.8-i), on the day the suite lands, which is the
  -- rule 4f wrote and every suite since has followed. `0034`'s suite creates two
  -- helpers of its own — `_name` and `_role`, which read one membership's stored
  -- name and role by (workspace, user), because every one of its four paths in
  -- asks the same two questions about a different person. It reuses `_as`,
  -- `chk` and `chk_raises` at the EXACT signatures earlier suites gave them.
  drop function if exists public._name(uuid, uuid);
  drop function if exists public._role(uuid, uuid);

  -- ⚠️ 2026-09-19 (task 5b.8-iii-a), and this entry is here to say that NOTHING
  -- WAS ADDED, which is the rule being followed rather than skipped. `0035`'s
  -- suite creates five helpers and every one of them is at the EXACT signature
  -- an earlier suite gave it — `_as` (0028), `_name` and `_role` (0034), `_src`
  -- (0030) and `chk_raises_like` (0024) — so each REPLACES its predecessor on a
  -- re-run instead of sitting beside it, and all five are already dropped above.
  -- That was checked against this file before the suite was written, not after
  -- a run died on "function already exists", which is the hour 4f and 4.5a both
  -- paid.

  -- ⚠️ ADDED 2026-09-19 (task 5b-iii-a), on the day the suite lands, and this
  -- session paid the hour 4f's rule predicts BEFORE adding them: the first run
  -- of `0036`'s suite aborted on a wrong column name, and the second died on
  -- "function _state already exists" instead of on anything real. `0036`'s
  -- suite creates FOUR helpers of its own, and all three exist for one
  -- assertion — 4.3, which compares the SQLSTATE a dead token raises to a
  -- caller with a session against the one it raises to a caller without,
  -- rather than comparing each to a constant. `_state` returns a state as a
  -- VALUE instead of recording it; `_pair` and `_differs` take both
  -- measurements in one statement, because the session has to move between
  -- them and a `chk` cannot do that mid-expression. Everything else it uses —
  -- `chk`, `chk_raises`, `chk_raises_like`, `_as`, `_src` — is at the EXACT
  -- signature an earlier suite gave it and is already dropped above.
  drop function if exists public._state(text);
  drop function if exists public._pair(uuid, text);
  drop function if exists public._differs(uuid, text);
  drop function if exists public._verdict(text);

  -- `0037`'s four readers of the approval queue. They exist so that section 3's
  -- fence is measured as `authenticated` rather than as the superuser, which is
  -- why they are suite-local rather than schema objects — and they are dropped
  -- here, on the day the suite lands, which is the rule `4f` wrote after five
  -- falsifications in a row died on "function already exists" instead of on the
  -- defect they injected.
  drop function if exists public._pq_n(uuid);
  drop function if exists public._pq_names(uuid);
  drop function if exists public._pq_emails(uuid);
  drop function if exists public._pq_order(uuid);

  -- `0038`'s one new helper, dropped here on the day its suite lands — the rule
  -- `4f` wrote and `0036` paid for again. `_status` returns the `status` field
  -- of a `request_access` answer, or `REFUSED <sqlstate>`, as a VALUE: the three
  -- exits of that function which are NOT refusals have to be asserted without
  -- the suite aborting when a transcription turns one of them into a raise, and
  -- a raise inside a bare statement kills the file under ON_ERROR_STOP before it
  -- can print a single FAIL row. Everything else `0038` uses — `chk`,
  -- `chk_raises_like`, `_as`, `_src`, `_state`, `_pair`, `_differs` — is at the
  -- EXACT signature an earlier suite gave it and is already dropped above.
  drop function if exists public._status(text);
  -- ⚠️ ADDED 2026-09-28 (task 5P-a). `0042` and `0043` both define `_try` with
  -- `create or replace`, so neither dies on the other's — but nothing dropped it,
  -- and a helper that outlives its suite is the shape the note at 4e-ii-a names.
  drop function if exists public._try(text);
  drop function if exists public._state_is(text, text, text);
  -- ADDED 2026-10-13 (task 5P-b): `runbook_engagement.sql`'s two helpers.
  drop function if exists public._at(uuid, integer, time);
  drop function if exists public._cell(text, integer, uuid);
  -- ADDED 2026-11-12 (task 5P-e): `runbook_health.sql`'s one helper.
  drop function if exists public._row(text);

  -- ⚠️ ADDED 2026-12-27: THREE JOBS OF THE DATABASE'S OWN RUN EVERY MINUTE ON THE
  -- MINUTE (`send-notices`, `send-campaigns`, `read-push-answers`), and each reads
  -- several of these tables in its own order. A sweep that is halfway through when
  -- they start can deadlock with one, and Postgres ends either. When it ended the
  -- sweep, a suite went red for the second it started in. The subtransaction gives
  -- back every lock, so the job finishes and the sweep starts again from the top.
  -- Only a deadlock is tried again, and the fifth is still an error.
  for attempt in 1..5 loop
    begin
      -- 3. Every business table. `unit` is excluded because it is reference data
      --    seeded by migration 0001, not fixture — emptying it would break every
      --    suite in a way that looks like a schema bug.
      for r in select tablename from pg_tables
                where schemaname = 'public'
                  and left(tablename, 1) <> '_'
                  and tablename <> 'unit'
      loop
        execute format('truncate table public.%I restart identity cascade', r.tablename);
      end loop;

      -- 4. The users the fixtures invent. CASCADE reaches auth's own dependent
      --    tables as well as anything in public still pointing at them.
      truncate table auth.users cascade;
      exit;
    exception when deadlock_detected then
      if attempt = 5 then raise; end if;
    end;
  end loop;

  -- ---- self-check -------------------------------------------------------
  -- A cleanup that silently did half its job would leave the NEXT suite
  -- asserting counts against someone else's fixture, and it would pass. That is
  -- the same vacuous-green failure the concurrency suite exists to avoid, so it
  -- is checked rather than assumed.
  for r in select tablename from pg_tables
            where schemaname = 'public'
              and left(tablename, 1) <> '_'
              and tablename <> 'unit'
  loop
    execute format('select count(*) from public.%I', r.tablename) into v_rows;
    if v_rows > 0 then
      raise exception 'cleanup left % row(s) in public.% — the next suite would '
                      'assert against them', v_rows, r.tablename;
    end if;
  end loop;

  select count(*) into v_units from public.unit;
  if v_units = 0 then
    raise exception 'cleanup emptied public.unit — that is migration-seeded '
                    'reference data, not fixture';
  end if;
end;
$$;
