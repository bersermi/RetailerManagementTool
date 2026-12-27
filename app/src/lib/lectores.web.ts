// ============================================================================
// EVERY CONTROL OF THE PAGE SAYS ITS STATE to a screen reader (`aria.ts` says why it did not).
//
// ⚠️ DONE ONCE, WHERE THE ELEMENTS ARE MADE, and not control by control: a switch drawn tomorrow is read
// right without anybody remembering to. What a control says with its own `aria-` prop wins.
// `docs/checks/computadora.mjs` goes red on a box, a switch or a radio without its state.
// ============================================================================

import { ariaDe, type Estado } from '@/lib/aria';

type Hacer = (type: unknown, props: Record<string, unknown>, key?: string) => unknown;
type Fabrica = { jsx: Hacer; jsxs: Hacer };

// ⚠️ `require` and not `import`: an import is a copy with getters, and the app calls the module's own.
const fabrica = require('react/jsx-runtime') as Fabrica;

function conEstado(hacer: Hacer): Hacer {
  return (type, props, key) => {
    const estado = props?.accessibilityState as Estado | undefined;
    return hacer(type, estado == null ? props : { ...ariaDe(props.accessibilityRole, estado), ...props }, key);
  };
}

fabrica.jsx = conEstado(fabrica.jsx);
fabrica.jsxs = conEstado(fabrica.jsxs);
