-- ============================================================================
-- 0105 — an arpilla is a costal, in the shops already open
-- ============================================================================
-- docs/PLAN.md task `14.6` — the owner's ruling of 2026-11-30: one word, *costal*,
-- where the app said *arpilla*. Both were among `0101`'s eight codes, so this is a
-- merge of two codes and not a new label. `0104` is the starter catalog's half.
--
-- WHAT IS HERE: one update — every product whose pack is an arpilla now says
-- costal. ⚠️ THE WORD ONLY: `pack_size` is never written, so a papa that arrived in
-- packs of 50 kg still does. Read on the hosted project the day this was written:
-- 74 products in 12 shops, each exactly as Wera's catalog gave it, none set by
-- hand, and no product anywhere said costal. A second run writes nothing.
--
-- ⚠️⚠️ THE TWO CHECKS STILL TAKE `arpilla`, ON PURPOSE (ADR-035 §2.2, a migration
-- keeps every build in the field working). A build without `14.6`'s update still
-- offers *Arpilla* on a product's page, and a check without it would refuse that
-- save. A row saved that way is READ as costal by the app since `14.6`
-- (`RETIRED_PACK_WORDS`, `app/src/api/catalog.ts`). Nothing is removed: no column,
-- no function, no grant, no policy.
--
-- ⚠️ A build in the field with the packs (`14.5`) needs no update to SHOW it:
-- `costal` was one of its eight words already.
-- ============================================================================

update public.product_variant
   set pack_word = 'costal'
 where pack_word = 'arpilla';

comment on column public.product_variant.pack_word is
  'How the product arrives: caja, costal, bulto, reja, docena, paquete or '
  'manojo_grande; null when it arrives loose. pack_size says what one holds. The '
  'owner''s ruling of 2026-11-27 (Step 14, call 10). 0101. ''arpilla'' is retired '
  '(0105): still taken from builds in the field, and read by the app as costal.';
