import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { reportarUrl } from '@/lib/tu';
import { ES } from '@/strings';

// ============================================================================
// REPORTAR ESTA COCINA. The owner's yes of 2026-12-02 (point 4 of the launch-words
// page): Apple's guideline 1.2 and Google's user-content policy ask for a way to
// report what users post, and the neighbours' app had none on a kitchen's page.
// At the page's foot, a chat with Wera on WhatsApp with the kitchen's name already
// typed — no database change, as *Hubo un problema* in Wera Cocina. ⚠️ The number
// here is a made-up one: the real one never enters this public repository.
// ============================================================================

const FAKE = '525500000000';
const SRC = fileURLToPath(new URL('../src', import.meta.url));
const read = (path: string) => readFileSync(join(SRC, path), 'utf8');
const COCINA_SRC = fileURLToPath(new URL('../../cocina/src', import.meta.url));

describe('Reportar esta cocina', () => {
  it('opens a chat with Wera, the kitchen named in the typed sentence', () => {
    const url = reportarUrl(FAKE, 'Fonda Doña Mari');
    expect(url.startsWith(`https://wa.me/${FAKE}?text=`)).toBe(true);
    const texto = decodeURIComponent(url.slice(url.indexOf('text=') + 5));
    expect(texto).toBe('Hola, quiero reportar la cocina «Fonda Doña Mari» en Wera.');
    expect(ES.pagina.reportar).toBe('Reportar esta cocina');
  });

  it('the kitchen’s route hands the page the link — none on a build without the support number', () => {
    const route = read('app/(vecino)/cocina/[id].tsx');
    expect(route).toMatch(/reportar=\{SUPPORT_WHATSAPP === null \? null : reportarUrl\(SUPPORT_WHATSAPP, cocina\.name\)\}/);
  });

  it('the page draws it at its foot, only when handed one', () => {
    const page = read('ui/PaginaDeCocina.tsx');
    expect(page).toMatch(/reportar = null,/);
    expect(page).toMatch(/\{reportar != null && \(/);
    // After everything else on the page: the last block before the scroll view closes.
    expect(page.indexOf('{reportar != null && (')).toBeGreaterThan(page.indexOf('ES.pagina.loQueSuele'));
  });

  it('Wera Cocina’s previews of her page never hand it one', () => {
    for (const screen of ['app/(cocina)/como-la-ven.tsx', 'app/(cocina)/ya-estas.tsx']) {
      expect(readFileSync(join(COCINA_SRC, screen), 'utf8'), screen).not.toMatch(/reportar=/);
    }
  });
});
