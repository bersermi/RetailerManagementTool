import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TODO_SI } from '@/api/poderes';
import { entrarConPin, salir, turnoAhora } from '@/lib/turno';

// Card 235: with her PIN, what she may do is known before she is inside.

const { openTurn, myPowers, closeTurn } = vi.hoisted(() => ({ openTurn: vi.fn(), myPowers: vi.fn(), closeTurn: vi.fn() }));
vi.mock('@/api/calls', () => ({ openTurn, myPowers, closeTurn, ponerTurno: () => undefined }));
vi.mock('@/lib/almacenDeCola', () => ({ almacenDeCola: () => ({ getItem: () => null, setItem: () => undefined, removeItem: () => undefined }) }));
vi.mock('@/lib/connectivityMonitor', () => ({ queued: () => undefined }));
vi.mock('@/lib/ids', () => ({ newId: () => `t${(turnos += 1)}` }));
let turnos = 0;

const DE = { usuario: 'pc1', cocina: 'k1', quien: { id: 'p1', nombre: 'Lupita' } } as Parameters<typeof entrarConPin>[0];

describe('with her PIN', () => {
  beforeEach(() => {
    salir();
    vi.clearAllMocks();
    openTurn.mockResolvedValue({ si: true });
    closeTurn.mockResolvedValue(undefined);
  });

  it('⚠️ nobody is inside until what she may do is read, in her own turn, and kept', async () => {
    const dentro: unknown[] = [];
    myPowers.mockImplementation(async (cocina: string, turno: string) => {
      dentro.push([cocina, turno === openTurn.mock.calls[0][0].id, turnoAhora()]);
      return TODO_SI;
    });
    const guardar = vi.fn(() => void dentro.push(turnoAhora()));
    expect(await entrarConPin(DE, '4821', guardar)).toEqual({ si: true });
    expect(dentro).toEqual([['k1', true, null], null]);
    expect(guardar).toHaveBeenCalledWith(turnoAhora(), TODO_SI);
    expect(turnoAhora()?.persona).toBe('p1');
  });

  it('not read, she is not in: the turn is closed and the failure told', async () => {
    myPowers.mockRejectedValue(new TypeError('Network request failed'));
    await expect(entrarConPin(DE, '4821', vi.fn())).rejects.toThrow('Network');
    expect([turnoAhora(), closeTurn.mock.calls.length]).toEqual([null, 1]);
  });

  it('a wrong PIN asks for nothing more', async () => {
    openTurn.mockResolvedValue({ si: false, porQue: 'pin', quedan: 2 });
    expect(await entrarConPin(DE, '0000', vi.fn())).toMatchObject({ si: false });
    expect([turnoAhora(), myPowers.mock.calls.length]).toEqual([null, 0]);
  });
});
