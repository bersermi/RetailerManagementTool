import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { paginasQueSeQuedan } from '@/navigation/debajo';

// wera-mx/pendientes#236: the first slide on *Cobrar* after signing in went back instead of charging.

const quedan = (...names: string[]) => paginasQueSeQuedan(names.map((name) => ({ name })))?.map((r) => r.name) ?? null;

describe('what stays under the screen she sees', () => {
  it('leaves nothing from before signing in under the shop', () => {
    expect(quedan('(auth)/hola', '(tabs)')).toEqual(['(tabs)']);
    expect(quedan('(auth)/hola', '(auth)/entrar', '(tabs)')).toEqual(['(tabs)']);
    expect(quedan('(auth)/hola', '(onboarding)/bienvenida', '(tabs)')).toEqual(['(tabs)']);
    expect(quedan('(auth)/hola', '(auth)/entrar', 'auth/callback', '(tabs)')).toEqual(['(tabs)']);
  });

  it('leaves no older shop under the shop', () => {
    expect(quedan('(tabs)', '(auth)/hola', '(tabs)')).toEqual(['(tabs)']);
    expect(quedan('(tabs)', '(tabs)')).toEqual(['(tabs)']);
  });

  it('leaves no shop under the way in, once she signs out', () => {
    expect(quedan('(tabs)', '(auth)/hola')).toEqual(['(auth)/hola']);
    expect(quedan('(tabs)', 'ajustes', '(auth)/hola')).toEqual(['(auth)/hola']);
    expect(quedan('(auth)/hola', '(onboarding)/bienvenida')).toEqual(['(onboarding)/bienvenida']);
  });

  it('moves nothing where back is what she expects', () => {
    expect(quedan('(tabs)')).toBeNull();
    expect(quedan('(auth)/hola', '(auth)/entrar')).toBeNull();
    expect(quedan('(tabs)', 'productos', 'ficha/[id]', 'precios/[id]')).toBeNull();
    expect(quedan('(tabs)', 'ajustes')).toBeNull();
    expect(quedan()).toBeNull();
  });

  it('keeps the shop under a page opened over it, without the way in', () => {
    expect(quedan('(auth)/hola', '(tabs)', 'documentos')).toEqual(['(tabs)', 'documentos']);
  });
});

describe('a slide that does something else is never «back»', () => {
  const layout = readFileSync(join(__dirname, '../src/app/_layout.tsx'), 'utf8');

  it('the shop takes no back gesture, and the guard is asked what stays', () => {
    expect(layout).toMatch(/<Stack\.Screen name="\(tabs\)" options=\{\{ gestureEnabled: false \}\} \/>/);
    expect(layout).toMatch(/= paginasQueSeQuedan[<(]/);
  });

  it('the cost chart, read by sliding a finger, goes back from the edge only', () => {
    expect(layout).toMatch(/<Stack\.Screen name="costos\/\[id\]" options=\{\{ fullScreenGestureEnabled: false \}\} \/>/);
  });
});
