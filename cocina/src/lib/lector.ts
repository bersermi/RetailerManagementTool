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
// ⚠️ SINCE card wera-mx/pendientes#55 IT READS TWO CODES: that seal, and a customer's card
// (`WERA1:v:…`, `@/lib/codigo`), whose `:` and `-` are put back by their place, the same way.
// Tried here with typed keys; NOT YET with a real reader.
// ============================================================================

import { useEffect, useRef } from 'react';

import { CAMPOS_DEL_SELLO, SELLO_FORMA } from '@/api/sello';
import { leerQR } from '@/lib/codigo';
import { useTeclas } from '@/lib/teclas';

export const PAUSA_MS = 350;

export interface Lectura {
  readonly texto: string;
  readonly en: number;
}

/** What a box waits for: how it begins, and the code once what was typed holds it whole. */
export interface FormaLeida {
  readonly inicia: string;
  readonly entera: (texto: string) => string | null;
  /** Whole already, though more may still come: taken at the reader's Enter, or when it stops. */
  readonly quiza?: (texto: string) => string | null;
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

/**
 * A customer's card code in what was typed, or `null` while it is not whole. ⚠️ HER REWARD'S CODE BEGINS AS
 * HER CARD'S and goes on (`:<reward>`), so the shorter one is only taken once the reader stops (`quiza`).
 */
export function clienteEn(texto: string): string | null {
  const signos = /^wera1([^0-9a-z])v\1[0-9a-f]{8}([^0-9a-z])/i.exec(texto);
  if (signos === null) return null;
  const derecho = texto.split(signos[1]).join(':').split(signos[2]).join('-').toLowerCase().replace(/^wera1/, 'WERA1');
  return leerQR(derecho) === null ? null : derecho;
}

export const DE_UN_APARTADO: FormaLeida = { inicia: SELLO_FORMA.charAt(0), entera: selloEn };
export const DE_UN_CLIENTE: FormaLeida = {
  inicia: 'w',
  entera: (texto) => (leerQR(clienteEn(texto) ?? '')?.premio === undefined ? null : clienteEn(texto)),
  quiza: clienteEn,
};

/** One key, after what the reader has typed so far. */
export function leerTecla(antes: Lectura | null, key: string, ahora: number, forma: FormaLeida = DE_UN_APARTADO): Paso {
  const lectura = antes !== null && ahora - antes.en <= PAUSA_MS ? antes : null;
  // Shift comes before the *W* a customer's code begins with, and is nobody's.
  if (lectura === null && key.toLowerCase() !== forma.inicia) return { tipo: 'suelta' };
  if (key === 'Enter') return { tipo: 'entera', texto: forma.quiza?.(lectura?.texto ?? '') ?? lectura?.texto ?? '' };
  // Shift, on its way to a sign.
  if (key.length !== 1) return { tipo: 'sigue', lectura: { texto: lectura?.texto ?? '', en: ahora } };
  const texto = (lectura?.texto ?? '') + key;
  const entero = forma.entera(texto);
  return entero === null ? { tipo: 'sigue', lectura: { texto, en: ahora } } : { tipo: 'entera', texto: entero };
}

/** While `activo`: a person's keys go to `onTecla`, and a reader's text to `onLeido`. */
export function useLector(activo: boolean, onTecla: (key: string) => boolean, onLeido: (texto: string) => void, forma: FormaLeida = DE_UN_APARTADO): void {
  const lectura = useRef<Lectura | null>(null);
  // ⚠️ The Enter a reader ends with comes after the seal is whole: it must not press *Ya cobré y lo entregué*.
  const enteraEn = useRef(Number.NEGATIVE_INFINITY);
  const espera = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(espera.current), []);
  useTeclas((key) => {
    if (!activo) return false;
    const ahora = performance.now();
    if (key === 'Enter' && ahora - enteraEn.current <= PAUSA_MS) return true;
    const paso = leerTecla(lectura.current, key, ahora, forma);
    lectura.current = paso.tipo === 'sigue' ? paso.lectura : null;
    clearTimeout(espera.current);
    const quiza = paso.tipo === 'sigue' ? (forma.quiza?.(paso.lectura.texto) ?? null) : null;
    if (quiza !== null) {
      espera.current = setTimeout(() => {
        lectura.current = null;
        onLeido(quiza);
      }, PAUSA_MS);
    }
    if (paso.tipo === 'suelta') return onTecla(key);
    if (paso.tipo === 'entera') {
      enteraEn.current = ahora;
      onLeido(paso.texto);
    }
    return true;
  });
}
