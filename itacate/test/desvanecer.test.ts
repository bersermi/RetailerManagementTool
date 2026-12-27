import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// ============================================================================
// A VIEW THAT FADES AND COMES BACK IS NEVER FLATTENED. Card wera-mx/pendientes#129: on Android a plain `<View>`
// whose opacity went from 0.7 to 1 while saving gave its children to its parent, and the screen crashed
// (`addViewAt: … The specified child already has a parent`). `collapsable={false}` keeps it a view of its own.
// A `Pressable` and an `Animated.View` already are. ⚠️ It reads the text of the screens, it does not open one: the
// crash itself is only seen on an Android.
// ============================================================================

const SRC = join(__dirname, '../src');

/** Each `<View …>` of a file, its opening tag whole. */
function vistas(texto: string): string[] {
  const una: string[] = [];
  for (let i = texto.indexOf('<View'); i !== -1; i = texto.indexOf('<View', i + 5)) {
    if (!/\s|>/.test(texto[i + 5] ?? '')) continue;
    let hondo = 0;
    let fin = i;
    for (; fin < texto.length; fin += 1) {
      if (texto[fin] === '{') hondo += 1;
      else if (texto[fin] === '}') hondo -= 1;
      else if (texto[fin] === '>' && hondo === 0) break;
    }
    una.push(texto.slice(i, fin));
  }
  return una;
}
/** Its opacity is worked out, and nothing keeps it from being flattened. An Apple button's box is an iPhone's alone. */
const sePierde = (tag: string) => /opacity: (?!\d|\.)/.test(tag) && !tag.endsWith('/') && !/collapsable=\{false\}|pointerEvents/.test(tag);

describe('a view that fades and comes back', () => {
  it('is kept as a view of its own on every screen', () => {
    const mal: string[] = [];
    let leidas = 0;
    for (const archivo of readdirSync(SRC, { recursive: true, encoding: 'utf8' }).filter((a) => a.endsWith('.tsx'))) {
      const tags = vistas(readFileSync(join(SRC, archivo), 'utf8'));
      leidas += tags.length;
      if (tags.some(sePierde)) mal.push(archivo);
    }
    expect(leidas).toBeGreaterThan(50);
    expect(mal).toEqual([]);
  });

  it('sees one that is not', () => {
    const [mala, buena] = vistas('<View style={{ opacity: off ? 0.5 : 1 }}><View collapsable={false} style={{ opacity: off ? 0.5 : 1 }}>');
    expect(sePierde(mala ?? '')).toBe(true);
    expect(sePierde(buena ?? '')).toBe(false);
  });
});
