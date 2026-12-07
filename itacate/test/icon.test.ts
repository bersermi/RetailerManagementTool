import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { PALETTE } from '@/theme/palette';

import { hex, opaqueColours, readPng } from './png';

// ============================================================================
// ITACATE'S IPHONE ICON — THE COW ON ITACATE'S BLUE. Plan task `10.5-iv-b-i`, the
// owner's ruling of 2026-11-05 (the family-shell page's call 6: *"Itacate in its own
// blue, and the cow on that blue as its icon on both phones — in Itacate's first iPhone
// build"*). Android 8 and later already draw it (the adaptive icon: Wera's cream mark on
// `adaptiveIcon.backgroundColor`); the iPhone drew Wera's rust icon until this file.
//
// ⚠️ `ios.icon` ALONE UNTIL 1.0.1: the top-level `icon` is also Android's launcher icon below
// Android 8, and changing it moved Itacate's Android runtime (`test/runtime.test.ts`) — so it
// stayed Wera Tienda's rust icon until the 1.0.1 builds, which move the runtime anyway for the
// blue splash (the owner's word of 2026-12-07). Since then it is this app's own file too, as
// Wera Cocina's is. Drawn by `store/cocina-itacate/render.sh itacate-icono` from `brand/wera-mark.svg`.
//
// ⚠️ THE ICON MUST HAVE NO ALPHA CHANNEL: App Store Connect refuses the upload of one
// that has — at the first submission, long after the build. The PNG reader is Wera
// Cocina's (`cocina/test/icon.test.ts`), copied into `./png`.
// ============================================================================

const app = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8')).expo;

const BLUE = PALETTE.accion; // #24476B — the ground of Itacate's Android icon since `10.2a`
const CREAM = '#FFF8EC'; // the mark's cream, as on Wera's icon (`brand/render-icons.sh`)

describe('the iPhone’s icon', () => {
  it('is this app’s own file — and, since 1.0.1, Android’s below 8 too', () => {
    expect(app.ios.icon).toBe('./assets/images/icon.png');
    expect(app.icon).toBe('./assets/images/icon.png');
  });

  it('is 1024 square with no alpha channel, which App Store Connect requires', () => {
    const icon = readPng(app.ios.icon);
    expect({ width: icon.width, height: icon.height, channels: icon.channels }).toEqual({
      width: 1024,
      height: 1024,
      channels: 3,
    });
  });

  it('is the cream cow on Itacate’s blue — the ground Android’s adaptive icon carries', () => {
    const icon = readPng(app.ios.icon);
    expect(app.android.adaptiveIcon.backgroundColor).toBe(BLUE);
    expect(hex(icon, 0)).toBe(BLUE);
    const [ground, mark] = opaqueColours(icon);
    expect([ground[0], mark[0]]).toEqual([BLUE, CREAM]);
    expect((ground[1] + mark[1]) / (icon.width * icon.height)).toBeGreaterThan(0.97);
  });
});
