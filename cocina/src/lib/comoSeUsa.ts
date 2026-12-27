import type { FilaDeMenu } from '@/navigation/menu';
import { PASOS_DE, type ConAsiFunciona } from '@/lib/loQueUsas';
import { ES } from '@/strings';

// ============================================================================
// *CÓMO SE USA*, PURE: her rooms whose three pictures she may read again; once closed over a room they never come back there
// (`@/ui/AsiFunciona`). ⚠️ THE MENU'S OWN ROWS (`menuDe`), so it names nothing she has off nor what is not her post's.
// `test/comoSeUsa.test.ts` pins it.
// ============================================================================

export interface DeUnCuarto {
  readonly servicio: ConAsiFunciona;
  readonly titulo: string;
}

const tienePasos = (clave: string): clave is ConAsiFunciona => clave in PASOS_DE;

export function comoSeUsa(filas: readonly FilaDeMenu[], { ventas, equipo }: { readonly ventas: boolean; readonly equipo: boolean }): readonly DeUnCuarto[] {
  return [
    ...filas.flatMap(({ clave, label }) => {
      const servicio = clave === 'platillos' ? 'menu' : clave;
      return tienePasos(servicio) ? [{ servicio, titulo: label }] : [];
    }),
    ...(ventas ? [{ servicio: 'ventas' as const, titulo: ES.ventas.titulo }] : []),
    ...(equipo ? [{ servicio: 'equipo' as const, titulo: ES.personas.titulo }] : []),
  ];
}
