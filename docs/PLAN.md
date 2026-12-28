# The plan lives on the board

Since 2026-12-25 what is pending, in progress or waiting on a decision is a card on the board, not a row here:
**https://github.com/wera-mx/pendientes** (private). `python3 scripts/tablero.py` reads it in one command.

- **Everything that was in this file** is in [`plan/archive/plan-through-2026-12-25.md`](plan/archive/plan-through-2026-12-25.md),
  unedited: every step, every row, the status log, the decisions and the dates. It is history: nothing there is live.
- **Search all of it at once:** `grep -n '<task-id>' "$(bash docs/checks/plan-corpus.sh)"`. Comments in the code that say
  "`docs/PLAN.md` task `5c-ii`" mean that corpus.
- **A live row's old id** (`10.9p-i`, `16.4`, `I6`) is inside its card, under *Origen*, with the row's full text.

This file stays because the code points at it. Nothing is added here.
