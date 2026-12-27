import LETRAS from '@/lib/letrasDelTicket.json';

// ============================================================================
// A SHEET OF PAPER DRAWN BY THE APP ITSELF, AND ITS PNG. Card wera-mx/pendientes E2-10.
//
// ⚠️ NO PHONE'S BUILD CARRIES A MODULE THAT TURNS A SCREEN INTO A PICTURE, and a new one waits for a new
// store version. So the letters are filled here, from Archivo's own outlines (`scripts/letras-del-ticket.py`),
// and the same ticket comes out of an iPhone, an Android and a computer. `test/ticket.test.ts` reads it back.
// ⚠️ An emoji or a letter Archivo lacks is left out, never drawn as a box.
// ============================================================================

export type Corte = 'texto' | 'titulo';

/** 0 is paper, `TINTA` is ink: sixteen steps, four bits a point. */
export const TINTA = 15;

export interface Lienzo {
  readonly ancho: number;
  readonly alto: number;
  readonly puntos: Uint8Array;
}

export function lienzo(ancho: number, alto: number): Lienzo {
  return { ancho, alto, puntos: new Uint8Array(ancho * alto) };
}

interface Letra {
  readonly avance: number;
  readonly contornos: readonly (readonly number[])[];
}

const { em: EM } = LETRAS;
const DE_CORTE: Readonly<Record<Corte, Readonly<Record<string, readonly (string | number)[]>>>> = LETRAS;
const leidas = new Map<string, Letra | null>();

function letraDe(corte: Corte, c: string): Letra | null {
  const cual = corte + c;
  const ya = leidas.get(cual);
  if (ya !== undefined) return ya;
  const cruda = Object.hasOwn(DE_CORTE[corte], c) ? DE_CORTE[corte][c] : undefined;
  const letra = cruda === undefined ? null : { avance: avanceDe(corte, c, Number(cruda[0])), contornos: String(cruda[1]).split('|').filter((t) => t !== '').map(puntosDe) };
  leidas.set(cual, letra);
  return letra;
}

/** ⚠️ Every figure as wide as the 0, so the amounts keep their column. */
function avanceDe(corte: Corte, c: string, suyo: number): number {
  return c >= '0' && c <= '9' ? Number(DE_CORTE[corte]['0']?.[0] ?? suyo) : suyo;
}

function puntosDe(contorno: string): readonly number[] {
  const n = contorno.split(' ').map(Number);
  for (let i = 2; i < n.length; i += 1) n[i] = (n[i] ?? 0) + (n[i - 2] ?? 0);
  return n;
}

/** What can be written of it: accents joined, a letter with no outline without its accent or not at all, spaces single. */
export function seEscribe(texto: string, corte: Corte = 'texto'): string {
  let sale = '';
  for (const c of texto.normalize('NFC').replace(/\s+/g, ' ')) {
    if (letraDe(corte, c) !== null) sale += c;
    else {
      const sin = c.normalize('NFD').charAt(0);
      if (letraDe(corte, sin) !== null) sale += sin;
    }
  }
  return sale.replace(/ +/g, ' ').trim();
}

export function anchoDe(texto: string, corte: Corte, talla: number): number {
  let suma = 0;
  for (const c of texto) suma += letraDe(corte, c)?.avance ?? 0;
  return (suma * talla) / EM;
}

/** Cut into lines no wider than `cabe`; a word longer than one is cut where it ends. */
export function enLineas(texto: string, corte: Corte, talla: number, cabe: number): readonly string[] {
  const lineas: string[] = [];
  let linea = '';
  for (const palabra of texto.split(' ')) {
    const junta = linea === '' ? palabra : `${linea} ${palabra}`;
    if (anchoDe(junta, corte, talla) <= cabe) {
      linea = junta;
      continue;
    }
    if (linea !== '') lineas.push(linea);
    linea = '';
    for (const c of palabra) {
      if (linea !== '' && anchoDe(linea + c, corte, talla) > cabe) {
        lineas.push(linea);
        linea = '';
      }
      linea += c;
    }
  }
  return linea === '' ? lineas : [...lineas, linea];
}

/** Rows read inside each point's height, so a slanted edge is soft. */
const PASADAS = 4;

/** One line of letters, its base at `y`; `fuerza` is how dark. */
export function escribe(l: Lienzo, texto: string, corte: Corte, talla: number, x: number, y: number, fuerza: number = TINTA): void {
  const escala = talla / EM;
  let en = x;
  for (const c of texto) {
    const letra = letraDe(corte, c);
    if (letra === null) continue;
    llena(l, letra.contornos, escala, en, y, fuerza);
    en += letra.avance * escala;
  }
}

function llena(l: Lienzo, contornos: Letra['contornos'], escala: number, x: number, y: number, fuerza: number): void {
  // Its sides: where each starts and ends going down, and which way it was drawn.
  const lados: { readonly desde: number; readonly hasta: number; readonly x: number; readonly corre: number; readonly va: number }[] = [];
  let izq = Infinity;
  let der = -Infinity;
  let arriba = Infinity;
  let abajo = -Infinity;
  for (const p of contornos) {
    for (let i = 0; i < p.length; i += 2) {
      const j = (i + 2) % p.length;
      const [ax, ay, bx, by] = [x + p[i]! * escala, y - p[i + 1]! * escala, x + p[j]! * escala, y - p[j + 1]! * escala];
      izq = Math.min(izq, ax);
      der = Math.max(der, ax);
      if (ay === by) continue;
      const corre = (bx - ax) / (by - ay);
      lados.push(ay < by ? { desde: ay, hasta: by, x: ax, corre, va: 1 } : { desde: by, hasta: ay, x: bx, corre, va: -1 });
      arriba = Math.min(arriba, ay, by);
      abajo = Math.max(abajo, ay, by);
    }
  }
  if (lados.length === 0) return;
  const x0 = Math.max(0, Math.floor(izq));
  const cubre = new Float32Array(Math.max(0, Math.min(l.ancho, Math.ceil(der) + 1) - x0));
  for (let fila = Math.max(0, Math.floor(arriba)); fila < Math.min(l.alto, Math.ceil(abajo)); fila += 1) {
    cubre.fill(0);
    for (let k = 0; k < PASADAS; k += 1) {
      const aqui = fila + (k + 0.5) / PASADAS;
      const cruces = lados
        .filter((s) => s.desde <= aqui && aqui < s.hasta)
        .map((s) => ({ x: s.x + (aqui - s.desde) * s.corre - x0, va: s.va }))
        .sort((a, b) => a.x - b.x);
      let dentro = 0;
      cruces.forEach((c, i) => {
        dentro += c.va;
        const sigue = cruces[i + 1];
        if (dentro !== 0 && sigue !== undefined) tramo(cubre, c.x, sigue.x);
      });
    }
    for (let i = 0; i < cubre.length; i += 1) {
      const tono = Math.round((Math.min(PASADAS, cubre[i]!) / PASADAS) * fuerza);
      const donde = fila * l.ancho + x0 + i;
      if (tono > l.puntos[donde]!) l.puntos[donde] = tono;
    }
  }
}

function tramo(cubre: Float32Array, desde: number, hasta: number): void {
  const a = Math.max(0, desde);
  const b = Math.min(cubre.length, hasta);
  for (let i = Math.floor(a); i < b; i += 1) cubre[i] = cubre[i]! + Math.min(b, i + 1) - Math.max(a, i);
}

/** A band of ink. */
export function raya(l: Lienzo, x: number, y: number, ancho: number, alto: number, fuerza: number = TINTA): void {
  for (let fila = y; fila < Math.min(l.alto, y + alto); fila += 1) l.puntos.fill(fuerza, fila * l.ancho + x, fila * l.ancho + Math.min(l.ancho, x + ancho));
}

// ---- its PNG ----

/** The picture's bytes: sixteen tones from white to `tinta` (`#RRGGBB`). */
export function pngDe(l: Lienzo, tinta: string): Uint8Array {
  const rgb = [1, 3, 5].map((i) => Number.parseInt(tinta.slice(i, i + 2), 16));
  const paleta = Uint8Array.from({ length: (TINTA + 1) * 3 }, (_, i) => Math.round(255 + ((rgb[i % 3]! - 255) * Math.floor(i / 3)) / TINTA));
  const cabeza = Uint8Array.of(...cuatro(l.ancho), ...cuatro(l.alto), 4, 3, 0, 0, 0);
  const trozos = [
    Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10),
    trozo('IHDR', cabeza),
    trozo('PLTE', paleta),
    trozo('IDAT', comprime(filas(l))),
    trozo('IEND', new Uint8Array(0)),
  ];
  const png = new Uint8Array(trozos.reduce((suma, t) => suma + t.length, 0));
  let en = 0;
  for (const t of trozos) {
    png.set(t, en);
    en += t.length;
  }
  return png;
}

const cuatro = (n: number): readonly number[] => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];

/** Two points a byte, each row told as its difference from the one above: paper is then all zeros. */
function filas(l: Lienzo): Uint8Array {
  const largo = Math.ceil(l.ancho / 2);
  const sale = new Uint8Array((largo + 1) * l.alto);
  const dos = (fila: number, i: number): number => {
    const en = fila * l.ancho + i * 2;
    return (l.puntos[en]! << 4) | (i * 2 + 1 < l.ancho ? l.puntos[en + 1]! : 0);
  };
  for (let fila = 0; fila < l.alto; fila += 1) {
    const en = fila * (largo + 1);
    sale[en] = 2;
    for (let i = 0; i < largo; i += 1) sale[en + 1 + i] = dos(fila, i) - (fila === 0 ? 0 : dos(fila - 1, i));
  }
  return sale;
}

const TABLA_CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function trozo(nombre: string, datos: Uint8Array): Uint8Array {
  const t = new Uint8Array(datos.length + 12);
  t.set(cuatro(datos.length), 0);
  for (let i = 0; i < 4; i += 1) t[4 + i] = nombre.charCodeAt(i);
  t.set(datos, 8);
  let crc = 0xffffffff;
  for (let i = 4; i < datos.length + 8; i += 1) crc = TABLA_CRC[(crc ^ t[i]!) & 255]! ^ (crc >>> 8);
  t.set(cuatro((crc ^ 0xffffffff) >>> 0), datos.length + 8);
  return t;
}

/** Lengths a run is told in (RFC 1951, 3.2.5): the first of each code, and its extra bits. */
const LARGOS = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
const DE_MAS = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];

/** zlib with the fixed codes and one kind of repeat, the byte before: a ticket is mostly paper. */
function comprime(datos: Uint8Array): Uint8Array {
  // The longest a byte is told in is nine bits.
  const sale = new Uint8Array(Math.ceil((datos.length * 9) / 8) + 16);
  let en = 0;
  let junto = 0;
  let cuantos = 0;
  const pon = (valor: number, bits: number) => {
    junto |= valor << cuantos;
    cuantos += bits;
    while (cuantos >= 8) {
      sale[en++] = junto & 255;
      junto >>>= 8;
      cuantos -= 8;
    }
  };
  // A code goes in from its first bit, everything else from its last.
  const codigo = (valor: number, bits: number) => {
    let alReves = 0;
    for (let i = 0; i < bits; i += 1) alReves |= ((valor >> i) & 1) << (bits - 1 - i);
    pon(alReves, bits);
  };
  const simbolo = (s: number) => {
    if (s < 144) codigo(0x30 + s, 8);
    else if (s < 256) codigo(0x190 + s - 144, 9);
    else if (s < 280) codigo(s - 256, 7);
    else codigo(0xc0 + s - 280, 8);
  };
  sale[en++] = 0x78;
  sale[en++] = 0x01;
  pon(1, 1);
  pon(1, 2);
  for (let i = 0; i < datos.length; ) {
    let igual = 0;
    if (i > 0) while (igual < 258 && i + igual < datos.length && datos[i + igual] === datos[i - 1]) igual += 1;
    if (igual < 3) {
      simbolo(datos[i]!);
      i += 1;
      continue;
    }
    let k = LARGOS.length - 1;
    while (LARGOS[k]! > igual) k -= 1;
    simbolo(257 + k);
    pon(igual - LARGOS[k]!, DE_MAS[k]!);
    codigo(0, 5);
    i += igual;
  }
  simbolo(256);
  if (cuantos > 0) pon(0, 8 - cuantos);
  let a = 1;
  let b = 0;
  for (let i = 0; i < datos.length; i += 1) {
    a = (a + datos[i]!) % 65521;
    b = (b + a) % 65521;
  }
  sale.set(cuatro(((b << 16) | a) >>> 0), en);
  return sale.slice(0, en + 4);
}

const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function base64De(bytes: Uint8Array): string {
  const partes: string[] = [];
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i]! << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    partes.push(BASE64[n >> 18]! + BASE64[(n >> 12) & 63]! + (i + 1 < bytes.length ? BASE64[(n >> 6) & 63]! : '=') + (i + 2 < bytes.length ? BASE64[n & 63]! : '='));
  }
  return partes.join('');
}
