#!/usr/bin/env bash
# conventions-gate — is `docs/CONVENTIONS.md` still describing this codebase?
#
# WHY THIS EXISTS. `CONVENTIONS.md` is a page of CLAIMS ABOUT `app/`, written to
# be obeyed by someone who was not here when they were decided (ADR-035 §3:
# *"hiring gates on that file existing"*). That makes it the largest instance
# yet of the defect this repository has now recorded five times — a claim is
# only as true as the copy the reader happens to open:
#
#   * Facebook inside `C1.4` — a coverage check printed 10/10 across an edit
#     that moved a third of a deliverable elsewhere (2026-09-11).
#   * The `5a-iv` sub-split stated in TWO tables, disagreeing (2026-09-12).
#   * The `5a-iii-b` dashboard gate, closed, still recorded as OWED in FOUR
#     places (2026-09-12).
#   * `docs/HANDBOOK.md`'s "no app yet", nine days stale (2026-09-12, #76).
#   * `README.md`'s "the client does not exist yet" — untouched since kick-off,
#     the FRONT DOOR of the repository, and found by this task.
#
# A conventions page is worse than any of those, because a junior does not read
# it to learn where the build is. They read it to decide how to write the next
# file, and a stale rule is then copied into the code rather than merely
# believed. So every rule on that page that a machine can read is read by this
# script, BY THE SAME NUMBER THE PAGE GIVES IT.
#
# ⚠️ WHAT IT CANNOT DO, SAID HERE RATHER THAN LEFT TO BE DISCOVERED. It cannot
# tell a good convention from a bad one, and it cannot see the rules that are
# about judgement (R3, R9). Those are marked on the page as person-reviewed,
# and assertion 0 below asserts that the page and this script AGREE ABOUT WHICH
# ONES THOSE ARE — because "the check does not cover it" quietly becoming true
# of a rule that used to be covered is the same stale-copy defect wearing a
# different hat.
#
# ⚠️ COMMENTS ARE STRIPPED BEFORE ANY RULE IS APPLIED, and that is not a detail.
# This codebase documents its traps in prose next to the code that avoids them:
# `src/lib/env.ts` contains the string `NEXT_PUBLIC_` in a comment explaining
# why `NEXT_PUBLIC_` must never appear, and `src/format/mxn.ts` contains
# `centavos / 100` in a comment explaining why nothing divides by 100. A guard
# that reads the warning and reports the defect is worse than no guard: it is
# red on the files that got it RIGHT, so the first thing anyone does is delete
# the comment.
#
# ⚠️ NO `mapfile`, NO `declare -A`. macOS ships bash 3.2 and this runs on the
# owner's Mac as well as on ubuntu-latest — the trap `5a-split-coverage.sh` and
# `plan-handover.sh` both recorded, hit again by the next script written.
#
# ⚠️ WHEN YOU ADD OR CHANGE A RULE HERE, RE-FALSIFY IT.
# `docs/checks/conventions-gate-falsify.sh` is the harness — all but one of its
# fixtures must turn this file RED, and `F13` must leave it GREEN.
# ⚠️⚠️ THE COUNT USED TO BE SPELLED HERE IN WORDS — *"twenty-six fixtures,
# twenty-five of which"* — AND IT WAS WRONG BY FOUR WHEN `5h.5` READ IT ON
# 2026-09-26: the harness ran THIRTY. Nothing checks this file, so the number had
# been decaying since `F27`. **It is deleted rather than corrected**, which is the
# same move assertion 0d made on the page's own English count and for the same
# reason: the harness carries `EXPECTED_FIXTURES`, which is the number that
# actually refuses to run.
# It is the only falsification harness committed in this repository, and its
# header says why. A new rule with no fixture is a rule nobody has shown can
# fail, which is rule 4 of this repository exactly.
#
# Run:  bash docs/checks/conventions-gate.sh
# Exit: 0 every enforced rule holds; 1 otherwise, naming the rule and the file.

set -uo pipefail

ROOT="${1:-.}"
PAGE="$ROOT/docs/CONVENTIONS.md"
SRC="$ROOT/app/src"
TESTS="$ROOT/app/test"

[[ -r "$PAGE" ]] || { echo "FAIL: cannot read $PAGE"; exit 1; }
[[ -d "$SRC"  ]] || { echo "FAIL: cannot read $SRC";  exit 1; }
[[ -d "$TESTS" ]] || { echo "FAIL: cannot read $TESTS"; exit 1; }

# ⚠️ THE TWO LISTS THE PAGE IS CHECKED AGAINST. Adding a rule to the page
# without adding it here is a FAILURE, not an omission — see assertion 0.
ENFORCED="R1 R2 R4 R5 R6 R7 R8 R10 R11 R12 R13 R14 R15"
STATED="R3 R9 R16"

fails=0
ran=0
fail() { echo "FAIL: $*"; fails=$((fails+1)); }
ok()   { echo "  ok    $*"; }
note() { ran=$((ran+1)); }

# Every file a rule may look at. Routes included: they are app code.
src_files()  { find "$SRC" -type f \( -name '*.ts' -o -name '*.tsx' \) | sort; }
test_files() { find "$TESTS" -type f -name '*.ts' | sort; }

# A file with its full-line comments removed. See the header: this is what
# stops the guard firing on the prose that explains the trap.
code() { grep -v -E '^[[:space:]]*(//|\*|/\*)' "$1"; }

# Report one offending line as `path:n: text`, where n is the line number IN
# THE STRIPPED STREAM — useless for jumping to, so the text is printed too.
offend() { echo "        $1: ${2}"; }

# --- 0. the page and this script name the same rules ----------------------
# ⚠️⚠️ THE CROSS-CHECK, AND IT IS THE ONE THAT KEEPS THE OTHERS HONEST. The
# page says of every rule whether a machine reads it. This asserts that claim
# against the machine that would.
note
PAGE_RULES="$(grep -oE '^### R[0-9]+ ' "$PAGE" | tr -d '# ' | sort -u)"
BOTH="$(printf '%s\n%s\n' "$ENFORCED" "$STATED" | tr ' ' '\n' | grep -v '^$' | sort -u)"
if [[ "$PAGE_RULES" != "$BOTH" ]]; then
  fail "docs/CONVENTIONS.md and this script disagree about which rules exist"
  echo "      page:   $(echo "$PAGE_RULES" | tr '\n' ' ')"
  echo "      script: $(echo "$BOTH" | tr '\n' ' ')"
else
  ok "the page and this script name the same rules: $(echo "$BOTH" | tr '\n' ' ')"
fi

# Each rule's own claim about whether a machine reads it must match the lists.
note
mismatch=0
for r in $BOTH; do
  # The "Checked by:" line inside that rule's section.
  claim="$(awk -v rule="### $r " '
    index($0, rule) == 1 { inrule = 1; next }
    /^### R[0-9]+ / { inrule = 0 }
    inrule && index($0, "**Checked by:**") == 1 { print; exit }
  ' "$PAGE")"
  if [[ -z "$claim" ]]; then
    fail "$r has no '**Checked by:**' line on the page — a rule with no stated"
    echo "      instrument is a rule nobody can tell the status of"
    mismatch=$((mismatch+1))
    continue
  fi
  if grep -qF 'conventions-gate.sh' <<< "$claim"; then said=enforced; else said=stated; fi
  if grep -qw "$r" <<< "$ENFORCED"; then real=enforced; else real=stated; fi
  if [[ "$said" != "$real" ]]; then
    fail "$r: the page says it is $said, this script $real it"
    echo "      $claim"
    mismatch=$((mismatch+1))
  fi
done
(( mismatch == 0 )) && ok "every rule's '**Checked by:**' line matches what this script does"

# --- 0b. the deferral the page carries has not gone stale -----------------
# ⚠️⚠️ THE OWNER RULED ON 2026-09-13 — *"keep it in docs/, and do the second
# pass after 5b"* — and A DEFERRAL IS THE MOST PERISHABLE KIND OF CLAIM THERE
# IS. The page tells a junior "there is no convention for this here yet, that is
# task X"; the plan carries X as an open row. When X is done, BOTH have to move,
# and the one that gets forgotten is the page — which would then be sending a
# new hire to read a task that closed.
#
# ⚠️⚠️ THE TASK ID IS READ FROM THE PAGE AND FROM THE PLAN, NOT WRITTEN HERE —
# CHANGED 2026-09-18 AT `5b.5`, AND THE OLD SPELLING WOULD HAVE GONE GREEN ON
# THIS VERY EDIT. It grepped the two literals `5b.5` and the page's exact
# sentence about it. `5b.5` wrote the `src/api/` half and moved the `src/ui/`
# half to a later task: the page's sentence changed, so PAGE_DEFERS went false,
# and the hardcoded row went done, so PLAN_OPEN went false — BOTH HALVES FALSE
# IS THIS CHECK'S "nothing is owed, and that is correct" BRANCH. It would have
# reported success while asserting nothing about the deferral that had just
# moved. A check whose sentinel is the thing that moves is a check with an
# expiry date, which is `F9`, `F10` and `F12`'s lesson in this repository's own
# falsification harness, arriving for the fourth time in a different file.
#
# So both sides name each other and this compares them:
#   * the page's heading says `… owed at \`<task>\``
#   * the plan's row for that task says, in words, that it owes this page a pass
# and the assertion is that those two lists are EQUAL. Empty on both sides is a
# legitimate state — it means every pass this page owed has been written.
note
PLAN="$ROOT/docs/PLAN.md"
# ⚠️ SET OUTSIDE THE BRANCH BELOW, because assertion 0c reads it too and a
# missing plan must not silently disarm the ADR half as well as this one.
PAGE_OWES=""
if [[ ! -r "$PLAN" ]]; then
  fail "cannot read $PLAN — the deferral cross-check needs it"
else
  DEFER_LINE="$(grep -m1 -E '^## .*owed at `[^`]+`' "$PAGE")"
  if [[ -n "$DEFER_LINE" ]]; then
    PAGE_OWES="$(sed -e 's/.*owed at `//' -e 's/`.*//' <<< "$DEFER_LINE")"
  fi
  # Task rows only — anchored at column 0, so prose quoting a row never matches.
  # ⚠️ The id filter is what keeps a DECISION row (`| **1** | …`) out of this.
  PLAN_OWES="$(grep -E '^\| \*\*`?[0-9]+[a-z0-9.-]*`?\*\* \|' "$PLAN" \
               | grep -F 'owes `docs/CONVENTIONS.md` a pass' \
               | grep -Ev '✅ \*\*DONE|IS DONE AS OF' \
               | sed -E 's/^\| \*\*`?//; s/`?\*\* \|.*//' \
               | sort -u | tr '\n' ' ' | sed 's/ *$//')"
  if [[ "$PAGE_OWES" == "$PLAN_OWES" ]]; then
    if [[ -z "$PAGE_OWES" ]]; then
      ok "every pass docs/CONVENTIONS.md owed is written, and the plan agrees"
    else
      ok "the page defers to $PAGE_OWES, and $PAGE_OWES is open in the plan and says so"
    fi
  elif [[ -z "$PLAN_OWES" ]]; then
    fail "docs/CONVENTIONS.md defers a convention to '$PAGE_OWES', but no open row in"
    echo "      docs/PLAN.md says it owes this page a pass. Either the task closed and"
    echo "      the page was not updated, or it was renamed — and a junior is being"
    echo "      sent to a task that is gone."
  elif [[ -z "$PAGE_OWES" ]]; then
    fail "docs/PLAN.md still owes docs/CONVENTIONS.md a pass ($PLAN_OWES), but the"
    echo "      page defers nothing. It now reads as complete when it is not, which is"
    echo "      worse than the gap it is hiding: a junior believes it."
  else
    fail "the page and the plan disagree about which task owes this page a pass"
    echo "      page: $PAGE_OWES"
    echo "      plan: $PLAN_OWES"
  fi
fi

# --- 0c. ⚠️⚠️ AND THE ADR IS THE THIRD COPY OF THAT DEFERRAL, AS OF 2026-09-13
#
# The amendment that closed the last plan-vs-ADR disagreement put `5b.5` into
# ADR-035 §3 in its own words. Assertion 0b above watches TWO files; the
# amendment silently made it three, and **the copy nobody checks is the copy
# that goes stale** — six times in this repository's history, five of them
# found by a person reading rather than by a check.
#
# ⚠️ IT ASSERTS THE ADR STILL CARRIES THE DEFERRAL, NOT THAT IT AGREES ABOUT
# OPEN/CLOSED. The ADR records a DECISION — where the obligation lives — and
# decisions are not status; `5b.5` closing does not make `5b.5` stop being
# where §3's "arrive to a pattern" requirement is discharged. What would be a
# defect is the ADR going back to naming `5a`, which is precisely the edit a
# session obeying "the ADR wins" would make if the amendment were ever lost.
note
ADR="$ROOT/docs/adr/ADR-035-target-architecture-postgres-react-native.md"
if [[ ! -r "$ADR" ]]; then
  fail "cannot read $ADR — the third copy of the 5b.5 deferral is unchecked"
else
  # ⚠️⚠️ THE TASK IS THE ONE THE PAGE NAMES, NOT A LITERAL — CHANGED 2026-09-18
  # WITH THE §3 AMENDMENT, AND FOR THE REASON ASSERTION 0b HAD JUST BEEN
  # REWRITTEN FOR. This read `grep -qF '5b.5'`, and `5b.5` is now a CLOSED task
  # that this document will name in its revision log for ever — so the literal
  # would have gone on passing while the live deferral, `5h.5`, could have been
  # dropped from §3 with nothing going red. A check pinned to a name the
  # codebase has finished with is a check that has stopped watching anything.
  ADR_TASK=yes
  if [[ -n "$PAGE_OWES" ]] && ! grep -qF "$PAGE_OWES" "$ADR"; then ADR_TASK=no; fi
  # §3's step `5a` paragraph must no longer claim src/api and src/ui for itself.
  #
  # ⚠️⚠️ THE FIRST SPELLING OF THIS FIRED ON THE AMENDMENT NOTE. It grepped the
  # whole `5a.` block for `src/api`, and the note explaining that src/api MOVED
  # OUT contains the words `src/api` — so the guard reported the defect by
  # reading the sentence that records the fix. FOURTH TIME IN THIS REPOSITORY,
  # after conventions-gate's own comment-stripping trap and the two row-pattern
  # traps in the plan scripts, all on 2026-09-13. PROSE ABOUT A CHANGE IS INPUT
  # TO THE CHECK THAT WATCHES IT.
  #
  # The real claim is narrower and is the one asserted: step 5a's own
  # DELIVERABLE LIST — everything before the amendment marker — must not name
  # them. The note after the marker may say whatever it needs to.
  ADR_5A_CLAIMS=no
  BLOCK="$(awk '/^5a\. \*\*Foundation\*\*/,/^5b\./' "$ADR")"
  HEAD="$(awk '/Amended 2026-09-13/{exit} {print}' <<< "$BLOCK")"
  if grep -qE 'src/(api|ui)' <<< "$HEAD"; then ADR_5A_CLAIMS=yes; fi
  # And the marker must be there at all, or HEAD is the whole block and the
  # assertion above would pass only because the amendment was deleted wholesale.
  if ! grep -qF 'Amended 2026-09-13' <<< "$BLOCK"; then ADR_5A_CLAIMS=yes; fi
  if [[ "$ADR_TASK" == no ]]; then
    fail "docs/CONVENTIONS.md defers a convention to '$PAGE_OWES' and ADR-035 does not"
    echo "      mention it. §3's amendments moved that obligation out of step 5a and"
    echo "      into a named task; without the name the ADR reads as though step 5a"
    echo "      still owes it, and CLAUDE.md says the ADR wins — so the next session"
    echo "      to read §3 literally un-does the split."
  elif [[ "$ADR_5A_CLAIMS" == yes ]]; then
    fail "ADR-035 §3's step 5a claims src/api or src/ui again, outside the"
    echo "      amendment note. That is the exact reversion the amendment exists to"
    echo "      prevent — re-opening a question the owner closed on 2026-09-13."
  else
    ok "ADR-035 names ${PAGE_OWES:-every pass this page owes} and step 5a no longer claims src/api or src/ui"
  fi
fi

# --- 0d. the page's quick-start line names the rules this script enforces --
# ⚠️⚠️ ADDED 2026-09-17 AT `5b.6`, AND THE REASON IS THAT THIS TASK FOUND TWO
# STALE CLAIMS ON THE PAGE AT ONCE — both about the check reading them.
#
#   * the header said "Nine rules; seven of them are read by a machine". Ten
#     rules, eight enforced. Stale since `R10` landed on 2026-09-13.
#   * the `bash …` line said "reads R1, R2, R4–R8". It had never mentioned R10.
#
# Neither was checked by anything, because assertion 0 reads the rules' own
# HEADINGS and their "Checked by:" lines — it never read the page's summary of
# itself. A reader who does not scroll takes the summary as the answer.
#
# The English count is now deleted rather than corrected: a number no machine
# reads goes stale again on the next rule. The LIST stays, spelled as bare
# tokens so it can be compared, and this is what compares it.
#
# ⚠️ IT READS ONE BOUNDED LINE, not a region — `plan-handover.sh`'s lesson, and
# the narrowest possible application of it.
note
CMD_LINE="$(grep -m1 -E '^bash docs/checks/conventions-gate\.sh .*# reads ' "$PAGE")"
if [[ -z "$CMD_LINE" ]]; then
  fail "docs/CONVENTIONS.md has no 'bash docs/checks/conventions-gate.sh … # reads …'"
  echo "      line. That line is the page's own summary of what a machine checks,"
  echo "      and it is the first thing a junior reads. Restore it."
else
  CLAIMED="$(sed -e 's/.*# reads //' -e 's/ against app\/.*//' <<< "$CMD_LINE" \
             | tr ' ' '\n' | grep -E '^R[0-9]+$' | sort -u)"
  WANTED="$(echo "$ENFORCED" | tr ' ' '\n' | sort -u)"
  if [[ "$CLAIMED" == "$WANTED" ]]; then
    ok "the page's quick-start line names exactly the enforced rules"
  else
    fail "docs/CONVENTIONS.md's quick-start line and this script disagree about"
    echo "      which rules are enforced."
    echo "      page:   $(echo "$CLAIMED" | tr '\n' ' ')"
    echo "      script: $(echo "$WANTED"  | tr '\n' ' ')"
  fi
fi

# --- R1. imports are written `@/…`, never a climb out of the directory -----
# The alias is declared TWICE — `app/tsconfig.json` for Metro and the
# typecheck, `app/vitest.config.ts` for the suite — and a relative path that
# climbs is the one spelling that can work in one and not the other.
note
r1=0
for f in $(src_files) $(test_files); do
  while IFS= read -r line; do
    [[ -z "$line" ]] && continue
    r1=$((r1+1)); offend "$f" "$line"
  done < <(code "$f" | grep -E "^[[:space:]]*(import|export)[^\"']*from[[:space:]]*['\"]\.\./" )
done
if (( r1 == 0 )); then ok "R1  every import is '@/…' or a package — no climbing relative paths"
else fail "R1  $r1 import(s) climb out of their directory instead of using '@/'"; fi

# --- R2. tests live in app/test/, are .ts, and never reach a .tsx ----------
# ADR-035 §2.11 (amended 2026-09-07) allows a unit test where it pins a VALUE a
# customer sees or the ledger stores, and refuses suites over rendering,
# navigation and layout. `app/vitest.config.ts` collects `test/**` only, so the
# boundary is structural; this asserts the other half — that nothing in the
# suite pulls a component in through the side door.
note
r2=0
while IFS= read -r f; do
  [[ -z "$f" ]] && continue
  r2=$((r2+1)); offend "$f" "a test file under app/src/ — tests live in app/test/"
done < <(find "$SRC" -type f -name '*.test.*')
while IFS= read -r f; do
  [[ -z "$f" ]] && continue
  r2=$((r2+1)); offend "$f" "a .tsx under app/test/ — the suite may not render"
done < <(find "$TESTS" -type f -name '*.tsx')
for f in $(test_files); do
  while IFS= read -r spec; do
    [[ -z "$spec" ]] && continue
    case "$spec" in
      *.tsx)
        r2=$((r2+1)); offend "$f" "imports '$spec' — a .tsx, which the suite may not load" ;;
      @/*)
        rest="${spec#@/}"
        if [[ ! -f "$SRC/$rest.ts" && -f "$SRC/$rest.tsx" ]]; then
          r2=$((r2+1)); offend "$f" "imports '$spec', which resolves to a .tsx"
        fi ;;
    esac
  done < <(code "$f" | grep -oE "from[[:space:]]*['\"][^'\"]+['\"]" | sed "s/.*['\"]\(.*\)['\"]/\1/")
done
if (( r2 == 0 )); then ok "R2  the suite is .ts under app/test/ and reaches no component"
else fail "R2  $r2 violation(s) of the test boundary"; fi

# --- R4. every word a shopkeeper reads is in src/strings.ts ---------------
# ⚠️ THE RECOGNISER IS THE ACCENT, AND ITS LIMIT IS STATED ON THE PAGE. Every
# Spanish sentence this app says carries one; a single unaccented word typed in
# place (`'Entrar'`) does not, and this cannot see it. A narrow guard that says
# what it misses beats a broad one that is believed to catch everything.
#
# ⚠️⚠️ AN ALTERNATION AND NOT A BRACKET EXPRESSION, AND THE REASON IS THE OTHER
# MACHINE. `[áéíóú]` is a set of BYTES, not of characters, wherever the locale
# is not a UTF-8 one — this runs on the owner's Mac and on ubuntu-latest, which
# do not agree about that, and the failure would be silent in the worse
# direction: a rule that quietly stops recognising Spanish. Each alternative
# below is matched as a literal multi-byte string, which is locale-independent.
# The same family as the bash 3.2 trap two other checks here already recorded:
# a check that only works on one of the two machines that matter is not one.
ACCENTS='á|é|í|ó|ú|Á|É|Í|Ó|Ú|ñ|Ñ|¿|¡'

# ⚠️⚠️ THE SECOND EXEMPTION, AND IT IS BOUNDED TO FIVE LINES RATHER THAN TO A
# FILE — added by `6a-i`, 2026-09-27. `public.waste_reason` is the ONE enum in
# this schema whose values are Spanish; `0004:49` records that exception in the
# migration, and `0003:415` gives the reason — the vocabulary is compared across
# shops, so it is global and it is written in the language the shops speak.
#
# ⚠️ SO `WASTE_REASONS` IS SPANISH TEXT THAT IS NOT A WORD A SHOPKEEPER READS.
# It is a wire value, the way `'staff'` and `'manager'` are, and the LABEL it
# maps to is in `src/strings.ts` with every other sentence (`ES.waste.reason`).
# R4 governs the label; this rule cannot tell the two apart because it reads a
# file and not a meaning.
#
# ⚠️⚠️ WHY THE BLOCK AND NOT THE FILE, WHICH IS THE WHOLE POINT OF THIS
# ARRANGEMENT. Exempting `waste.ts` outright would make it the one module in
# `src/` where a Spanish SENTENCE could be typed in place for ever with nothing
# watching. So the accented lines in that file are compared against the accented
# lines INSIDE the `WASTE_REASONS` declaration, and any accented literal
# anywhere else in it still fails. **The exemption is five wire values, and it
# says so by construction.**
#
# ⚠️ AND IT IS `grep -c` AND NEVER `grep -q`: under `set -o pipefail` a `-q`
# exits on the first match, the producer dies of SIGPIPE, and the pipeline
# returns 141 — so the assertion would depend on FILE SIZE. `5h.5` shipped that
# bug in `R14` and measured it.
WASTE_CONTRACT="$SRC/api/waste.ts"
WASTE_VALUES_FROM='^export const WASTE_REASONS = \['
WASTE_VALUES_TO='^\] as const;'

note
r4=0
for f in $(src_files); do
  [[ "$f" == "$SRC/strings.ts" ]] && continue
  if [[ "$f" == "$WASTE_CONTRACT" ]]; then
    # Every accented literal in the file, and the ones inside the declaration.
    all_hits="$(code "$f" | grep -E "$ACCENTS" | grep -c -E "['\"\`]")"
    in_block="$(sed -n "/$WASTE_VALUES_FROM/,/$WASTE_VALUES_TO/p" "$f" \
                  | grep -E "$ACCENTS" | grep -c -E "['\"\`]")"
    # ⚠️ THE DECLARATION MUST EXIST AND MUST STILL HOLD THEM. A renamed constant
    # makes `in_block` zero, `all_hits` five, and this fails — which is the
    # correct answer: the exemption is for THAT declaration and nothing else.
    if [[ "$all_hits" != "$in_block" ]]; then
      r4=$((r4 + all_hits - in_block))
      offend "$f" "$((all_hits - in_block)) accented literal(s) outside WASTE_REASONS — the exemption is that declaration only"
    fi
    continue
  fi
  while IFS= read -r line; do
    [[ -z "$line" ]] && continue
    r4=$((r4+1)); offend "$f" "$line"
  done < <(code "$f" | grep -E "$ACCENTS" | grep -E "['\"\`]")
done
if (( r4 == 0 )); then
  ok "R4  src/strings.ts is the only module with Spanish in it, and api/waste.ts's $(sed -n "/$WASTE_VALUES_FROM/,/$WASTE_VALUES_TO/p" "$WASTE_CONTRACT" | grep -E "$ACCENTS" | grep -c -E "['\"\`]") accented enum value(s)"
else fail "R4  $r4 Spanish literal(s) outside src/strings.ts"; fi

# --- R5. money is integer centavos; money computes, mxn.ts renders --------
# `toFixed` and a division by 100 are the two spellings of the one bug this
# whole money path exists to prevent: an exact integer turned into a double
# somewhere between Postgres and the screen. `src/format/mxn.ts` is exempt from
# the division because it is the one place that separates pesos from centavos
# BY INTEGER ARITHMETIC, with forty lines saying so.
note
r5=0
for f in $(src_files); do
  while IFS= read -r line; do
    [[ -z "$line" ]] && continue
    r5=$((r5+1)); offend "$f" "$line"
  done < <(code "$f" | grep -E "toFixed\(")
  [[ "$f" == "$SRC/format/mxn.ts" ]] && continue
  while IFS= read -r line; do
    [[ -z "$line" ]] && continue
    r5=$((r5+1)); offend "$f" "$line"
  done < <(code "$f" | grep -E "/[[:space:]]*100([^0-9]|$)|Intl\.")
done
if (( r5 == 0 )); then ok "R5  no toFixed, no division by 100, no Intl outside src/format/mxn.ts"
else fail "R5  $r5 place(s) where a peso-valued float could be made"; fi

# --- R6. a size a person looks at comes from the density scale ------------
# C3.18's two modes exist so an old customer can read the screen across a
# counter. A literal `fontSize: 16` is a screen with ONE density that does not
# say so — and the ones a retrofit misses are exactly the rows elder mode was
# for. ⚠️ `flex`, `borderWidth`, `opacity` and `zIndex` are deliberately absent
# from this list: they are not sizes, and elder mode does not change them.
note
r6=0
SIZE_KEYS='fontSize|lineHeight|letterSpacing|height|minHeight|maxHeight|width|minWidth|maxWidth|gap|rowGap|columnGap|padding|paddingTop|paddingBottom|paddingLeft|paddingRight|paddingHorizontal|paddingVertical|margin|marginTop|marginBottom|marginLeft|marginRight|marginHorizontal|marginVertical|borderRadius'
for f in $(src_files); do
  [[ "$f" == "$SRC/theme/density.ts" ]] && continue
  while IFS= read -r line; do
    [[ -z "$line" ]] && continue
    r6=$((r6+1)); offend "$f" "$line"
  done < <(code "$f" | grep -E "(^|[^A-Za-z])($SIZE_KEYS)[[:space:]]*:[[:space:]]*[0-9]")
done
if (( r6 == 0 )); then ok "R6  every size on a screen comes from useDensity(), not a literal"
else fail "R6  $r6 hardcoded size(s) — elder mode cannot change these"; fi

# --- R11. a colour a person sees comes from the palette -------------------
# ⚠️ ADDED 2026-09-17, PLAN TASK `5b.6`. Área 13's one machine-checkable half.
# The owner ruled direction B — colour carries meaning, green acts, amber warns,
# red destroys — and eleven named roles landed in `src/theme/palette.ts`. A hex
# typed into a screen is a twelfth role nobody named, and the states it gets
# wrong are the ones nobody looks at: the empty list, the failed write, the row
# with no price. Exactly `R6`'s argument, about colour instead of size.
#
# ⚠️ TWO PATTERNS, AND THE SECOND IS NOT REDUNDANT. A hex catches `'#A8620A'`;
# the colour-key pattern catches `color: 'white'`, which has no hex in it at
# all and is the spelling somebody reaches for first.
#
# ⚠️ WHAT IT CANNOT SEE, SAID HERE RATHER THAN DISCOVERED LATER: the rule that
# NO STATE IS ANNOUNCED BY COLOUR ALONE. That needs a rendered screen, and
# §2.11 bans the suite that would render one. It lives in the palette's header,
# in `R11` on the page, and in ADR-035 §2.11 — and `R9` is the convention that
# says an unseeable deliverable gets written down, which this is.
note
r11=0
COLOUR_KEYS='[A-Za-z]*[Cc]olor'
for f in $(src_files); do
  [[ "$f" == "$SRC/theme/palette.ts" ]] && continue
  while IFS= read -r line; do
    [[ -z "$line" ]] && continue
    r11=$((r11+1)); offend "$f" "$line"
  done < <(code "$f" | grep -E "#[0-9a-fA-F]{3,8}|rgba?\(|hsla?\(|(^|[^A-Za-z])($COLOUR_KEYS)[[:space:]]*:[[:space:]]*['\"\`]")
done
if (( r11 == 0 )); then ok "R11 every colour comes from src/theme/palette.ts, not a literal"
else fail "R11 $r11 colour literal(s) — a role nobody named, in a state nobody checks"; fi

# --- R12. a screen reaches Postgres through a hook, or not at all ---------
# ⚠️ ADDED 2026-09-18, PLAN TASK `5b.5` — THE `src/api/` HALF OF THE SECOND
# PASS. ADR-035 §2.11: "`src/api/` — one wrapper per RPC. Juniors never call
# `supabase.rpc` directly." `5b-i` built the layer; this is the sentence that
# keeps it a layer.
#
# ⚠️ IT WATCHES THE SCREEN SIDE, AND THE SUITE WATCHES THE OTHER. The "library
# has exactly one caller" block in `app/test/auth-errors.test.ts` pins the inner
# list as an EQUALITY — `supabase.rpc`/`.from` in `api/calls.ts` and nowhere,
# `@/lib/supabase` imported by two modules and no third. Repeating that here
# would be two copies of one claim, which is the defect this whole file exists
# for. What no suite can assert is the shape of the violation that actually
# happens: a route, in a hurry, reading one table for itself.
#
# ⚠️ `@/api/workspace` IS DELIBERATELY NOT ON THE LIST. It is the pure half —
# `checkShopName` is a screen's business, and `(onboarding)/bienvenida.tsx`
# calls it. The ban is on the modules that TALK (`calls`), the modules that
# decide what a failure MEANS (`errors`), and the client itself.
note
r12=0
API_DOOR='@/api/calls|@/api/errors|@/lib/supabase'
for f in $(src_files); do
  case "$f" in "$SRC"/app/*) ;; *) continue ;; esac
  while IFS= read -r line; do
    [[ -z "$line" ]] && continue
    r12=$((r12+1)); offend "$f" "$line"
  done < <(code "$f" | grep -E "($API_DOOR)|supabase\.(rpc|from)\(")
done
if (( r12 == 0 )); then ok "R12 every route reaches Postgres through @/api/hooks, not around it"
else fail "R12 $r12 place(s) where a route reaches past the data layer"; fi

# --- R13. the RPC's name, its p_ arguments and its columns, written once --
# ⚠️⚠️ ADDED 2026-09-18, PLAN TASK `5b.5`, AND IT GUARDS A 404 THAT NOTHING
# ELSE IN THIS REPOSITORY CAN SEE. PostgREST matches a function BY ITS PARAMETER
# NAMES: `display_name` where `0027` declared `p_display_name` does not fail the
# call, it fails to FIND the function — `PGRST202`, HTTP 404. TypeScript has
# never read a migration, the suite cannot load `api/calls.ts`, and the bundler
# does not care. Measured against the applied schema on 2026-09-14.
#
# So the names live in ONE module per RPC, beside the column list, where
# `app/test/api-workspace.test.ts` can read them and
# `docs/checks/5b-i-api-contract.sh` can put them in front of a real database.
#
# ⚠️ THREE PATTERNS, AND THEY CATCH THREE DIFFERENT HABITS. A string literal in
# `.rpc(` is the name typed at the call site; a `p_` identifier outside the
# contract modules is the ARGUMENTS typed at the call site — the half a constant
# for the name does not cover; `select('*')` is the column list not written at
# all, which ships every column of a row to a phone and promises to keep parsing
# whatever a later migration adds.
note
r13=0
for f in $(src_files); do
  while IFS= read -r line; do
    [[ -z "$line" ]] && continue
    r13=$((r13+1)); offend "$f" "$line"
  done < <(code "$f" | grep -E "\.rpc\([[:space:]]*['\"\`]|\.select\([[:space:]]*['\"\`][^'\"\`]*\*")
  # The contract modules may spell `p_`; `api/calls.ts` and every screen may not.
  # ⚠️ A PORTABLE WORD BOUNDARY AND NOT `\b`: GNU grep and BSD grep disagree
  # about that escape, and this runs on the owner's Mac and on ubuntu-latest —
  # the same two-machine trap R4's accent class already records.
  skip_p=no
  case "$f" in
    "$SRC"/api/*) [[ "$f" != "$SRC/api/calls.ts" ]] && skip_p=yes ;;
  esac
  [[ "$skip_p" == yes ]] && continue
  while IFS= read -r line; do
    [[ -z "$line" ]] && continue
    r13=$((r13+1)); offend "$f" "$line"
  done < <(code "$f" | grep -E "(^|[^A-Za-z0-9_])p_[a-z][a-z_]*")
done
if (( r13 == 0 )); then ok "R13 an RPC's name, arguments and columns are written once, in the contract"
else fail "R13 $r13 place(s) where an RPC's contract is spelled at the call site"; fi

# --- R7. four environment variables, EXPO_PUBLIC_, spelled out in full ----
# Expo's babel plugin INLINES `process.env.EXPO_PUBLIC_FOO` where it is
# written; it does not build a populated `process.env`. So a second reader, or
# a spread, typechecks and runs in node and hands the phone nothing.
note
r7=0
for f in $(src_files); do
  [[ "$f" == "$SRC/lib/supabase.ts" ]] && continue
  # ⚠️ A COMPUTER'S HALF OF THE CLIENT (`supabase.web.ts`, plan 16.2): the same two
  # variables, spelled out in full, and nothing else.
  if [[ "$f" == "$SRC/lib/supabase.web.ts" ]]; then
    while IFS= read -r line; do
      [[ -z "$line" ]] && continue
      r7=$((r7+1)); offend "$f" "$line"
    done < <(code "$f" | grep -E "process\.env" | grep -vE "process\.env\.EXPO_PUBLIC_SUPABASE_(URL|PUBLISHABLE_KEY),$")
    continue
  fi
  # ⚠️ THE SECOND READER, ADDED BY `5P-a` (2026-09-28), AND IT MAY READ ONE
  # VARIABLE: `EXPO_PUBLIC_PILOT`, spelled out in full. Anything else in it —
  # a second variable, a spread — is still a finding.
  if [[ "$f" == "$SRC/lib/pilotFlag.ts" ]]; then
    while IFS= read -r line; do
      [[ -z "$line" ]] && continue
      r7=$((r7+1)); offend "$f" "$line"
    done < <(code "$f" | grep -E "process\.env" | grep -vE "process\.env\.EXPO_PUBLIC_PILOT\)")
    continue
  fi
  # ⚠️ THE THIRD READER, ADDED BY `5R-h` (2026-10-09), ON THE SAME TERMS: ONE
  # variable, `EXPO_PUBLIC_SUPPORT_WHATSAPP`, spelled out in full.
  if [[ "$f" == "$SRC/lib/supportWhatsapp.ts" ]]; then
    while IFS= read -r line; do
      [[ -z "$line" ]] && continue
      r7=$((r7+1)); offend "$f" "$line"
    done < <(code "$f" | grep -E "process\.env" | grep -vE "process\.env\.EXPO_PUBLIC_SUPPORT_WHATSAPP[,)]")
    continue
  fi
  while IFS= read -r line; do
    [[ -z "$line" ]] && continue
    r7=$((r7+1)); offend "$f" "$line"
  done < <(code "$f" | grep -E "process\.env")
done
for f in $(src_files) $(test_files); do
  while IFS= read -r line; do
    [[ -z "$line" ]] && continue
    r7=$((r7+1)); offend "$f" "$line"
  done < <(code "$f" | grep -E "process\.env\.NEXT_PUBLIC_")
done
if (( r7 == 0 )); then ok "R7  process.env is read in src/lib/supabase.ts (and its .web half), src/lib/pilotFlag.ts and src/lib/supportWhatsapp.ts and nowhere else"
else fail "R7  $r7 place(s) reading the environment outside the one module that may"; fi

# --- R10. Intl is limited to what has been measured on a phone ------------
# ⚠️⚠️ ADDED 2026-09-13, AFTER `formatToParts` CRASHED THE APP ON LAUNCH. Plan
# task `5a-iv-a`, on the owner's own iPhone 15, the first time this app was ever
# run on a device: `TypeError: undefined is not a function` at `formatMXN`, an
# uncaught JS exception that terminates the process on the splash screen.
#
# `Intl.NumberFormat` CONSTRUCTS on Hermes and `.format()` returns `$1,234.50`
# correctly — the device was asked directly, with a probe build, rather than
# reasoned about. `.formatToParts()` is simply not there.
#
# ⚠️ THE TWENTY-SIX ASSERTIONS OVER `formatMXN` WERE GREEN THROUGHOUT, AND THEY
# STILL ARE. They run under node, which ships full ICU. This repository's
# founding rule is "a file is not evidence; a green CI run is" — and this is the
# footnote that rule needed: A GREEN CI RUN IS EVIDENCE ABOUT THE RUNTIME CI
# USED. Node is not the runtime the shopkeeper holds, and no suite that runs
# here ever will be.
#
# ⚠️ IT IS AN ALLOW-LIST. The names below are not "known missing" — they are
# UNMEASURED, which is the same thing until someone puts one on a phone. Adding
# one is not a code change, it is a measurement plus a code change.
#
# ⚠️⚠️ AND IT IS AN INTERSECTION, WHICH WAS MEASURED ON 2026-09-13, PLAN TASK
# `5a-iv-c-2`. A Release APK on an Android emulator says `formatToParts` IS A
# FUNCTION. Hermes takes ECMA-402 from the host — Foundation on iOS, ICU on
# Android — so the surface is a property of the PLATFORM and two devices running
# "Hermes" do not agree about what exists. The name that killed the app on an
# iPhone works on an Oppo.
#
# SO A NAME STAYS IN THE BANNED LIST WHILE ANY SHIPPING PLATFORM HAS NOT BEEN
# ASKED, AND ONE GREEN DEVICE IS ONE OF TWO. `PluralRules` is `undefined` on
# Android and unasked on iOS; `DateTimeFormat` and `Collator` are functions on
# Android and unasked on iOS. `format` and `resolvedOptions` are the only two
# with evidence from both.
note
INTL_ALLOWED='format|resolvedOptions'
INTL_BANNED='formatToParts|formatRangeToParts|formatRange|selectRange|supportedLocalesOf|Segmenter|RelativeTimeFormat|ListFormat|DisplayNames|PluralRules|Collator'
r10=0
for f in $(src_files); do
  while IFS= read -r line; do
    [[ -z "$line" ]] && continue
    r10=$((r10+1)); offend "$f" "$line"
  done < <(code "$f" | grep -E "($INTL_BANNED)")
done
if (( r10 == 0 )); then
  ok "R10 Intl use stays inside the measured surface ($INTL_ALLOWED)"
else
  fail "R10 $r10 use(s) of an ECMA-402 API nobody has run on a phone"
  echo "      Hermes is not node. Put it on a device, look, then widen the"
  echo "      allow-list in this script and in docs/CONVENTIONS.md with the date."
fi

# --- R8. every module outside src/app/ opens with a header saying why -----
# ⚠️ ROUTES ARE EXEMPT AND THE EXEMPTION IS THE RULE'S POINT. A file under
# `src/app/` that mounts a component has nothing to explain; a module that
# DECIDES something has, and this codebase's habit of writing the reasoning
# next to the decision is the reason a stranger can read `guard.ts` at all.
note
r8=0
for f in $(src_files); do
  case "$f" in "$SRC"/app/*) continue ;; esac
  if ! grep -q '^// =====' "$f"; then
    r8=$((r8+1)); offend "$f" "no '// =====' header — why does this module exist?"
  fi
done
if (( r8 == 0 )); then ok "R8  every module outside src/app/ says why it exists"
else fail "R8  $r8 module(s) with no header"; fi

# --- R14. a component in src/ui/ is one at least two other modules draw ----
# ⚠️⚠️ ADDED 2026-09-26 AT `5h.5`, AND IT IS THE FIRST RULE HERE WHOSE SUBJECT IS
# A DIRECTORY'S MEMBERSHIP RATHER THAN A LINE OF CODE.
#
# The page's rule is *"a component enters `src/ui/` when a SECOND FILE draws
# it"* — the owner's refusal of 2026-09-13 (*"rather than ten primitives guessed
# at against screens nobody has drawn"*) written as something a machine can hold.
#
# ⚠️ *ALREADY DRAWN TWICE* IS A FACT ABOUT THE PAST AND NOTHING CAN CHECK IT.
# *Reached from two or more other modules* is the same claim in the present
# tense, and it is what this counts. A primitive extracted from one call site
# turns this red on the commit that moves it — which is the only moment the
# author still remembers why.
#
# ⚠️ IMPORTERS ARE COUNTED ANYWHERE UNDER `src/`, NOT ONLY IN `src/app/`. Today
# every importer is a route, and writing `src/app/` into the pattern would make
# the first composed primitive — a `Confirmacion` built from `Boton` and
# `Frase` — fail for being used by another primitive. The rule is about a
# SECOND CALLER, not about what kind of file it is.
#
# ⚠️ IT READS `@/ui/<Name>` AND NOT THE FILE PATH, because `R1` already
# guarantees that is the only spelling an import can have.
note
r14=0
r14_seen=0
if [[ -d "$SRC/ui" ]]; then
  while IFS= read -r f; do
    r14_seen=$((r14_seen+1))
    name="$(basename "$f")"; name="${name%.tsx}"
    # A computer's half (`X.web.tsx`) is the same component: Metro picks it for `@/ui/X`.
    name="${name%.web}"
    # Every OTHER module that asks for it by name. Comments stripped, so a
    # header explaining why a primitive exists never counts as a caller.
    callers=0
    while IFS= read -r g; do
      [[ "$g" == "$f" ]] && continue
      # ⚠️⚠️ `grep -c` AND NOT `grep -q`, AND THE FIRST SPELLING OF THIS WAS A
      # SEVENTH SHAPE OF MISLEADING GREEN — ONE THAT DEPENDED ON FILE SIZE.
      # This script runs under `set -o pipefail`. `grep -q` exits the instant it
      # matches, `code`'s own grep then dies of SIGPIPE with 141, and pipefail
      # makes THE PIPELINE fail — so a caller was counted only when the file was
      # small enough for `code` to finish writing first. `documentos.tsx` (750
      # lines) counted; `vender.tsx` and `comprar.tsx` (~1,900) did not, and R14
      # reported "reached from 0 modules" about two imports that were right
      # there. ⚠️ **A guard whose answer depends on how long a file is** is new
      # to this repository, and it would have been read as a bad rule rather
      # than a bad pipeline. `grep -c` reads to EOF, so there is no early exit.
      if (( $(code "$g" | grep -cE "from '@/ui/$name'") > 0 )); then
        callers=$((callers+1))
      fi
    done < <(src_files)
    if (( callers < 2 )); then
      r14=$((r14+1))
      offend "$f" "reached from $callers module(s) — R14 wants two before it moves here"
    fi
  done < <(find "$SRC/ui" -type f -name '*.tsx' | sort)
fi
if (( r14_seen == 0 )); then
  fail "R14 app/src/ui/ holds no component — either the directory moved or this"
  echo "      assertion is looping over nothing, which is a silent green"
elif (( r14 == 0 )); then
  ok "R14 every one of the $r14_seen component(s) in src/ui/ has two or more callers"
else
  fail "R14 $r14 component(s) in src/ui/ that only one module draws"
fi

# --- R15. one component per file in src/ui/, named after the file -----------
# ⚠️⚠️ ADDED 2026-09-26 AT `5h.5`. `src/ui/Botones.tsx` holding three buttons is
# how a directory stops predicting its own contents, and a `export default` in
# here is how you have to open a file to find out how to import it.
#
# ⚠️ A PRIVATE HELPER IS FINE AND MUST STAY FINE: `Cantidad.tsx` keeps `Paso` to
# itself. So this counts EXPORTS, not functions — the first spelling counted
# `^function` and would have been red on the file that got it right, which is
# this script's oldest recorded trap wearing a third hat.
note
r15=0
if [[ -d "$SRC/ui" ]]; then
  while IFS= read -r f; do
    name="$(basename "$f")"; name="${name%.tsx}"
    # A computer's half (`X.web.tsx`) is the same component: Metro picks it for `@/ui/X`.
    name="${name%.web}"
    exports="$(code "$f" | grep -cE '^export ')"
    if (( exports != 1 )); then
      r15=$((r15+1)); offend "$f" "$exports export(s) — R15 wants exactly one, named $name"
      continue
    fi
    # ⚠️⚠️ `grep -c` AND NOT `grep -q`, R14's trap a second time, found by CI
    # on 2026-10-02 (`9f`'s PR, a file this PR never touched). Under pipefail
    # `grep -q` exits on the export, `code` dies of SIGPIPE with 141, and the
    # `!` read that as "no such export": a correct file reported red, only when
    # it was large enough to outrun the pipe. The falsifier's F34 pins it.
    if (( $(code "$f" | grep -cE "^export function $name\b") == 0 )); then
      r15=$((r15+1))
      offend "$f" "its one export is not 'export function $name' — $(code "$f" | grep -m1 -E '^export ')"
    fi
  done < <(find "$SRC/ui" -type f -name '*.tsx' | sort)
fi
if (( r15 == 0 )); then ok "R15 every file in src/ui/ exports one component, named after the file"
else fail "R15 $r15 file(s) in src/ui/ that do not export exactly one component of their own name"; fi

echo
if (( fails > 0 )); then
  echo "$ran assertion groups ran, $fails failed — docs/CONVENTIONS.md is describing"
  echo "a codebase that is no longer this one."
  exit 1
fi
# ⚠️ THE ANTI-VACUITY GUARD, rule 4 of this repository. Every failure path above
# is conditional, so "0 failures" is also what a run that found no files looks
# like. The eighth check here to carry one, and the first where the thing that
# could empty it is a `find` over a directory that moved.
# ⚠️ 14 AND NOT 13, AND THE OFF-BY-ONE WAS ALREADY HERE. This read `11` while
# TWELVE groups ran, so one group could have been deleted and the guard would
# still have passed. `5b.6` added two groups and tightened it to the real
# number at the same time: a floor one below the truth is a floor with one
# free deletion in it. ⚠️ **16 as of `5b.5`**, which added `R12` and `R13`;
# **18 as of `5h.5`**, which added `R14` and `R15` — the `src/ui/` half.
note_expected=18
if (( ran < note_expected )); then
  echo "FAIL: only $ran assertion groups ran, expected $note_expected — this check"
  echo "      asserted almost nothing and was about to report success."
  exit 1
fi
SRC_N="$(src_files | grep -c .)"
TEST_N="$(test_files | grep -c .)"
if (( SRC_N < 10 || TEST_N < 5 )); then
  echo "FAIL: only $SRC_N source and $TEST_N test files were read. Every rule above"
  echo "      is a loop over those lists, so an empty one is a silent green."
  exit 1
fi
echo "all $ran assertion groups passed over $SRC_N source and $TEST_N test files —"
echo "docs/CONVENTIONS.md still describes app/."
