import { APPS_DE_REPARTO, renglonesNuevosOf } from '@/api/pedidos';
import { guardarAMedias, leerAMedias } from '@/lib/aMedias';
import type { DeviceStore } from '@/lib/store';
import { COMO_VA, TIPOS_DE_VENTA, type Carro, type ComoVa, type Descuento } from '@/lib/vender';

// THE ACCOUNT SHE IS IN THE MIDDLE OF, so that going to see an order, or the phone closing the app, does not lose it. Card 140
// of the board. ⚠️ On this phone alone (`@/lib/aMedias`): nothing of it was ever an order.

export interface EnCurso {
  readonly carro: Carro;
  readonly como: ComoVa;
}

const NADA: EnCurso = { carro: [], como: COMO_VA };
const clave = (cocina: string): string => `pedido:${cocina}`;

export function enCurso(cocina: string, ahora = new Date(), store?: DeviceStore): EnCurso {
  return enCursoOf(leerAMedias(clave(cocina), ahora, store)?.que, ahora) ?? NADA;
}

export function guardarEnCurso(cocina: string, algo: EnCurso, ahora = new Date(), store?: DeviceStore): void {
  guardarAMedias(clave(cocina), JSON.stringify(algo) === JSON.stringify(NADA) ? null : algo, ahora, store);
}

/** Read back; anything that is not whole is nothing. ⚠️ An hour already past is no hour. */
function enCursoOf(v: unknown, ahora: Date): EnCurso | null {
  const { carro, como } = (v ?? {}) as { carro?: unknown; como?: Record<string, unknown> | null };
  const suyo = renglonesNuevosOf(carro);
  const tipo = TIPOS_DE_VENTA.find((t) => t === como?.tipo);
  if (suyo === null || !como || tipo === undefined || typeof como.nombre !== 'string') return null;
  const paraLas = typeof como.paraLas === 'string' ? new Date(como.paraLas) : null;
  return {
    carro: suyo,
    como: {
      tipo,
      app: APPS_DE_REPARTO.find((a) => a === como.app) ?? null,
      nombre: como.nombre,
      paraLas: paraLas !== null && paraLas.getTime() > ahora.getTime() ? paraLas : null,
      descuento: descuentoOf(como.descuento),
      ...(como.promo === null || typeof como.promo === 'string' ? { promo: como.promo } : null),
    },
  };
}

function descuentoOf(v: unknown): Descuento | null {
  const { cuanto, porque } = (v ?? {}) as { cuanto?: { porciento?: unknown; centavos?: unknown } | null; porque?: unknown };
  if (typeof porque !== 'string') return null;
  if (Number.isSafeInteger(cuanto?.porciento)) return { cuanto: { porciento: cuanto?.porciento as number }, porque };
  return Number.isSafeInteger(cuanto?.centavos) ? { cuanto: { centavos: cuanto?.centavos as number }, porque } : null;
}
