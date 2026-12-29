// Card 175: the ticket as a 58 mm printer takes it (`@/lib/escpos`), read back by the orders' own rules, and the printer this device keeps.
import { afterEach, describe, expect, it, vi } from 'vitest';

import { lienzo, TINTA } from '@/lib/dibujo';
import { escposDe, esperaDe, PAUSA_MS, TROZO } from '@/lib/escpos';
import { leerImpresora, MI_IMPRESORA, ponerImpresora } from '@/lib/miImpresora';
import { dibujaTicket, PAPEL_58, type Renglon } from '@/lib/ticket';

/** What the paper shows: `ESC @`, bands of `GS v 0`, `ESC d`. Anything else is an order the printer was not meant to get. */
function papel(b: Uint8Array) {
  const filas: number[][] = [];
  const fajas: number[] = [];
  expect([...b.subarray(0, 2)]).toEqual([0x1b, 0x40]);
  let i = 2;
  while (b[i] === 0x1d) {
    expect([...b.subarray(i, i + 4)]).toEqual([0x1d, 0x76, 0x30, 0]);
    const [ancho, alto] = [b[i + 4]! + b[i + 5]! * 256, b[i + 6]! + b[i + 7]! * 256];
    fajas.push(alto);
    i += 8;
    for (let y = 0; y < alto; y += 1, i += ancho) filas.push([...b.subarray(i, i + ancho)].flatMap((byte) => Array.from({ length: 8 }, (_, k) => (byte >> (7 - k)) & 1)));
  }
  expect([...b.subarray(i)]).toEqual([0x1b, 0x64, 4]);
  return { filas, fajas };
}

const hoja: readonly Renglon[] = [
  { k: 'titulo', texto: 'Cocina económica y antojitos La Güera de Santa María' },
  { k: 'raya' },
  ...Array.from({ length: 12 }, (): Renglon => ({ k: 'fila', texto: '2 × Enchiladas de mole con pollo y ajonjolí', monto: '$1,234.50' })),
  { k: 'total', texto: 'Total', monto: '$14,814' },
];

describe('the ticket on 58 mm paper', () => {
  it('⚠️ comes out point for point, in bands a small memory takes', () => {
    const l = dibujaTicket(hoja, PAPEL_58);
    const { filas, fajas } = papel(escposDe(l));
    expect(l.ancho).toBe(384);
    expect([filas.length, filas[0]!.length]).toEqual([l.alto, 384]);
    expect(filas.flat()).toEqual([...l.puntos].map((t) => (t >= 8 ? 1 : 0)));
    expect(fajas.length).toBeGreaterThan(1);
    expect(Math.max(...fajas)).toBe(128);
  });
  it('a width that is not whole bytes is filled with paper', () => {
    const l = lienzo(10, 1);
    l.puntos.fill(TINTA);
    expect(papel(escposDe(l)).filas).toEqual([[1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0]]);
  });
  it('nothing is drawn past the paper’s edges, and the letters are ink and not grey', () => {
    const l = dibujaTicket(hoja, PAPEL_58);
    expect(l.puntos.every((t, i) => t === 0 || (i % 384 >= 2 && i % 384 < 382))).toBe(true);
    const tinta = [...l.puntos].filter((t) => t > 0);
    expect(tinta.filter((t) => t >= 8).length / tinta.length).toBeGreaterThan(0.6);
  });
  it('the line stays open while it prints what it holds, and never for ever', () => {
    expect(esperaDe(0)).toBe(500);
    expect(esperaDe(10 * TROZO)).toBe(500 + 10 * PAUSA_MS);
    expect(esperaDe(10_000_000)).toBe(esperaDe(32 * 1024));
  });
});

describe('the printer this device keeps', () => {
  it('its address and its name; anything else is none', () => {
    const guardado = new Map<string, string>();
    const store = { getItem: (k: string) => guardado.get(k) ?? null, setItem: (k: string, v: string) => void guardado.set(k, v), removeItem: (k: string) => void guardado.delete(k) };
    ponerImpresora({ id: 'AA:BB', nombre: 'MTP-II' }, store);
    expect(leerImpresora(store.getItem(MI_IMPRESORA))).toEqual({ id: 'AA:BB', nombre: 'MTP-II' });
    ponerImpresora(null, store);
    expect(guardado.size).toBe(0);
    for (const malo of [null, '', '{', '[]', '{"id":""}', '{"id":3,"nombre":"x"}']) expect(leerImpresora(malo)).toBeNull();
  });
});

describe('from a browser', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    vi.resetModules();
  });
  const CUAL = { id: 'navegador', nombre: 'Impresora elegida' };
  const puerto = (escribe: (b: Uint8Array) => Promise<void>, abre: () => Promise<void> = async () => {}) => {
    const p = { cerrado: 0, olvidado: 0, writable: new WritableStream<Uint8Array>({ write: escribe }), open: abre, close: async () => void (p.cerrado += 1), forget: async () => void (p.olvidado += 1) };
    return p;
  };
  const con = async (serial: unknown) => {
    vi.useFakeTimers();
    vi.stubGlobal('navigator', serial === undefined ? {} : { serial });
    return import('@/lib/impresora.web');
  };
  const termina = async <T,>(hace: Promise<T>) => {
    await vi.runAllTimersAsync();
    return hace;
  };

  it('a browser with no serial port prints nothing and says so', async () => expect((await con(undefined)).SE_IMPRIME).toBe(false));
  it('sends every byte in order, and hangs up after', async () => {
    const llego: number[] = [];
    const p = puerto(async (b) => void llego.push(...b));
    const { mandar } = await con({ getPorts: async () => [p] });
    const datos = escposDe(dibujaTicket(hoja, PAPEL_58));
    expect(await termina(mandar(CUAL, datos))).toBe('mandada');
    expect(llego).toEqual([...datos]);
    expect(p.cerrado).toBe(1);
  });
  it('⚠️ off, out of paper, or no longer allowed: each says its own, and none waits for ever', async () => {
    const datos = new Uint8Array(5000);
    const apagada = puerto(async () => {}, async () => Promise.reject(new Error('off')));
    expect(await termina((await con({ getPorts: async () => [apagada] })).mandar(CUAL, datos))).toBe('noResponde');
    vi.resetModules();
    const sinPapel = puerto(() => new Promise(() => {}));
    expect(await termina((await con({ getPorts: async () => [sinPapel] })).mandar(CUAL, datos))).toBe('cortada');
    vi.resetModules();
    expect(await termina((await con({ getPorts: async () => [] })).mandar(CUAL, datos))).toBe('permiso');
  });
  it('choosing another forgets the one before; closing the window chooses none', async () => {
    const [antes, nueva] = [puerto(async () => {}), puerto(async () => {})];
    const { elegirEnNavegador } = await con({ getPorts: async () => [antes, nueva], requestPort: async () => nueva });
    expect(await elegirEnNavegador('Impresora elegida')).toEqual(CUAL);
    expect([antes.olvidado, nueva.olvidado]).toEqual([1, 0]);
    vi.resetModules();
    const cerrada = await con({ getPorts: async () => [], requestPort: async () => Promise.reject(new Error('closed')) });
    expect(await cerrada.elegirEnNavegador('x')).toBeNull();
  });
});
