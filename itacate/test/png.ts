import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';

import { expect } from 'vitest';

// ============================================================================
// A PNG, DECODED — for the suites that read a picture a build carries: the iPhone's icon
// (`icon.test.ts`) and the splash's cow (`primera.test.ts`). Wera Cocina's reader
// (`cocina/test/icon.test.ts`), copied. Not a suite itself: `vitest.config.ts` collects
// `*.test.ts` alone. A path is read from `itacate/`, as `app.json` writes it.
// ============================================================================

export type Png = { width: number; height: number; channels: 3 | 4; pixels: Buffer };

/** An 8-bit, non-interlaced RGB or RGBA PNG, decoded — what Chrome and `sips` write. */
export function readPng(path: string): Png {
  const file = readFileSync(new URL(`../${path}`, import.meta.url));
  const idat: Buffer[] = [];
  let width = 0;
  let height = 0;
  let header = Buffer.alloc(0);
  for (let at = 8; at < file.length; ) {
    const length = file.readUInt32BE(at);
    const kind = file.toString('latin1', at + 4, at + 8);
    const data = file.subarray(at + 8, at + 8 + length);
    if (kind === 'IHDR') header = data;
    if (kind === 'IDAT') idat.push(data);
    at += 12 + length;
  }
  width = header.readUInt32BE(0);
  height = header.readUInt32BE(4);
  expect({ depth: header[8], interlace: header[12] }).toEqual({ depth: 8, interlace: 0 });
  expect([2, 6]).toContain(header[9]); // 2 RGB, 6 RGBA
  const channels = header[9] === 6 ? 4 : 3;
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * channels;
  const pixels = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const left = x >= channels ? pixels[y * stride + x - channels] : 0;
      const up = y > 0 ? pixels[(y - 1) * stride + x] : 0;
      const corner = x >= channels && y > 0 ? pixels[(y - 1) * stride + x - channels] : 0;
      const p = left + up - corner;
      const [pa, pb, pc] = [Math.abs(p - left), Math.abs(p - up), Math.abs(p - corner)];
      const predicted = [
        0,
        left,
        up,
        (left + up) >> 1,
        pa <= pb && pa <= pc ? left : pb <= pc ? up : corner,
      ][filter];
      pixels[y * stride + x] = (raw[y * (stride + 1) + 1 + x] + predicted) & 0xff;
    }
  }
  return { width, height, channels, pixels };
}

export const hex = (png: Png, i: number) =>
  `#${[0, 1, 2].map((c) => png.pixels[i + c].toString(16).padStart(2, '0')).join('')}`.toUpperCase();

/** How many fully opaque pixels each colour has, most first. */
export function opaqueColours(png: Png): [string, number][] {
  const counts = new Map<string, number>();
  for (let i = 0; i < png.pixels.length; i += png.channels) {
    if (png.channels === 4 && png.pixels[i + 3] !== 255) continue;
    counts.set(hex(png, i), (counts.get(hex(png, i)) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1]);
}
