import { crc32, deflateRawSync, deflateSync, inflateSync, constants } from 'node:zlib';

import { describe, expect, it } from 'vitest';

import { bytesOf } from '@/api/fotos';
import {
  BLANCO, ENTERO, acercado, ajustado, base64Of, cuadroDeLogo, encuadre, esP3, escalaEnCirculo, escalaLlena, escribirPng, fondosDe,
  inflate, leerPng, limites, lleno, lugarInicial, masCercano, muestraDe, rgbOf,
  type Fondo,
} from '@/api/logo';
import { HUES } from '@/theme/colores';

// ============================================================================
// HER LOGO ON ITS SQUARE (`@/api/logo`). Card wera-mx/pendientes#20.
//
// ⚠️ NODE'S OWN ZLIB IS THE OTHER SIDE of every byte: what it packs is what this
// app opens, and what this app writes is what it unpacks, checksums included.
// What a real phone's PNG holds is the emulator's and the simulator's to say.
// ============================================================================

/** The same bytes on every run. */
function noise(size: number, seed: number, levels = 256): Uint8Array {
  let s = seed;
  return Uint8Array.from({ length: size }, () => {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    return (s >>> 16) % levels;
  });
}

function chunk(name: string, body: Uint8Array): Buffer {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(body.length, 0);
  head.write(name, 4, 'latin1');
  const tail = Buffer.alloc(4);
  tail.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), body])), 0);
  return Buffer.concat([head, body, tail]);
}

/** A PNG made with Node, each row by the filter asked (or all five in turn). */
function pngOf(
  data: Uint8Array, width: number, height: number, type: 0 | 2 | 4 | 6, depth: 8 | 16 = 8,
  { filter = -1, extra = [] as Buffer[], split = 0 } = {},
): Uint8Array {
  const bytes = ({ 0: 1, 2: 3, 4: 2, 6: 4 }[type] * depth) / 8;
  const row = width * bytes;
  const raw = Buffer.alloc((row + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const f = filter < 0 ? y % 5 : filter;
    raw[y * (row + 1)] = f;
    for (let i = 0; i < row; i += 1) {
      const at = (yy: number, ii: number) => (yy < 0 || ii < 0 ? 0 : data[yy * row + ii]);
      const [a, b, c] = [at(y, i - bytes), at(y - 1, i), at(y - 1, i - bytes)];
      const p = a + b - c;
      const [pa, pb, pc] = [Math.abs(p - a), Math.abs(p - b), Math.abs(p - c)];
      const paeth = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      raw[y * (row + 1) + 1 + i] = at(y, i) - [0, a, b, (a + b) >> 1, paeth][f];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = depth;
  ihdr[9] = type;
  const packed = deflateSync(raw);
  const idats = split > 0
    ? Array.from({ length: Math.ceil(packed.length / split) }, (_, i) => chunk('IDAT', packed.subarray(i * split, (i + 1) * split)))
    : [chunk('IDAT', packed)];
  return new Uint8Array(Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), ...extra, ...idats, chunk('IEND', new Uint8Array(0)),
  ]));
}

/** What this app wrote, opened with Node: every checksum checked, the filter bytes taken off. */
function abierto(file: Uint8Array): { lado: number; rgb: Uint8Array; names: string[] } {
  const buffer = Buffer.from(file);
  const names: string[] = [];
  let lado = 0;
  let idat = Buffer.alloc(0);
  for (let at = 8; at < buffer.length; ) {
    const n = buffer.readUInt32BE(at);
    const name = buffer.toString('latin1', at + 4, at + 8);
    expect(buffer.readUInt32BE(at + 8 + n), name).toBe(crc32(buffer.subarray(at + 4, at + 8 + n)));
    names.push(name);
    if (name === 'IHDR') lado = buffer.readUInt32BE(at + 8);
    if (name === 'IDAT') idat = buffer.subarray(at + 8, at + 8 + n);
    at += n + 12;
  }
  const raw = inflateSync(idat);
  const row = lado * 3;
  const rgb = new Uint8Array(row * lado);
  for (let y = 0; y < lado; y += 1) {
    expect(raw[y * (row + 1)]).toBe(0);
    rgb.set(raw.subarray(y * (row + 1) + 1, (y + 1) * (row + 1)), y * row);
  }
  return { lado, rgb, names };
}
const pixel = (s: { lado: number; rgb: Uint8Array }, x: number, y: number) => [...s.rgb.subarray((y * s.lado + x) * 3, (y * s.lado + x) * 3 + 3)];

describe('what shows, and where it goes', () => {
  it('whole: a wide sign keeps every pixel, with a margin above and below', () => {
    expect(encuadre(3000, 1000, ENTERO, 720)).toEqual({
      corte: { x: 0, y: 0, width: 3000, height: 1000 },
      destino: { x: 0, y: 240, width: 720, height: 240 },
    });
    expect(encuadre(500, 500, ENTERO, 720)?.destino).toEqual({ x: 0, y: 0, width: 720, height: 720 });
  });

  it('closer: three times bigger is today’s cut, the middle square', () => {
    expect(encuadre(3000, 1000, { escala: 3, x: 0, y: 0 }, 720)).toEqual({
      corte: { x: 1000, y: 0, width: 1000, height: 1000 },
      destino: { x: 0, y: 0, width: 720, height: 720 },
    });
  });

  it('smaller and moved: whole pixels inside both, whatever she does; out of the square is nothing', () => {
    const s = noise(4000, 7);
    for (let i = 0; i < 4000; i += 5) {
      const [w, h] = [1 + s[i] * 17, 1 + s[i + 1] * 13];
      const e = encuadre(w, h, { escala: 0.3 + s[i + 2] / 40, x: s[i + 3] / 256 - 0.5, y: s[i + 4] / 256 - 0.5 }, 720);
      if (e === null) continue;
      for (const [r, W, H] of [[e.corte, w, h], [e.destino, 720, 720]] as const) {
        expect([r.x, r.y, r.width, r.height].every(Number.isInteger)).toBe(true);
        expect(r.x >= 0 && r.y >= 0 && r.width >= 1 && r.height >= 1 && r.x + r.width <= W && r.y + r.height <= H).toBe(true);
      }
    }
    expect(encuadre(100, 100, { escala: 1, x: 2, y: 0 }, 720)).toBeNull();
  });
});

describe('inflate, against Node’s zlib', () => {
  it('opens every kind of block: stored, fixed, dynamic, long matches', () => {
    const inputs = [new Uint8Array(1), noise(200_000, 3), noise(200_000, 4, 5), new Uint8Array(100_000).fill(9), new TextEncoder().encode('la fonda de la esquina '.repeat(900))];
    for (const input of inputs) {
      for (const options of [{ level: 0 }, { level: 1 }, { level: 9 }, { strategy: constants.Z_FIXED }, { strategy: constants.Z_HUFFMAN_ONLY }, { strategy: constants.Z_RLE }]) {
        expect(Buffer.compare(inflate(deflateRawSync(input, options), 0, input.length), input)).toBe(0);
      }
    }
  });

  it('refuses what is cut short, the wrong size or not deflate, and always ends', () => {
    const input = noise(5000, 11, 20);
    const packed = deflateRawSync(input);
    expect(() => inflate(packed.subarray(0, packed.length - 20), 0, input.length)).toThrow(RangeError);
    expect(() => inflate(packed, 0, input.length - 1)).toThrow(RangeError);
    expect(() => inflate(packed, 0, input.length + 1)).toThrow(RangeError);
    for (let seed = 1; seed < 300; seed += 1) {
      const bad = Uint8Array.from(packed);
      bad[seed % bad.length] ^= 1 + (seed % 255);
      try {
        expect(inflate(bad, 0, input.length).length).toBe(input.length);
      } catch (error) {
        expect(error).toBeInstanceOf(RangeError);
      }
    }
  });
});

describe('a PNG, opened and written', () => {
  it('every filter, gray or colour, see-through or not, 8 bits or 16, in one piece or many', () => {
    for (const type of [0, 2, 4, 6] as const) {
      for (const depth of [8, 16] as const) {
        const bytes = ({ 0: 1, 2: 3, 4: 2, 6: 4 }[type] * depth) / 8;
        const data = noise(37 * 23 * bytes, type + depth);
        const read = leerPng(pngOf(data, 37, 23, type, depth, { split: 100 }));
        expect([read.width, read.height, read.bytes, read.hondo]).toEqual([37, 23, bytes, depth === 16]);
        expect(Buffer.compare(read.data, data)).toBe(0);
      }
    }
  });

  it('refuses what is not a PNG', () => {
    expect(() => leerPng(new Uint8Array(100))).toThrow(RangeError);
    expect(() => leerPng(pngOf(noise(300, 1), 10, 10, 2).subarray(0, 60))).toThrow(RangeError);
  });

  it('writes one Node opens, every checksum right, at the size that is stored', () => {
    const rgb = noise(720 * 720 * 3, 5);
    const back = abierto(escribirPng(rgb, 720));
    expect(back.lado).toBe(720);
    expect(Buffer.compare(back.rgb, rgb)).toBe(0);
  });

  it('base64 is Node’s, and this app’s own reading of it', () => {
    for (const size of [0, 1, 2, 3, 6143, 6144, 6145, 20_000]) {
      const bytes = noise(size, size + 1);
      expect(base64Of(bytes)).toBe(Buffer.from(bytes).toString('base64'));
      if (size > 0) expect(Buffer.compare(bytesOf(base64Of(bytes)), bytes)).toBe(0);
    }
  });
});

const detras = (hex: string, cual: Fondo['cual'] = 'blanco'): Fondo => ({ cual, hex });
/** A 4 × 4 square written by Apple's own ImageIO in Display P3. */
const DE_APPLE_P3 = 'iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAYAAACp8Z5+AAABY2lDQ1BrQ0dDb2xvclNwYWNlRGlzcGxheVAzAAAokX2QsUvDUBDGv1aloHUQHRwcMolDlJIKuji0FURxCFXB6pS+pqmQxkeSIgU3/4GC/4EKzm4Whzo6OAiik+jm5KTgouV5L4mkInqP435877vjOCA5bnBu9wOoO75bXMorm6UtJfWMBL0gDObxnK6vSv6uP+P9PvTeTstZv///jcGK6TGqn5QZxl0fSKjE+p7PJe8Tj7m0FHFLshXyieRyyOeBZ71YIL4mVljNqBC/EKvlHt3q4brdYNEOcvu06WysyTmUE1jEDjxw2DDQhAId2T/8s4G/gF1yN+FSn4UafOrJkSInmMTLcMAwA5VYQ4ZSk3eO7ncX3U+NtYMnYKEjhLiItZUOcDZHJ2vH2tQ8MDIEXLW54RqB1EeZrFaB11NguASM3lDPtlfNauH26Tww8CjE2ySQOgS6LSE+joToHlPzA3DpfAEDp2ITpJYOWwAAAARjSUNQDA0AAW4D4+8AAAA4ZVhJZk1NACoAAAAIAAGHaQAEAAAAAQAAABoAAAAAAAKgAgAEAAAAAQAAAASgAwAEAAAAAQAAAAQAAAAA5qTcOAAAABZJREFUCB1jXOJs/J8BCTAhscFMwgIAijkCIbbawT8AAAAASUVORK5CYII=';

describe('the square that is stored', () => {
  it('⚠️ a picture with no background shows the colour behind it, never black', () => {
    // three pixels: see-through black, half-through red, whole blue
    const data = Uint8Array.from([0, 0, 0, 0, 255, 0, 0, 128, 0, 0, 255, 255]);
    const square = abierto(cuadroDeLogo(pngOf(data, 3, 1, 6), { x: 1, y: 2, width: 3, height: 1 }, 5, detras('#ffffff')));
    expect(pixel(square, 1, 2)).toEqual([255, 255, 255]);
    expect(pixel(square, 2, 2)).toEqual([255, 127, 127]);
    expect(pixel(square, 3, 2)).toEqual([0, 0, 255]);
    expect(pixel(square, 0, 0)).toEqual([255, 255, 255]);
    expect(pixel(square, 4, 4)).toEqual([255, 255, 255]);
  });

  it('gray, 16 bits, and a colour of hers behind', () => {
    const gray = abierto(cuadroDeLogo(pngOf(Uint8Array.from([77, 255]), 1, 1, 4), { x: 0, y: 0, width: 1, height: 1 }, 2, detras('#0a1b2c')));
    expect(pixel(gray, 0, 0)).toEqual([77, 77, 77]);
    expect(pixel(gray, 1, 1)).toEqual([10, 27, 44]);
    const deep = Uint8Array.from([200, 1, 100, 2, 50, 3, 255, 255]);
    expect(pixel(abierto(cuadroDeLogo(pngOf(deep, 1, 1, 6, 16), { x: 1, y: 1, width: 1, height: 1 }, 2, detras('#ffffff'))), 1, 1)).toEqual([200, 100, 50]);
  });

  it('keeps an iPhone’s colours: the profile goes back with the picture, before its pixels', () => {
    const profile = chunk('iCCP', new TextEncoder().encode('Display P3\0\0x'));
    const square = abierto(cuadroDeLogo(pngOf(noise(12, 1), 2, 2, 2, 8, { extra: [profile, chunk('eXIf', noise(9, 1))] }), { x: 0, y: 0, width: 2, height: 2 }, 2, detras('#ffffff')));
    expect(square.names).toEqual(['IHDR', 'iCCP', 'IDAT', 'IEND']);
  });

  it('⚠️ behind a Display P3 picture, a colour of the app’s is said in P3; the picture’s own ground is not touched', () => {
    const apple = bytesOf(DE_APPLE_P3);
    expect(esP3(leerPng(apple).color)).toBe(true);
    const at = { x: 1, y: 1, width: 1, height: 1 };
    // the same two colours as CoreGraphics converts them
    expect(pixel(abierto(cuadroDeLogo(apple, at, 3, detras('#2e6b3a', 'color'))), 0, 0)).toEqual([0x3e, 0x6a, 0x3f]);
    expect(pixel(abierto(cuadroDeLogo(apple, at, 3, detras('#b23a2b', 'color'))), 0, 0)).toEqual([0xa4, 0x43, 0x33]);
    expect(pixel(abierto(cuadroDeLogo(apple, at, 3, detras(BLANCO))), 0, 0)).toEqual([255, 255, 255]);
    expect(pixel(abierto(cuadroDeLogo(apple, at, 3, detras('#2e6b3a', 'suyo'))), 0, 0)).toEqual([0x2e, 0x6b, 0x3a]);
    // an sRGB picture, or a profile that does not open: as it is
    expect(pixel(abierto(cuadroDeLogo(pngOf(noise(3, 1), 1, 1, 2), at, 3, detras('#2e6b3a', 'color'))), 0, 0)).toEqual([0x2e, 0x6b, 0x3a]);
    expect(esP3([chunk('iCCP', new TextEncoder().encode('Display P3\0\0x'))])).toBe(false);
  });

  it('⚠️ a gray picture’s profile stays behind: it speaks of one sample, and the square has three', () => {
    const profile = chunk('iCCP', new TextEncoder().encode('Dot Gain 20%\0\0x'));
    for (const type of [0, 4] as const) {
      const gray = pngOf(noise(8, 1), 2, 2, type, 8, { extra: [profile] });
      expect(abierto(cuadroDeLogo(gray, { x: 0, y: 0, width: 2, height: 2 }, 2, detras('#ffffff'))).names).toEqual(['IHDR', 'IDAT', 'IEND']);
    }
  });

  it('a resize a pixel too big is left out, not wrapped round', () => {
    const square = abierto(cuadroDeLogo(pngOf(new Uint8Array(4 * 4 * 3), 4, 4, 2), { x: 1, y: 1, width: 3, height: 3 }, 4, detras('#ffffff')));
    expect(pixel(square, 0, 2)).toEqual([255, 255, 255]);
    expect(pixel(square, 3, 3)).toEqual([0, 0, 0]);
  });

  it('a colour is `#rrggbb`, or it is refused', () => {
    expect(rgbOf('#FF8000')).toEqual([255, 128, 0]);
    expect(() => rgbOf('white')).toThrow(RangeError);
  });
});

describe('where she puts it (card wera-mx/pendientes#21)', () => {
  const [w, h] = [3000, 1000];

  it('a logo or a sign opens whole inside the CIRCLE, corners too; a photo fills it, as until now', () => {
    const e = encuadre(w, h, { escala: escalaEnCirculo(w, h), x: 0, y: 0 }, 720);
    const d = e!.destino;
    expect(e!.corte).toEqual({ x: 0, y: 0, width: w, height: h });
    expect(Math.hypot(d.width / 2, d.height / 2)).toBeLessThanOrEqual(361);
    const llena = encuadre(w, h, { escala: escalaLlena(w, h), x: 0, y: 0 }, 720)!;
    expect(lleno(llena, 720)).toBe(true);
    expect(lleno(e!, 720)).toBe(false);
    const foto = { transparente: false, borde: null, clara: false, color: null };
    expect(lugarInicial(w, h, foto).escala).toBe(3);
    expect(lugarInicial(w, h, { ...foto, transparente: true }).escala).toBeLessThan(1);
    expect(lugarInicial(w, h, { ...foto, borde: '#ffffff' }).escala).toBeLessThan(1);
  });

  it('never leaves the circle empty, however far she pulls it or however small she makes it', () => {
    for (const [pw, ph] of [[w, h], [h, w], [500, 500], [2000, 40]] as const) {
      const { min, max } = limites(pw, ph);
      for (const escala of [0.001, min, 1, max, 999]) {
        for (const [x, y] of [[9, 9], [-9, 0], [0, -9]] as const) {
          const l = ajustado({ escala, x, y }, pw, ph);
          expect(l.escala).toBeGreaterThanOrEqual(min);
          expect(l.escala).toBeLessThanOrEqual(max);
          expect(encuadre(pw, ph, l, 720)).not.toBeNull();
        }
      }
    }
  });

  it('comes closer about the circle’s middle, and back to where it was', () => {
    const from = { escala: 2, x: 0.1, y: -0.05 };
    const near = acercado(from, 1.5, w, h);
    expect(near.escala).toBeCloseTo(3);
    expect(near.x).toBeCloseTo(0.15);
    const back = acercado(near, 1 / 1.5, w, h);
    expect(back.x).toBeCloseTo(from.x);
    expect(back.y).toBeCloseTo(from.y);
  });
});

describe('what goes behind it, and its colour', () => {
  /** A `side` × `side` picture: a ground, and a mark in its middle half. */
  function dibujo(ground: number[], mark: number[], side = 24): Uint8Array {
    const data = new Uint8Array(side * side * 4);
    for (let y = 0; y < side; y += 1) {
      for (let x = 0; x < side; x += 1) {
        const inside = Math.min(x, y) >= side / 4 && Math.max(x, y) < (side * 3) / 4;
        data.set(inside ? mark : ground, (y * side + x) * 4);
      }
    }
    return pngOf(data, side, side, 6);
  }

  it('a sign on a plain ground carries its own colour on, first', () => {
    const m = muestraDe(dibujo([250, 240, 200, 255], [170, 40, 30, 255]));
    expect(m).toMatchObject({ transparente: false, borde: '#faf0c8' });
    expect(fondosDe(m, HUES.nopal)).toEqual([detras('#faf0c8', 'suyo'), detras(BLANCO), detras(HUES.nopal.toLowerCase(), 'color')]);
    expect(masCercano(m.color!, HUES)).toBe('chile');
  });

  it('⚠️ no background: white behind it, or her colour when what is drawn is white', () => {
    const dark = muestraDe(dibujo([0, 0, 0, 0], [20, 20, 20, 255]));
    expect(dark).toEqual({ transparente: true, borde: null, clara: false, color: null });
    expect(fondosDe(dark, HUES.mole)[0].cual).toBe('blanco');
    const white = muestraDe(dibujo([0, 0, 0, 0], [255, 255, 255, 255]));
    expect(white.clara).toBe(true);
    expect(fondosDe(white, HUES.mole)[0]).toEqual(detras(HUES.mole.toLowerCase(), 'color'));
  });

  it('a photo has no ground of its own; a white one is offered once', () => {
    const photo = muestraDe(pngOf(noise(24 * 24 * 3, 9), 24, 24, 2));
    expect(photo.borde).toBeNull();
    expect(fondosDe({ transparente: false, borde: BLANCO, clara: false, color: null }, HUES.mole)).toHaveLength(2);
    // a JPEG's white is not quite white
    expect(fondosDe({ transparente: false, borde: '#fdfdfd', clara: false, color: null }, HUES.mole).map((f) => f.cual)).toEqual(['suyo', 'color']);
  });

  it('each of the six is nearest to itself, lighter or darker', () => {
    for (const [name, hex] of Object.entries(HUES)) {
      expect(masCercano(hex, HUES)).toBe(name);
    }
    expect(masCercano('#3fae5a', HUES)).toBe('nopal');
    expect(masCercano('#2f7fe0', HUES)).toBe('talavera');
  });
});
