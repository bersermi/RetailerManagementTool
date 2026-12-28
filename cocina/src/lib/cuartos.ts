// ============================================================================
// WHICH SCREENS ARE NOT HERS, BY THE NAME OF THEIR ROUTE — PURE. Card 232 of the board.
//
// No button of hers opens them, but an address typed on a computer does. ⚠️ THE DATABASE REFUSES FIRST (`0121`, `0149`, `0151`): this
// only spares her a screen where nothing could be read or saved. `@/ui/SoloLoSuyo` asks it for every screen of the root's stack.
// A screen that asks by itself (the till, the supplies, *Publicar*) is not said again here.
// ============================================================================

import type { Rol } from '@/api/equipo';
import { sePuede, veLosPedidos, type Poderes } from '@/api/poderes';

/** The kitchen's page and its settings: of whoever runs it. */
export const DE_QUIEN_LLEVA = [
  'pagina',
  'menu',
  'giro',
  'cobro',
  'como-se-come',
  'desechable',
  'direccion',
  'ubicacion',
  'ajustes-apartados',
  'sucursales',
  'que-mas',
] as const;

/** What says what each order owes. */
export const DE_PEDIDOS = ['pedidos', 'pedido', 'mesas'] as const;

const GRUPO = '(cocina)/';

/** ⚠️ While her role or her post is unread, yes: nobody is sent away from what may be hers. */
export function puedeAbrir(ruta: string, rol: Rol | null | undefined, poderes: Poderes | undefined): boolean {
  if (!ruta.startsWith(GRUPO)) return true;
  const cuarto = ruta.slice(GRUPO.length);
  if (DE_PEDIDOS.some((c) => c === cuarto)) return veLosPedidos(poderes);
  if (!DE_QUIEN_LLEVA.some((c) => c === cuarto)) return true;
  // The menu asks the person of the PIN too, on the owner's own phone (`0149`).
  return rol !== 'staff' && (cuarto !== 'menu' || sePuede(poderes, 'menu'));
}
