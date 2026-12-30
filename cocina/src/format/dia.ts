import { ES } from '@/strings';

/** *Mié 6 de enero*: a day that is not this week's needs its month. In the phone's own time. */
export function diaConMes(at: Date): string {
  return ES.fechas.dia(ES.fechas.dias[at.getDay()] ?? '', at.getDate()) + ES.fechas.deSuMes(ES.fechas.meses[at.getMonth()] ?? '');
}
