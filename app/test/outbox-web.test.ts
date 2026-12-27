import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { QueuedWrite } from '@/api/outbox';

// The computer's queue (`@/lib/outboxDb.web`): the phone's rules, whose each row is, and the
// disk it waits for. The disk is a stand-in here; a real browser is `scripts/web`'s to drive.
const disco = vi.hoisted(() => ({ notas: new Map<string, object>(), precios: new Map<string, object>(), lleno: false }));

vi.mock('@/lib/gaveta', () => ({
  gaveta: () => ({
    leer: async (cajon: 'notas' | 'precios') => [...disco[cajon].values()],
    poner: async (cajon: 'notas' | 'precios', fila: { id: string }) => {
      if (disco.lleno) throw new Error('QuotaExceededError');
      disco[cajon].set(fila.id, fila);
    },
    cambiar: async (cajon: 'notas' | 'precios', id: string, cambio: object) => {
      const antes = disco[cajon].get(id);
      if (antes !== undefined) disco[cajon].set(id, { ...antes, ...cambio });
    },
    quitar: async (cajon: 'notas' | 'precios', id: string) => void disco[cajon].delete(id),
  }),
}));

const venta = (n: number): QueuedWrite => ({
  id: `00000000-0000-4000-8000-00000000000${n}`,
  workspaceId: '00000000-0000-4000-8000-0000000000aa',
  kind: 'sale',
  payload: {},
  state: 'pending',
  attempts: 0,
  queuedAt: `2026-12-26T10:00:0${n}.000Z`,
});

async function abrir() {
  vi.resetModules();
  const cola = await import('@/lib/outboxDb.web');
  await cola.cargar();
  return cola;
}

describe('the queue on a computer', () => {
  beforeEach(() => {
    disco.notas.clear();
    disco.precios.clear();
    disco.lleno = false;
  });

  it('is on the disk when it says so, and there after the browser is opened again', async () => {
    const antes = await abrir();
    antes.setPersona('ana');
    antes.enqueue(antes.outboxDb(), venta(1));
    antes.enqueue(antes.outboxDb(), venta(1));
    await antes.enDisco(venta(1).id);
    expect(disco.notas.size).toBe(1);

    const despues = await abrir();
    despues.setPersona('ana');
    expect(despues.readQueue(despues.outboxDb()).map((w) => w.id)).toEqual([venta(1).id]);
    despues.forget(despues.outboxDb(), venta(1).id);
    await vi.waitFor(() => expect(disco.notas.size).toBe(0));
  });

  it('never hands one person’s sale to the next one who signs in', async () => {
    const cola = await abrir();
    cola.setPersona('ana');
    cola.enqueue(cola.outboxDb(), venta(1));
    cola.setPersona('beto');
    expect(cola.readQueue(cola.outboxDb())).toEqual([]);
    expect(cola.porEnviar()).toBe(0);
    cola.setPersona('ana');
    expect(cola.porEnviar()).toBe(1);
  });

  it('drops a write that waits, never one on its way', async () => {
    const cola = await abrir();
    cola.setPersona('ana');
    cola.enqueue(cola.outboxDb(), venta(1));
    cola.settle(cola.outboxDb(), venta(1).id, 'flushing', 1);
    expect(cola.drop(cola.outboxDb(), venta(1).id)).toBe(false);
    cola.settle(cola.outboxDb(), venta(1).id, 'pending', 1);
    expect(cola.drop(cola.outboxDb(), venta(1).id)).toBe(true);
  });

  it('says when there is no room, and still holds the sale to send it', async () => {
    const cola = await abrir();
    cola.setPersona('ana');
    disco.lleno = true;
    cola.enqueue(cola.outboxDb(), venta(1));
    await expect(cola.enDisco(venta(1).id)).rejects.toThrow('Quota');
    expect(cola.noGuarda()).toBe(true);
    expect(cola.porEnviar()).toBe(1);
  });

  it('hands what the counter left unsent to its next opening, at the same shop and to nobody else', async () => {
    const cola = await abrir();
    const tienda = venta(1).workspaceId;
    const ids = () => cola.readQueue(cola.outboxDb()).map((w) => w.id);
    cola.setPersona('ana');
    cola.enqueue(cola.outboxDb(), venta(1));
    cola.setPersona('mostrador-1', true);
    cola.enqueue(cola.outboxDb(), venta(2));
    expect(cola.delMostrador()).toBe(1);

    cola.setPersona('ana');
    cola.adoptar(tienda);
    expect(ids()).toEqual([venta(1).id]);

    cola.setPersona('mostrador-2', true);
    cola.adoptar('00000000-0000-4000-8000-0000000000bb');
    expect(ids()).toEqual([]);
    cola.adoptar(tienda);
    expect(ids()).toEqual([venta(2).id]);
    await vi.waitFor(() => expect(disco.notas.get(venta(2).id)).toMatchObject({ persona: 'mostrador-2', mostrador: true }));
  });
});
