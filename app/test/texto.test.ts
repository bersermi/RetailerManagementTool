import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { expect, it } from 'vitest';

const SRC = fileURLToPath(new URL('../src', import.meta.url));

// A `Text` of the phone's own grows three times over and cuts its neighbours (`@/ui/Texto`).
it('every screen takes its Text from @/ui/Texto', () => {
  const files = readdirSync(SRC, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.tsx') && !f.endsWith('ui/Texto.tsx'));
  expect(files.length).toBeGreaterThan(50);
  const loose = files.filter((f) => /import \{[^}]*\bText\b[^}]*\} from 'react-native'/.test(readFileSync(`${SRC}/${f}`, 'utf8')));
  expect(loose).toEqual([]);
});
