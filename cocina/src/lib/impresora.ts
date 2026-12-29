import { requireOptionalNativeModule } from 'expo';
import { PermissionsAndroid, Platform } from 'react-native';

import { PAUSA_MS, TROZO, esperaDe } from '@/lib/escpos';
import type { Impresora } from '@/lib/miImpresora';

// ============================================================================
// THE BLUETOOTH PRINTER, FROM AN ANDROID. `impresora.web.ts` is the browser's half. Card wera-mx/pendientes#175.
//
// ⚠️ THE MODULE IS THIS APP'S OWN (`cocina/modules/impresora`) AND ENTERS WITH A STORE VERSION. A build without it, and
// every iPhone, answers `SE_IMPRIME` false: no row, no link, no address. These printers speak Bluetooth's old serial
// port, which Apple opens only to the makers it has approved.
// ⚠️ IT NEVER SEARCHES THE AIR: it lists what is already paired in the phone's settings, so it asks for one permission
// (*Dispositivos cercanos*, from Android 12) and none of location.
// ============================================================================

export type Fallo = 'apagado' | 'permiso' | 'permisoEnAjustes' | 'noResponde' | 'cortada';
export type Impresion = 'mandada' | Fallo;
export type Vinculadas = { readonly k: 'lista'; readonly impresoras: readonly Impresora[] } | { readonly k: 'fallo'; readonly fallo: Fallo };

interface Modulo {
  readonly encendido: () => boolean;
  readonly vinculadas: () => Promise<readonly { nombre: string | null; direccion: string; imprime: boolean }[]>;
  readonly mandar: (direccion: string, datos: Uint8Array, trozo: number, pausaMs: number, esperaMs: number) => Promise<void>;
}

const modulo = Platform.OS === 'android' ? requireOptionalNativeModule<Modulo>('Impresora') : null;

export const SE_IMPRIME: boolean = modulo !== null;
/** Does the browser's own window choose it, and not a list of ours? */
export const ELIGE_EL_NAVEGADOR: boolean = false;

const PERMISO = 'android.permission.BLUETOOTH_CONNECT' as const;
/** Before Android 12 there is nothing to ask. */
const sePide = () => Number(Platform.Version) >= 31;

/** `pide`: only on her tap. Without it, what was already answered. */
async function permitido(pide: boolean): Promise<Fallo | null> {
  if (!sePide() || (await PermissionsAndroid.check(PERMISO))) return null;
  if (!pide) return 'permiso';
  const dijo = await PermissionsAndroid.request(PERMISO);
  if (dijo === PermissionsAndroid.RESULTS.GRANTED) return null;
  return dijo === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN ? 'permisoEnAjustes' : 'permiso';
}

export async function vinculadas(pide: boolean): Promise<Vinculadas> {
  if (modulo === null) return { k: 'fallo', fallo: 'noResponde' };
  const no = await permitido(pide);
  if (no !== null) return { k: 'fallo', fallo: no };
  if (!modulo.encendido()) return { k: 'fallo', fallo: 'apagado' };
  const todas = await modulo.vinculadas();
  // What says it is a printer goes first; the rest stay, because many of the cheap ones do not say it.
  const enOrden = [...todas].sort((a, b) => Number(b.imprime) - Number(a.imprime));
  return { k: 'lista', impresoras: enOrden.map((x) => ({ id: x.direccion, nombre: x.nombre ?? x.direccion })) };
}

/** The browser's alone. */
export async function elegirEnNavegador(_nombre: string): Promise<Impresora | null> {
  return null;
}

/** ⚠️ `mandada` is sent, never printed: with no paper it says the same. */
export async function mandar(cual: Impresora, datos: Uint8Array): Promise<Impresion> {
  if (modulo === null) return 'noResponde';
  const no = await permitido(true);
  if (no !== null) return no;
  if (!modulo.encendido()) return 'apagado';
  try {
    await modulo.mandar(cual.id, datos, TROZO, PAUSA_MS, esperaDe(datos.length));
    return 'mandada';
  } catch (porque) {
    return (porque as { code?: unknown }).code === 'ERR_IMPRESORA_CORTADA' ? 'cortada' : 'noResponde';
  }
}
