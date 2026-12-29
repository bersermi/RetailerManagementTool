// ============================================================================
// WHICH SCREENS ARE NOT HERS, BY THE NAME OF THEIR ROUTE — PURE. Card 232 of the board.
//
// No button of hers opens them, but an address typed on a computer does. ⚠️ THE DATABASE REFUSES FIRST (`0121`, `0149`, `0151`): this
// only spares her a screen where nothing could be read or saved. `@/ui/SoloLoSuyo` asks it for every screen of the root's stack.
// A screen that asks by itself (the till, the supplies, *Publicar*) is not said again here.
// ============================================================================

import type { Rol } from '@/api/equipo';
import { llevaSuLugar, sePuede, veLosPedidos, type Poderes } from '@/api/poderes';

/** The kitchen's page and its settings: of whoever runs it. */
export const DE_QUIEN_LLEVA = [
  'pagina',
  'giro',
  'cobro',
  'como-se-come',
  'desechable',
  'direccion',
  'ubicacion',
  'ajustes-apartados',
  'sucursales',
  'que-mas',
  // ⚠️ A manager whose owner keeps the team from her is told so there: it is a rule of the owner's, not a post.
  'equipo',
  'persona',
  'estaciones',
  'computadora',
] as const;

/** Where her dishes are written. *Menú* itself is anybody's: there it is marked what there is today. */
export const DE_SUS_PLATILLOS = ['menu', 'platillo', 'precios', 'que-lleva', 'traer-menu'] as const;

/** Of whoever runs the place where she works: a manager of some places alone too (`llevaSuLugar`). */
export const DE_SU_LUGAR = ['domicilio', 'plano'] as const;

/** The owner alone chooses what her kitchen uses (`set_kitchen_features`). */
export const DE_LA_DUENA = ['activar/[servicio]'] as const;

/** What says what each order owes. */
export const DE_PEDIDOS = ['pedidos', 'pedido', 'mesas'] as const;

const GRUPO = '(cocina)/';

/** ⚠️ While her role or her post is unread, yes: nobody is sent away from what may be hers. */
export function puedeAbrir(ruta: string, rol: Rol | null | undefined, poderes: Poderes | undefined): boolean {
  if (!ruta.startsWith(GRUPO)) return true;
  const cuarto = ruta.slice(GRUPO.length);
  const es = (lista: readonly string[]) => lista.includes(cuarto);
  if (es(DE_PEDIDOS)) return veLosPedidos(poderes);
  if (rol === undefined || rol === null) return !es(DE_SUS_PLATILLOS) || sePuede(poderes, 'menu');
  if (es(DE_LA_DUENA)) return rol === 'owner';
  if (es(DE_SU_LUGAR)) return poderes === undefined || llevaSuLugar(rol, poderes, 'menu');
  // Her dishes ask the person of the PIN too, on the owner's own phone (`0149`).
  if (es(DE_SUS_PLATILLOS)) return rol !== 'staff' && sePuede(poderes, 'menu');
  return rol !== 'staff' || !es(DE_QUIEN_LLEVA);
}
