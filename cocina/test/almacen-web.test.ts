// ============================================================================
// HER QUEUE ON A COMPUTER (`@/lib/almacenDeCola.web`): one window holds it, what an earlier
// visit left is read before anything is marked, and a full disk is never silent.
// ============================================================================

import { beforeEach, describe, expect, it, vi } from 'vitest';

const disco = new Map<string, { id: string; texto: string }>();
let sinLugar = false;

vi.mock('@/lib/gaveta', () => ({
  gaveta: () => ({
    leer: async () => [...disco.values()],
    poner: async (_cajon: string, fila: { id: string; texto: string }) => {
      if (sinLugar) throw new Error('QuotaExceededError');
      disco.set(fila.id, fila);
    },
    quitar: async (_cajon: string, id: string) => void disco.delete(id),
  }),
}));

/** The browser's lock: one holder, the rest in line. */
function candados() {
  let turno: Promise<unknown> = Promise.resolve();
  const cierres: (() => void)[] = [];
  return {
    cerrarVentana: () => cierres.shift()?.(),
    request: (_nombre: string, tarea: () => Promise<unknown>) => {
      const cierre = new Promise<void>((listo) => cierres.push(listo));
      turno = turno.then(() => Promise.race([tarea(), cierre]));
      return turno;
    },
  };
}

const ventana = async () => {
  vi.resetModules();
  return import('@/lib/almacenDeCola.web');
};
const respiro = () => new Promise((listo) => setTimeout(listo, 5));

describe('her queue on a computer', () => {
  beforeEach(() => {
    disco.clear();
    sinLugar = false;
  });

  it('is read from the disk before the window says it is ready', async () => {
    vi.stubGlobal('navigator', { locks: candados() });
    disco.set('cola', { id: 'cola', texto: 'lo de ayer' });
    const una = await ventana();
    await una.tomarCola();
    expect(una.almacenDeCola().getItem('cola')).toBe('lo de ayer');
  });

  it('is held by one window, and the next reads what that one left', async () => {
    const locks = candados();
    vi.stubGlobal('navigator', { locks });
    const primera = await ventana();
    await primera.tomarCola();
    const segunda = await ventana();
    let suya = false;
    void segunda.tomarCola().then(() => {
      suya = true;
    });
    primera.almacenDeCola().setItem('cola', 'una entrega');
    await respiro();
    expect(suya).toBe(false);
    locks.cerrarVentana();
    await respiro();
    expect(suya).toBe(true);
    expect(segunda.almacenDeCola().getItem('cola')).toBe('una entrega');
  });

  it('says so when this computer cannot keep it', async () => {
    vi.stubGlobal('navigator', { locks: candados() });
    const una = await ventana();
    await una.tomarCola();
    const oyente = vi.fn();
    una.alFallar(oyente);
    sinLugar = true;
    una.almacenDeCola().setItem('cola', 'una entrega');
    await respiro();
    expect(una.noGuarda()).toBe(true);
    expect(oyente).toHaveBeenCalledTimes(1);
  });
});
