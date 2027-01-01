import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

// ============================================================================
// THE PRINTER'S NATIVE HALF (`cocina/modules/impresora`), card 175. No suite compiles it: what is held here is that both
// halves call each other by one name, and that it asks for no more than speaking with what is already paired.
// ============================================================================
const APP = fileURLToPath(new URL('..', import.meta.url));
const lee = (ruta: string) => readFileSync(join(APP, ruta), 'utf8').replace(/^\s*\/\/.*$/gm, '').replace(/<!--[\s\S]*?-->/g, '');
const MOD = 'modules/impresora';
const kotlin = lee(`${MOD}/android/src/main/java/mx/wera/cocina/impresora/ImpresoraModule.kt`);
const manifest = lee(`${MOD}/android/src/main/AndroidManifest.xml`);
const js = lee('src/lib/impresora.ts');

describe('the printer’s own module', () => {
  it('is Android’s alone, by the name and the calls the app makes', () => {
    expect(JSON.parse(lee(`${MOD}/expo-module.config.json`))).toEqual({ platforms: ['android'], android: { modules: ['mx.wera.cocina.impresora.ImpresoraModule'] } });
    expect(readdirSync(join(APP, MOD)).sort()).toEqual(['android', 'expo-module.config.json']);
    expect(js).toContain("requireOptionalNativeModule<Modulo>('Impresora')");
    expect(kotlin).toContain('Name("Impresora")');
    const suyas = [...kotlin.matchAll(/(?:^|\s)(?:Async)?Function\("(\w+)"\)/g)].map((m) => m[1]).sort();
    const pedidas = [...new Set([...js.matchAll(/modulo\.(\w+)\(/g)].map((m) => m[1]))].sort();
    expect(suyas).toEqual(pedidas);
    expect(kotlin).toContain('"ERR_IMPRESORA_CORTADA"');
    expect(js).toContain("'ERR_IMPRESORA_CORTADA'");
  });

  it('⚠️ speaks with what is paired: it never searches, and asks for no location', () => {
    expect([...manifest.matchAll(/uses-permission android:name="([^"]+)"/g)].map((m) => m[1])).toEqual(['android.permission.BLUETOOTH', 'android.permission.BLUETOOTH_CONNECT']);
    expect(manifest).toMatch(/BLUETOOTH" android:maxSdkVersion="30"/);
    expect(kotlin).not.toMatch(/startDiscovery|cancelDiscovery|LeScanner|Location/);
  });

  it('⚠️ and does not hide the app from a device with no Bluetooth', () => {
    expect(manifest).toMatch(/uses-feature android:name="android\.hardware\.bluetooth" android:required="false"/);
  });
});
