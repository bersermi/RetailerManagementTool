// ============================================================================
// A KITCHEN'S LOGO, PLACED BY HER — THE SQUARE THAT IS STORED, MADE ON THE PIXELS.
// Card wera-mx/pendientes#20 (`10.9q-i`), the owner's yes of 2026-12-25: moved and
// made bigger or smaller inside its circle, with no AI.
//
// ⚠️ WHY PIXELS IN JAVASCRIPT AT ALL: on a phone `expo-image-manipulator` crops,
// resizes and turns; `extent`, which adds a margin and a background, is the
// browser's alone (57.0.21, read), and this app has no SVG, canvas or view capture.
// So a wide sign made whole, or a picture with no background, needs its margin
// painted here. Everything the native module CAN do it still does — the cut, every
// resize, the JPEG — and this file only ever sees a picture of at most 720 × 720.
//
// THE ROUND TRIP (`@/lib/foto` runs it):
//   1. native: cut what shows (`encuadre().corte`), shrink it to where it goes
//      (`destino`), save as PNG — the one format that keeps what is see-through;
//   2. here: `cuadroDeLogo` opens that PNG, lays it on a square of one colour and
//      writes a PNG back, uncompressed — a phone reads it once and throws it away;
//   3. native: open that PNG and save `720.jpg` and `160.jpg`, as every picture.
//
// ⚠️ PURE: no import, no native module, nothing kept. `test/logo.test.ts` holds the
// inflate to Node's own zlib and the PNGs both ways to a second implementation.
// ============================================================================

/** Where her logo sits, in the circle's terms, whatever the screen's size. */
export interface Lugar {
  /** The picture's size: 1 is the whole picture just inside the square, more is closer. */
  readonly escala: number;
  /** The picture's middle from the square's, in squares: 0 is centred, 0.5 is its edge. */
  readonly x: number;
  readonly y: number;
}

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface Encuadre {
  /** What of the picture shows, in the picture's own whole pixels. */
  readonly corte: Rect;
  /** Where that goes in the stored square, in its whole pixels. */
  readonly destino: Rect;
}

/** The picture whole, in the middle. */
export const ENTERO: Lugar = { escala: 1, x: 0, y: 0 };

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/**
 * What to cut and where it lands in a square of `lado` pixels; `null` when nothing of the
 * picture is inside it. ⚠️ Whole pixels, and always inside both: the native cut refuses the rest.
 */
export function encuadre(width: number, height: number, lugar: Lugar, lado: number): Encuadre | null {
  const k = (lado / Math.max(width, height)) * lugar.escala;
  const w = width * k;
  const h = height * k;
  const left = lado / 2 + lugar.x * lado - w / 2;
  const top = lado / 2 + lugar.y * lado - h / 2;
  const x0 = clamp(Math.round(left), 0, lado);
  const y0 = clamp(Math.round(top), 0, lado);
  const x1 = clamp(Math.round(left + w), 0, lado);
  const y1 = clamp(Math.round(top + h), 0, lado);
  if (x1 <= x0 || y1 <= y0) return null;
  const cx = clamp(Math.round((x0 - left) / k), 0, width - 1);
  const cy = clamp(Math.round((y0 - top) / k), 0, height - 1);
  return {
    corte: {
      x: cx,
      y: cy,
      width: clamp(Math.round((x1 - x0) / k), 1, width - cx),
      height: clamp(Math.round((y1 - y0) / k), 1, height - cy),
    },
    destino: { x: x0, y: y0, width: x1 - x0, height: y1 - y0 },
  };
}

/** The closest she can bring it, over the picture filling the square. */
const MAS_CERCA = 4;

/** The size at which the picture fills the square, nothing behind it: the cut made without asking until now. */
export function escalaLlena(width: number, height: number): number {
  return Math.max(width, height) / Math.min(width, height);
}

/** The size at which the whole picture, corners included, is inside the CIRCLE every screen draws. */
export function escalaEnCirculo(width: number, height: number): number {
  return Math.max(width, height) / Math.hypot(width, height);
}

/** How small and how big she can make it. */
export function limites(width: number, height: number): { readonly min: number; readonly max: number } {
  return { min: escalaEnCirculo(width, height) * 0.6, max: escalaLlena(width, height) * MAS_CERCA };
}

/** Her move, kept where it makes sense: a size within its limits, and some of the picture always over the middle. */
export function ajustado(lugar: Lugar, width: number, height: number): Lugar {
  const { min, max } = limites(width, height);
  const escala = clamp(lugar.escala, min, max);
  const side = Math.max(width, height);
  const farX = (width / side) * escala * 0.5;
  const farY = (height / side) * escala * 0.5;
  return { escala, x: clamp(lugar.x, -farX, farX), y: clamp(lugar.y, -farY, farY) };
}

/** Bigger or smaller about the circle's middle, so what she is looking at stays there. */
export function acercado(lugar: Lugar, por: number, width: number, height: number): Lugar {
  const { min, max } = limites(width, height);
  const escala = clamp(lugar.escala * por, min, max);
  const k = escala / lugar.escala;
  return ajustado({ escala, x: lugar.x * k, y: lugar.y * k }, width, height);
}

/** Whether the picture fills the whole square at this place — then nothing is behind it, and the phone cuts it alone. */
export function lleno(encuadrado: Encuadre, lado: number): boolean {
  const { x, y, width, height } = encuadrado.destino;
  return x === 0 && y === 0 && width === lado && height === lado;
}

/** `#rrggbb` as three bytes. */
export function rgbOf(hex: string): readonly [number, number, number] {
  const found = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (found === null) throw new RangeError(`not a colour: ${hex}`);
  return [parseInt(found[1], 16), parseInt(found[2], 16), parseInt(found[3], 16)];
}

// ----------------------------------------------------------------------------
// Inflate (RFC 1951), into a buffer whose size the PNG already told us
// ----------------------------------------------------------------------------

const LEN_BASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
const LEN_BITS = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const DIST_BASE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
const DIST_BITS = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
const CODE_ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
const MAX_BITS = 15;

/** One look-up per symbol: every 15-bit window maps to `symbol << 4 | length`; 0 is no code. */
function tableOf(lengths: Uint8Array): Uint16Array {
  const table = new Uint16Array(1 << MAX_BITS);
  let code = 0;
  for (let bits = 1; bits <= MAX_BITS; bits += 1) {
    for (let symbol = 0; symbol < lengths.length; symbol += 1) {
      if (lengths[symbol] !== bits) continue;
      let reversed = 0;
      for (let i = 0; i < bits; i += 1) if ((code >> i) & 1) reversed |= 1 << (bits - 1 - i);
      for (let at = reversed; at < table.length; at += 1 << bits) table[at] = (symbol << 4) | bits;
      code += 1;
    }
    code <<= 1;
  }
  return table;
}

let fixed: readonly [Uint16Array, Uint16Array] | null = null;
function fixedTables(): readonly [Uint16Array, Uint16Array] {
  if (fixed === null) {
    const lengths = new Uint8Array(288).fill(8, 0, 144).fill(9, 144, 256).fill(7, 256, 280).fill(8, 280, 288);
    fixed = [tableOf(lengths), tableOf(new Uint8Array(30).fill(5))];
  }
  return fixed;
}

const broken = () => new RangeError('not a picture this app can open');

/** `data` from `at` inflated into exactly `size` bytes; throws on anything else. With `hasta`, `size` is the most it may be. */
export function inflate(data: Uint8Array, at: number, size: number, hasta = false): Uint8Array {
  const out = new Uint8Array(size);
  let pos = at;
  let hold = 0;
  let held = 0;
  let o = 0;
  const take = (n: number): number => {
    while (held < n) {
      if (pos >= data.length) throw broken();
      hold |= data[pos++] << held;
      held += 8;
    }
    const value = hold & ((1 << n) - 1);
    hold >>>= n;
    held -= n;
    return value;
  };
  const symbol = (table: Uint16Array): number => {
    while (held < MAX_BITS && pos < data.length) {
      hold |= data[pos++] << held;
      held += 8;
    }
    const entry = table[hold & 0x7fff];
    const bits = entry & 15;
    if (bits === 0 || bits > held) throw broken();
    hold >>>= bits;
    held -= bits;
    return entry >> 4;
  };
  for (let last = 0; last === 0; ) {
    last = take(1);
    const type = take(2);
    if (type === 0) {
      // back to a whole byte, handing back the ones read ahead
      pos -= held >> 3;
      hold = 0;
      held = 0;
      if (pos + 4 > data.length) throw broken();
      const n = data[pos] | (data[pos + 1] << 8);
      if ((n ^ 0xffff) !== (data[pos + 2] | (data[pos + 3] << 8))) throw broken();
      pos += 4;
      if (pos + n > data.length || o + n > size) throw broken();
      out.set(data.subarray(pos, pos + n), o);
      pos += n;
      o += n;
      continue;
    }
    if (type === 3) throw broken();
    let literals: Uint16Array;
    let distances: Uint16Array;
    if (type === 1) {
      [literals, distances] = fixedTables();
    } else {
      const nLit = take(5) + 257;
      const nDist = take(5) + 1;
      const nCode = take(4) + 4;
      const codeLengths = new Uint8Array(19);
      for (let i = 0; i < nCode; i += 1) codeLengths[CODE_ORDER[i]] = take(3);
      const codes = tableOf(codeLengths);
      const lengths = new Uint8Array(nLit + nDist);
      for (let i = 0; i < lengths.length; ) {
        const s = symbol(codes);
        if (s < 16) {
          lengths[i++] = s;
          continue;
        }
        if (s === 16 && i === 0) throw broken();
        const value = s === 16 ? lengths[i - 1] : 0;
        const times = s === 16 ? 3 + take(2) : s === 17 ? 3 + take(3) : 11 + take(7);
        if (i + times > lengths.length) throw broken();
        lengths.fill(value, i, i + times);
        i += times;
      }
      literals = tableOf(lengths.subarray(0, nLit));
      distances = tableOf(lengths.subarray(nLit));
    }
    for (;;) {
      const s = symbol(literals);
      if (s < 256) {
        if (o >= size) throw broken();
        out[o++] = s;
        continue;
      }
      if (s === 256) break;
      if (s > 285) throw broken();
      const length = LEN_BASE[s - 257] + take(LEN_BITS[s - 257]);
      const d = symbol(distances);
      if (d > 29) throw broken();
      const back = DIST_BASE[d] + take(DIST_BITS[d]);
      if (back > o || o + length > size) throw broken();
      for (let i = 0; i < length; i += 1, o += 1) out[o] = out[o - back];
    }
  }
  if (o !== size && !hasta) throw broken();
  return hasta ? out.subarray(0, o) : out;
}

// ----------------------------------------------------------------------------
// PNG, as the two phones write it
// ----------------------------------------------------------------------------

const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
/** Samples per pixel, by PNG's colour type. A palette (3) is not written by either phone after a resize. */
const SAMPLES: Readonly<Record<number, number>> = { 0: 1, 2: 3, 4: 2, 6: 4 };
/** What says which colours the numbers mean — an iPhone's are Display P3 — kept for the picture written back. */
const COLOUR_CHUNKS: readonly string[] = ['iCCP', 'sRGB', 'gAMA', 'cHRM', 'cICP'];

export interface Pixeles {
  readonly width: number;
  readonly height: number;
  /** Bytes per pixel in `data`, and whether each sample is 16 bits (its first byte is the one that counts). */
  readonly bytes: number;
  readonly hondo: boolean;
  readonly data: Uint8Array;
  /** Its colour chunks, whole, as they came. */
  readonly color: readonly Uint8Array[];
}

const u32 = (b: Uint8Array, at: number) => ((b[at] << 24) | (b[at + 1] << 16) | (b[at + 2] << 8) | b[at + 3]) >>> 0;

/** A PNG's pixels, its row filters undone. */
export function leerPng(file: Uint8Array): Pixeles {
  if (file.length < 33 || SIGNATURE.some((byte, i) => file[i] !== byte)) throw broken();
  let width = 0;
  let height = 0;
  let depth = 0;
  let samples = 0;
  const parts: Uint8Array[] = [];
  const color: Uint8Array[] = [];
  for (let at = 8; at + 12 <= file.length; ) {
    const length = u32(file, at);
    const body = at + 8;
    if (body + length + 4 > file.length) throw broken();
    const name = String.fromCharCode(file[at + 4], file[at + 5], file[at + 6], file[at + 7]);
    if (name === 'IHDR') {
      width = u32(file, body);
      height = u32(file, body + 4);
      depth = file[body + 8];
      samples = SAMPLES[file[body + 9]] ?? 0;
      if (width === 0 || height === 0 || samples === 0 || (depth !== 8 && depth !== 16) || file[body + 12] !== 0) throw broken();
    } else if (name === 'IDAT') {
      parts.push(file.subarray(body, body + length));
    } else if (COLOUR_CHUNKS.includes(name)) {
      color.push(file.subarray(at, body + length + 4));
    } else if (name === 'IEND') {
      break;
    }
    at = body + length + 4;
  }
  if (width === 0 || parts.length === 0) throw broken();
  const packed = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let p = 0;
  for (const part of parts) {
    packed.set(part, p);
    p += part.length;
  }
  const bytes = (samples * depth) / 8;
  const row = width * bytes;
  // zlib's two bytes first; its closing checksum is not read
  const raw = inflate(packed, 2, (row + 1) * height);
  const data = new Uint8Array(row * height);
  for (let y = 0, from = 0, to = 0; y < height; y += 1) {
    const filter = raw[from++];
    if (filter > 4) throw broken();
    // one plain loop per filter: this is most of the work on a phone, which runs it uncompiled
    const first = Math.min(bytes, row);
    if (filter === 0 || (filter === 2 && y === 0)) {
      data.set(raw.subarray(from, from + row), to);
    } else if (filter === 1) {
      for (let i = 0; i < first; i += 1) data[to + i] = raw[from + i];
      for (let i = first; i < row; i += 1) data[to + i] = raw[from + i] + data[to + i - bytes];
    } else if (filter === 2) {
      for (let i = 0; i < row; i += 1) data[to + i] = raw[from + i] + data[to + i - row];
    } else {
      for (let i = 0; i < row; i += 1) {
        const a = i >= bytes ? data[to + i - bytes] : 0;
        const b = y > 0 ? data[to + i - row] : 0;
        let guess = (a + b) >> 1;
        if (filter === 4) {
          const c = i >= bytes && y > 0 ? data[to + i - row - bytes] : 0;
          const pa = Math.abs(b - c);
          const pb = Math.abs(a - c);
          const pc = Math.abs(a + b - 2 * c);
          guess = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
        }
        data[to + i] = raw[from + i] + guess;
      }
    }
    from += row;
    to += row;
  }
  return { width, height, bytes, hondo: depth === 16, data, color };
}

/**
 * Whether a picture's numbers are Display P3's, as an iPhone's photos are: the profile's own red says so, or `cICP`.
 * ⚠️ Read off the profile, never its name: a name is whatever the writer called it.
 */
export function esP3(color: readonly Uint8Array[]): boolean {
  for (const chunk of color) {
    const name = String.fromCharCode(chunk[4], chunk[5], chunk[6], chunk[7]);
    if (name === 'cICP' && chunk[8] === 12) return true;
    if (name !== 'iCCP') continue;
    try {
      // the name, a zero, the method, then zlib's two bytes
      const perfil = inflate(chunk, chunk.indexOf(0, 8) + 4, 65536, true);
      for (let i = 0, at = 132; i < u32(perfil, 128) && at + 12 <= perfil.length; i += 1, at += 12) {
        if (u32(perfil, at) !== 0x7258595a) continue; // 'rXYZ'
        // 0.5151 in P3; 0.4361 in sRGB and 0.6097 in Adobe RGB
        if (Math.abs(u32(perfil, u32(perfil, at + 4) + 8) / 65536 - 0.5151) < 0.01) return true;
      }
    } catch {
      // a profile that does not open is not P3
    }
  }
  return false;
}

/** One of the app's colours, which are sRGB, in Display P3's numbers: the same colour, said the picture's way. */
export function enP3(rgb: readonly [number, number, number]): readonly [number, number, number] {
  const [r, g, b] = rgb.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  const byte = (v: number) => Math.round(255 * clamp(v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055, 0, 1));
  return [
    byte(0.8224621 * r + 0.177538 * g),
    byte(0.0331941 * r + 0.9668058 * g),
    byte(0.0170827 * r + 0.0723974 * g + 0.9105199 * b),
  ];
}

let crcTable: Uint32Array | null = null;
function crc(bytes: Uint8Array, from: number, to: number): number {
  if (crcTable === null) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n += 1) {
      let c = n;
      for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c;
    }
  }
  let c = 0xffffffff;
  for (let i = from; i < to; i += 1) c = crcTable[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const BLOCK = 65535;

/** An RGB square as a PNG, not compressed: bigger for a moment, and quick on a slow phone. */
export function escribirPng(rgb: Uint8Array, lado: number, color: readonly Uint8Array[] = []): Uint8Array {
  const row = lado * 3;
  const rawSize = (row + 1) * lado;
  const blocks = Math.ceil(rawSize / BLOCK);
  const idat = 2 + blocks * 5 + rawSize + 4;
  const extra = color.reduce((sum, chunk) => sum + chunk.length, 0);
  const out = new Uint8Array(8 + 25 + extra + 12 + idat + 12);
  const view = new DataView(out.buffer);
  let o = 0;
  const open = (length: number, name: string) => {
    view.setUint32(o, length);
    for (let i = 0; i < 4; i += 1) out[o + 4 + i] = name.charCodeAt(i);
    o += 8;
  };
  const close = (length: number) => {
    view.setUint32(o, crc(out, o - length - 4, o));
    o += 4;
  };
  out.set(SIGNATURE, 0);
  o = 8;
  open(13, 'IHDR');
  view.setUint32(o, lado);
  view.setUint32(o + 4, lado);
  out[o + 8] = 8;
  out[o + 9] = 2;
  o += 13;
  close(13);
  for (const chunk of color) {
    out.set(chunk, o);
    o += chunk.length;
  }
  open(idat, 'IDAT');
  out[o++] = 0x78;
  out[o++] = 0x01;
  const raw = new Uint8Array(rawSize);
  for (let y = 0; y < lado; y += 1) raw.set(rgb.subarray(y * row, (y + 1) * row), y * (row + 1) + 1);
  for (let at = 0; at < rawSize; at += BLOCK) {
    const n = Math.min(BLOCK, rawSize - at);
    out[o++] = at + n === rawSize ? 1 : 0;
    out[o++] = n & 255;
    out[o++] = n >> 8;
    out[o++] = ~n & 255;
    out[o++] = (~n >> 8) & 255;
    out.set(raw.subarray(at, at + n), o);
    o += n;
  }
  let a = 1;
  let b = 0;
  for (let i = 0; i < rawSize; ) {
    // 3800 bytes is as far as `b` goes before it could leave 32 bits
    for (const stop = Math.min(i + 3800, rawSize); i < stop; i += 1) {
      a += raw[i];
      b += a;
    }
    a %= 65521;
    b %= 65521;
  }
  view.setUint16(o, b);
  view.setUint16(o + 2, a);
  o += 4;
  close(idat);
  open(0, 'IEND');
  close(0);
  return out;
}

/**
 * Her logo on its square: the cut picture (a PNG, already the size of `destino`) laid on `lado` ×
 * `lado` pixels of `fondo`, what is see-through showing that colour. The PNG of the whole square.
 * ⚠️ The square keeps the picture's profile, so a colour of the app's is said in it (`enP3`); its OWN
 * ground (`suyo`) was read off its numbers and goes back as they are.
 */
export function cuadroDeLogo(png: Uint8Array, destino: Rect, lado: number, fondo: Fondo): Uint8Array {
  const pic = leerPng(png);
  const plano = rgbOf(fondo.hex);
  const [r, g, b] = fondo.cual !== 'suyo' && pic.bytes / (pic.hondo ? 2 : 1) >= 3 && esP3(pic.color) ? enP3(plano) : plano;
  const out = new Uint8Array(lado * lado * 3);
  for (let i = 0; i < out.length; i += 3) {
    out[i] = r;
    out[i + 1] = g;
    out[i + 2] = b;
  }
  const step = pic.hondo ? 2 : 1;
  const samples = pic.bytes / step;
  const gray = samples < 3;
  const alphaAt = samples === 2 || samples === 4 ? (samples - 1) * step : -1;
  // a phone's resize may round a side by one pixel: what does not fit is left out
  const width = Math.min(pic.width, lado - destino.x);
  const height = Math.min(pic.height, lado - destino.y);
  for (let y = 0; y < height; y += 1) {
    let from = y * pic.width * pic.bytes;
    let to = ((destino.y + y) * lado + destino.x) * 3;
    for (let x = 0; x < width; x += 1, from += pic.bytes, to += 3) {
      const alpha = alphaAt < 0 ? 255 : pic.data[from + alphaAt];
      if (alpha === 0) continue;
      const pr = pic.data[from];
      const pg = gray ? pr : pic.data[from + step];
      const pb = gray ? pr : pic.data[from + 2 * step];
      if (alpha === 255) {
        out[to] = pr;
        out[to + 1] = pg;
        out[to + 2] = pb;
      } else {
        out[to] = Math.round((pr * alpha + r * (255 - alpha)) / 255);
        out[to + 1] = Math.round((pg * alpha + g * (255 - alpha)) / 255);
        out[to + 2] = Math.round((pb * alpha + b * (255 - alpha)) / 255);
      }
    }
  }
  // ⚠️ A gray picture's profile speaks of one sample, and the square has three: it goes without it.
  return escribirPng(out, lado, gray ? [] : pic.color);
}

// ----------------------------------------------------------------------------
// What a small copy of the picture says: what is behind it, and its colour
// ----------------------------------------------------------------------------

export const BLANCO = '#ffffff';

/** What goes behind her logo: which of the three she chose, and its colour now — her page's may change after. */
export interface Fondo {
  readonly cual: 'suyo' | 'blanco' | 'color';
  readonly hex: string;
}

export interface Muestra {
  /** Some of it is see-through: a logo saved with no background. */
  readonly transparente: boolean;
  /** Its edge's one colour — a sign on a plain ground — or `null`: see-through, or a photo's edge. */
  readonly borde: string | null;
  /** What is drawn is nearly white, so it would vanish on white. */
  readonly clara: boolean;
  /** Its main colour, or `null` when it is gray, black or white. */
  readonly color: string | null;
}

const hexOf = (r: number, g: number, b: number) =>
  `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

/** Read off a small PNG of the whole picture (`MUESTRA` pixels wide is plenty). */
export function muestraDe(png: Uint8Array): Muestra {
  const { width, height, bytes, hondo, data } = leerPng(png);
  const step = hondo ? 2 : 1;
  const samples = bytes / step;
  const hasAlpha = samples === 2 || samples === 4;
  const at = (x: number, y: number): readonly [number, number, number, number] => {
    const o = (y * width + x) * bytes;
    const r = data[o];
    const alpha = hasAlpha ? data[o + (samples - 1) * step] : 255;
    return samples < 3 ? [r, r, r, alpha] : [r, data[o + step], data[o + 2 * step], alpha];
  };
  let transparente = false;
  let drawn = 0;
  let light = 0;
  let weight = 0;
  const sum = [0, 0, 0];
  const edge: (readonly [number, number, number, number])[] = [];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const p = at(x, y);
      if (p[3] < 250) transparente = true;
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) edge.push(p);
      if (p[3] < 128) continue;
      drawn += 1;
      light += p[0] * 0.299 + p[1] * 0.587 + p[2] * 0.114;
      const chroma = Math.max(p[0], p[1], p[2]) - Math.min(p[0], p[1], p[2]);
      if (chroma < 60) continue;
      weight += chroma;
      for (let i = 0; i < 3; i += 1) sum[i] += p[i] * chroma;
    }
  }
  const mean = [0, 1, 2].map((i) => edge.reduce((total, p) => total + p[i], 0) / edge.length);
  const plain = edge.filter((p) => p[3] >= 250 && [0, 1, 2].every((i) => Math.abs(p[i] - mean[i]) <= 24)).length;
  return {
    transparente,
    borde: !transparente && plain >= edge.length * 0.9 ? hexOf(mean[0], mean[1], mean[2]) : null,
    clara: drawn > 0 && light / drawn > 215,
    color: weight >= drawn * 60 * 0.05 && weight > 0 ? hexOf(sum[0] / weight, sum[1] / weight, sum[2] / weight) : null,
  };
}

/** Where it opens: a photo filling the circle, as until now; a logo or a sign whole inside it. */
export function lugarInicial(width: number, height: number, muestra: Muestra): Lugar {
  const esFoto = !muestra.transparente && muestra.borde === null;
  return { escala: (esFoto ? escalaLlena : escalaEnCirculo)(width, height), x: 0, y: 0 };
}

/** Two colours nobody tells apart in a dot: a JPEG's white is `#fdfdfd`. */
const iguales = (a: string, b: string) => {
  const other = rgbOf(b);
  return rgbOf(a).every((v, i) => Math.abs(v - other[i]) <= 8);
};

/** What can go behind it, the one it opens with first, each once: its own ground, white, her page's colour. */
export function fondosDe(muestra: Muestra, tuColor: string): readonly Fondo[] {
  const blanco: Fondo = { cual: 'blanco', hex: BLANCO };
  const color: Fondo = { cual: 'color', hex: tuColor.toLowerCase() };
  const all: Fondo[] = muestra.transparente && muestra.clara ? [color, blanco] : [blanco, color];
  if (muestra.borde !== null) all.unshift({ cual: 'suyo', hex: muestra.borde });
  return all.filter((one, i) => !all.slice(0, i).some((before) => iguales(before.hex, one.hex)));
}

/** The nearest of some named colours to one, by hue first: a sign's red is *chile* whatever the light it was taken in. */
export function masCercano<T extends string>(hex: string, colores: Readonly<Record<T, string>>): T {
  const polar = (value: string) => {
    const [r, g, b] = rgbOf(value);
    return [Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b), (r + g + b) / 765] as const;
  };
  const [hue, light] = polar(hex);
  let best: T | null = null;
  let least = Infinity;
  for (const name of Object.keys(colores) as T[]) {
    const [h, l] = polar(colores[name]);
    const turn = Math.abs(Math.atan2(Math.sin(h - hue), Math.cos(h - hue)));
    const far = turn + Math.abs(l - light) * 0.5;
    if (far < least) [best, least] = [name, far];
  }
  if (best === null) throw new RangeError('no colours to compare with');
  return best;
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** Bytes as base64, for the native module to open as a `data:` picture. */
export function base64Of(bytes: Uint8Array): string {
  const parts: string[] = [];
  // a multiple of 3, so only the last piece is padded
  const PIECE = 6144;
  for (let at = 0; at < bytes.length; at += PIECE) {
    const end = Math.min(at + PIECE, bytes.length);
    const codes: number[] = [];
    for (let i = at; i < end; i += 3) {
      const n = (bytes[i] << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
      codes.push(
        ALPHABET.charCodeAt(n >> 18),
        ALPHABET.charCodeAt((n >> 12) & 63),
        i + 1 < end ? ALPHABET.charCodeAt((n >> 6) & 63) : 61,
        i + 2 < end ? ALPHABET.charCodeAt(n & 63) : 61,
      );
    }
    parts.push(String.fromCharCode.apply(null, codes));
  }
  return parts.join('');
}
