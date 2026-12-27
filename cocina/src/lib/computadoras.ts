import type { ComputadoraRow } from '@/api/computadoras';
import { diaDe } from '@/lib/tarjeta';
import { clockOf } from '@/lib/ventana';
import { ES } from '@/strings';

const W = ES.computadoras;
const medianoche = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** *hoy a las 9:05*, *ayer a las 23:50*, *el 3 de noviembre a las 8:00* — on this device's clock. */
export function cuandoFue(iso: string, ahora: Date): string {
  const at = new Date(iso);
  const dias = Math.round((medianoche(ahora) - medianoche(at)) / 86_400_000);
  return W.aLas(dias <= 0 ? W.hoy : dias === 1 ? W.ayer : W.elDia(diaDe(at)), clockOf(at));
}

/** Under a computer's name in *Quién trabaja aquí*: who opened it, and its last handover. */
export function detalleDeComputadora(una: ComputadoraRow, ahora: Date): string {
  const uso = una.last_used_at === null ? W.sinEntregas : W.entrego(cuandoFue(una.last_used_at, ahora));
  return `${W.abrio(una.opened_by, cuandoFue(una.opened_at, ahora))}. ${uso}`;
}
