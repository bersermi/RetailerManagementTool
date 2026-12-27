import { COMO_VA, type Carro, type ComoVa } from '@/lib/vender';

// THE ACCOUNT SHE IS IN THE MIDDLE OF, so that going to see an order and coming back does not lose it. Card 140 of the
// board. ⚠️ In this phone's memory alone: closed, the app forgets it, and nothing of it was ever an order.

export interface EnCurso {
  readonly carro: Carro;
  readonly como: ComoVa;
}

const suyas = new Map<string, EnCurso>();

export function enCurso(cocina: string): EnCurso {
  return suyas.get(cocina) ?? { carro: [], como: COMO_VA };
}

export function guardarEnCurso(cocina: string, algo: EnCurso): void {
  suyas.set(cocina, algo);
}
