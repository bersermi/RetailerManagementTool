import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';

import { describe, expect, it } from 'vitest';

// ============================================================================
// ⚠️ ON A PHONE, PUTTING THE KEYBOARD AWAY NEVER SAVES. The number pad's only key calls `onSubmitEditing`: closing it charged
// a sale and opened a till (an iPhone, 2026-12-27). So what a box does with that key is one of three: it goes to the next box,
// it closes the keyboard, or it is `conEnter(…)`, which works on a computer alone (`@/lib/conEnter`).
// ============================================================================

const RAIZ = join(__dirname, '..', 'src');

/** What may act with a phone's key: it looks something up, signs in, or fills a draft she still has to save. */
const APARTE: Readonly<Record<string, string>> = {
  'ui/Buscador.tsx': 'onBuscar',
  'app/(auth)/entrar.tsx': 'passwordDone',
  'ui/HojaDias.tsx': 'listo',
};
const SOLO_SE_MUEVE = /^(conEnter\(|\(\) => (Keyboard\.dismiss\(\)|siguiente\(|\w+\.current\?\.focus\(\)|\(next === undefined \? undefined : boxes\.current\[next\]\?\.focus\(\)\)))/;

function archivos(carpeta: string): string[] {
  return readdirSync(carpeta, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? archivos(join(carpeta, f.name)) : f.name.endsWith('.tsx') ? [join(carpeta, f.name)] : []));
}
const usos = archivos(RAIZ).flatMap((f) =>
  [...readFileSync(f, 'utf8').matchAll(/onSubmitEditing=\{(.*)/g)].map((m) => ({ donde: relative(RAIZ, f), que: (m[1] as string).replace(/\}.*$/, '') })),
);

describe('the key that puts the keyboard away', () => {
  it('reads the boxes at all', () => {
    expect(usos.length).toBeGreaterThan(10);
    expect(usos.filter((u) => u.donde === 'ui/Cobro.tsx')).toHaveLength(1);
  });

  it('never saves on a phone', () => {
    expect(usos.filter((u) => !SOLO_SE_MUEVE.test(u.que) && APARTE[u.donde] !== u.que)).toEqual([]);
  });

  it('would catch the one that charged', () => {
    for (const mal of ['cobrar', 'abrir', '() => void enviar()', "() => (texto.trim() === '' ? Keyboard.dismiss() : enviar())"]) expect(SOLO_SE_MUEVE.test(mal)).toBe(false);
  });
});
