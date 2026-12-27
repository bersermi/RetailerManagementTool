import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { escalaDelTexto, renglonEntero } from '@/theme/renglon';

const SRC = fileURLToPath(new URL('../src', import.meta.url));

describe('a line is a whole number of points once the phone scales it (card 198)', () => {
  it('at every size of letter an iPhone has, and never shorter than what was asked', () => {
    for (const escala of [0.823, 0.882, 0.941, 1, 1.118, 1.235, 1.353, 1.786, 2.143, 2.643, 3.143, 3.571]) {
      for (const alto of [14, 16, 17, 18, 19, 20, 21, 22, 24, 25, 26, 30, 34, 38]) {
        const pintado = renglonEntero(alto, escala) * escala;
        expect(Math.abs(pintado - Math.round(pintado))).toBeLessThan(1e-9);
        expect(pintado).toBeGreaterThanOrEqual(alto * escala - 0.011);
        expect(pintado).toBeLessThan(alto * escala + 1);
      }
    }
  });

  it('at the usual size it is exactly what was written', () => {
    expect(renglonEntero(17, 1)).toBe(17);
  });

  it('the scale stops where the text says, as the phone does', () => {
    expect(escalaDelTexto(3.1, undefined)).toBe(3.1);
    expect(escalaDelTexto(3.1, 1.3)).toBe(1.3);
    expect(escalaDelTexto(1.1, 1.3)).toBe(1.1);
    expect(escalaDelTexto(3.1, 0)).toBe(3.1);
  });

  it('every screen takes its Text from @/ui/Texto', () => {
    const suelto = readdirSync(SRC, { recursive: true, encoding: 'utf8' })
      .filter((f) => /\.tsx?$/.test(f) && !f.endsWith('Texto.tsx'))
      .filter((f) => /import \{[^}]*\bText\b[^}]*\} from 'react-native'/.test(readFileSync(`${SRC}/${f}`, 'utf8')));
    expect(suelto).toEqual([]);
  });
});
