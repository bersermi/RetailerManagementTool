// ============================================================================
// A KITCHEN'S MENU, READ OUT OF THE TEXT SHE WROTE. Card 75 of the board, on `0109`: she pastes
// what she sends on WhatsApp, the database keeps it as written, and this decides what each line
// is — for a neighbour's phone here, and for her own preview in Wera Cocina
// (`cocina/src/vecinos/menu.ts`, this file's copy, held to it by `cocina/test/vecinos.test.ts`).
//
//   # Desayunos                                   a section
//   Chilaquiles - verdes o rojos, con huevo $75   a dish: its name, what follows the dash, its price
//   Molletes $45
//
// ⚠️ NO LINE IS LOST, AND NO PRICE IS GUESSED: a line is split only when it reads one way. Two
// amounts (*Chico $45 Grande $60*), a price a word belongs to (*3 por $50*, *desde $80*, *+ $10*), or
// an amount with no `$` and no *pesos* (*Refresco 600*) is shown as she wrote it.
// ⚠️ THE PRICE IS WORDS: nothing here is reserved or charged.
// ============================================================================

import { formatMXN } from '@/format/mxn';
import { ES } from '@/strings';

/** One line of her menu. `precio` in integer centavos, `null` when the line shows as written. */
export interface RenglonDeMenu {
  readonly nombre: string;
  readonly descripcion: string | null;
  readonly precio: number | null;
}

/** One section, in her order; `titulo` is `null` for what she wrote before her first `#`. */
export interface SeccionDeMenu {
  readonly titulo: string | null;
  readonly renglones: readonly RenglonDeMenu[];
}

/** How many lines her page shows before *Ver todo el menú*. */
export const RENGLONES_A_LA_VISTA = 6;

/** An amount at the end of a line: `$75`, `$ 1,200.50`, `75 pesos`. */
const MONTO = '(\\d{1,3}(?:,\\d{3})+|\\d{1,5})(?:\\.(\\d{2}))?';
const PRECIO_AL_FINAL = new RegExp(`^(.*?)(?:\\$\\s?${MONTO}(?:\\s?(?:pesos|mxn))?|(?<![\\d.,$])${MONTO}\\s?(?:pesos|mxn))\\.?$`, 'i');

/** Every amount a line names, to see that there is only one. */
const MONTOS = /\$\s?\d[\d,.]*(?:\s?(?:pesos|mxn)\b)?|\d[\d,.]*\s?(?:pesos|mxn)\b/gi;

/** A word or a sign before the price that changes what it means: *3 por $50*, *desde $80*, *+ $10*, *~$90*. */
const PRECIO_DE_ALGO = /(?:^|[\s\d])(?:x|por|a|de|desde|hasta|o|y|u|más|mas)$|[+/~]$/iu;

/** What joins a name to its price: dots, a dash, a colon. */
const UNION_AL_FINAL = /[\s.…:=\-–—]+$/u;

function renglonDe(linea: string): RenglonDeMenu {
  const escrito: RenglonDeMenu = { nombre: linea, descripcion: null, precio: null };
  const cuantos = linea.match(MONTOS)?.length ?? 0;
  if (cuantos > 1) return escrito;

  let resto = linea;
  let precio: number | null = null;
  const m = PRECIO_AL_FINAL.exec(linea);
  if (m !== null) {
    const antes = m[1].replace(UNION_AL_FINAL, '');
    // A letter touching the sign (*US$20*) is another currency's or a typo; a joining word is a deal's.
    const pegado = /[\p{L}\d]$/u.test(m[1]);
    if (antes === '' || pegado || PRECIO_DE_ALGO.test(antes)) return escrito;
    const pesos = Number((m[2] ?? m[4]).replace(/,/g, ''));
    precio = pesos * 100 + Number(m[3] ?? m[5] ?? '0');
    resto = antes;
  }

  const guion = /^(.*?\S)\s+[-–—]\s+(\S.*)$/u.exec(resto);
  if (guion !== null) return { nombre: guion[1], descripcion: guion[2], precio };
  return { nombre: resto, descripcion: null, precio };
}

/** A line as it is read: one kind of space, no WhatsApp bold (`*así*`), no bullet before it. */
function limpia(linea: string): string {
  return linea
    .replace(/[\u200B-\u200D\u2060\uFEFF](?!\p{Extended_Pictographic})/gu, '')
    .replace(/\s+/g, ' ')
    .replace(/\*(\S(?:[^*]*\S)?)\*/g, '$1')
    .trim()
    .replace(/^(?:[•·▪◦●○‣⁃►▸➤✓✔*\-–—]\s+)+/u, '')
    .trim();
}

/** Her menu, section by section — `[]` for a text with nothing in it. */
export function menuDe(texto: string): SeccionDeMenu[] {
  const secciones: { titulo: string | null; renglones: RenglonDeMenu[] }[] = [];
  for (const cruda of texto.split(/\r\n?|\n/)) {
    const linea = limpia(cruda);
    if (linea === '') continue;
    // `#1 Combo $50` is a dish she numbered; `# Desayunos` and `#Desayunos` open a section.
    const titulo = /^#+(?!\s*\d+\s)\s*(\S.*)$/u.exec(linea);
    if (titulo !== null) {
      secciones.push({ titulo: titulo[1], renglones: [] });
      continue;
    }
    if (secciones.length === 0) secciones.push({ titulo: null, renglones: [] });
    secciones[secciones.length - 1].renglones.push(renglonDe(linea));
  }
  return secciones;
}

/** What her page shows first: her first sections, up to `RENGLONES_A_LA_VISTA` lines; `hayMas` opens the rest. */
export function aLaVista(menu: readonly SeccionDeMenu[], cuantos = RENGLONES_A_LA_VISTA): { readonly secciones: readonly SeccionDeMenu[]; readonly hayMas: boolean } {
  const secciones: SeccionDeMenu[] = [];
  let quedan = cuantos;
  for (const seccion of menu) {
    if (quedan === 0) return { secciones, hayMas: true };
    const renglones = seccion.renglones.slice(0, quedan);
    secciones.push({ titulo: seccion.titulo, renglones });
    quedan -= renglones.length;
    if (renglones.length < seccion.renglones.length) return { secciones, hayMas: true };
  }
  return { secciones, hayMas: false };
}

export function precioDeMenu(centavos: number): string {
  return formatMXN(centavos);
}

/** *Actualizado el 12 de enero*, with its year when it is not this one's — an old menu says so. */
export function actualizadoTexto(dia: string, ahora: Date): string {
  const [anio, mes, numero] = dia.split('-').map(Number);
  const mesNombre = ES.cerca.meses[mes - 1];
  return anio === ahora.getFullYear() ? ES.pagina.menuActualizado(numero, mesNombre) : ES.pagina.menuActualizadoEn(numero, mesNombre, anio);
}
