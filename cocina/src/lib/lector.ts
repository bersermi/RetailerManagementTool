// ============================================================================
// A QR READER AT THE COUNTER (card wera-mx/pendientes#54). It is a keyboard to the computer: it
// types the ticket's seal (`@/api/sello`) and, most of them, Enter. This tells it from a person
// typing three digits, with no window to open and nothing to click first.
//
// ⚠️ A SEAL BEGINS WITH A LETTER AND A CODE HAS NONE: from an *s* the keys are the reader's until
// the seal is whole, or until a third of a second passes with no key.
// ⚠️⚠️ THE READER TYPES AN ENGLISH KEYBOARD'S KEYS, so on a Spanish one the seal's `|` arrives as
// another sign. Its place never changes, so the sign after *s1* is read as `|` wherever it is. A
// seal read wrong is only refused: its last field is checked against the kitchen's own secret.
// Tried here with typed keys; NOT YET with a real reader.
// ============================================================================

import { useRef } from 'react';

import { CAMPOS_DEL_SELLO, SELLO_FORMA } from '@/api/sello';
import { useTeclas } from '@/lib/teclas';

export const PAUSA_MS = 350;

export interface Lectura {
  readonly texto: string;
  readonly en: number;
}

export type Paso =
  /** Not the reader's: the box may use the key. */
  | { readonly tipo: 'suelta' }
  | { readonly tipo: 'sigue'; readonly lectura: Lectura }
  | { readonly tipo: 'entera'; readonly texto: string };

/** The seal in what was typed, or `null` while it is not whole. */
export function selloEn(texto: string): string | null {
  const signo = texto.charAt(SELLO_FORMA.length);
  if (!texto.startsWith(SELLO_FORMA) || signo === '' || /[0-9a-z]/i.test(signo)) return null;
  const campos = texto.split(signo);
  return campos.length === CAMPOS_DEL_SELLO && /^[0-9a-f]{20}$/.test(campos[CAMPOS_DEL_SELLO - 1]) ? campos.join('|') : null;
}

/** One key, after what the reader has typed so far. */
export function leerTecla(antes: Lectura | null, key: string, ahora: number): Paso {
  const lectura = antes !== null && ahora - antes.en <= PAUSA_MS ? antes : null;
  if (lectura === null && key !== SELLO_FORMA.charAt(0)) return { tipo: 'suelta' };
  if (key === 'Enter') return { tipo: 'entera', texto: lectura?.texto ?? '' };
  // Shift, on its way to a sign.
  if (key.length !== 1) return { tipo: 'sigue', lectura: { texto: lectura?.texto ?? '', en: ahora } };
  const texto = (lectura?.texto ?? '') + key;
  const sello = selloEn(texto);
  return sello === null ? { tipo: 'sigue', lectura: { texto, en: ahora } } : { tipo: 'entera', texto: sello };
}

/** While `activo`: a person's keys go to `onTecla`, and a reader's text to `onLeido`. */
export function useLector(activo: boolean, onTecla: (key: string) => boolean, onLeido: (texto: string) => void): void {
  const lectura = useRef<Lectura | null>(null);
  // ⚠️ The Enter a reader ends with comes after the seal is whole: it must not press *Ya cobré y lo entregué*.
  const enteraEn = useRef(Number.NEGATIVE_INFINITY);
  useTeclas((key) => {
    if (!activo) return false;
    const ahora = performance.now();
    if (key === 'Enter' && ahora - enteraEn.current <= PAUSA_MS) return true;
    const paso = leerTecla(lectura.current, key, ahora);
    lectura.current = paso.tipo === 'sigue' ? paso.lectura : null;
    if (paso.tipo === 'suelta') return onTecla(key);
    if (paso.tipo === 'entera') {
      enteraEn.current = ahora;
      onLeido(paso.texto);
    }
    return true;
  });
}
