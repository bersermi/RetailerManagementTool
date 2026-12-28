// ============================================================================
// THE MENU OF A WIDE WINDOW, AS DATA: her tabs, the two rooms *Hoy* and *Mi cocina* open, and a
// row per service she uses. Pure: `test/menu.test.ts` reads it.
//
// ⚠️ HOW IT GROWS (the owner's ruling of 2026-12-25): something new enters at the BOTTOM, and
// what was there keeps its place and its name. So a service enters after the rows already
// there, in the order she turned them on — never in the features' own fixed order, which would
// push down one she already had. *Mi cocina* stands apart at the foot, where no row can move it.
// ============================================================================

import type { Href } from 'expo-router';

import { leToca, type Lleva, type Poderes } from '@/api/poderes';
import type { LoQueUsa } from '@/api/servicios';
import { DEL_AYUDANTE, loLleva } from '@/lib/ayudante';
import { ICONO_DE, PANTALLA_DE, TRAS_SUS_PLATILLOS, conMosaico, elegibles, type ConMosaico, type Elegible } from '@/lib/loQueUsas';
import { usaComandas } from '@/lib/pedidos';
import type { NombreIcono } from '@/marca/glifos';
import { PESTANAS, pestanasPara } from '@/navigation/pestanas';
import { ES } from '@/strings';
import { PARA_CLIENTES } from '@/theme/ventanaAncha';

export interface FilaDeMenu {
  readonly clave: string;
  readonly label: string;
  readonly icono: NombreIcono;
  readonly ruta: Href & string;
}

const PALABRA: Readonly<Record<ConMosaico, string>> = {
  tarjeta: ES.tarjeta.titulo,
  promociones: ES.promociones.titulo,
  numeros: ES.numeros.titulo,
  pedidos: ES.pedidos.titulo,
  caja: ES.caja.titulo,
  insumos: ES.insumos.titulo,
  mesas: ES.sala.titulo,
  comandas: ES.comandas.titulo,
};

function dePestana(ruta: 'index' | 'apartados' | 'mi-cocina'): FilaDeMenu {
  const pestana = PESTANAS.find((una) => una.ruta === ruta);
  if (pestana === undefined) throw new Error(`menu: no tab ${ruta}`);
  return { clave: ruta, label: pestana.label, icono: pestana.icono, ruta: ruta === 'index' ? '/' : `/${ruta}` };
}

/** The menu's foot. */
export const AL_PIE: FilaDeMenu = dePestana('mi-cocina');

/** A helper's rooms: her page is the owner's to change (`10.9b-ii`), and so are two of the services, unless she lets her manager. */
export function menuDe(lleva: Lleva, loQueUsa: LoQueUsa | undefined, platillos = false, poderes?: Poderes): readonly FilaDeMenu[] {
  const conComandas = usaComandas(loQueUsa);
  const suyas = pestanasPara(poderes).filter((una) => una.ruta !== 'mi-cocina');
  const fijas: FilaDeMenu[] = [
    ...suyas.map((una) => dePestana(una.ruta)),
    ...(leToca(poderes, 'ofertas', conComandas) ? [{ clave: 'ofertas', label: ES.ofertas.titulo, icono: 'bullhorn-outline' as const, ruta: '/ofertas' as const }] : []),
  ];
  if (lleva.duena) fijas.push({ clave: 'pagina', label: ES.menu.tuPagina, icono: 'eye-outline', ruta: '/pagina' });
  const servicios = serviciosDe(lleva, loQueUsa).filter((s) => leToca(poderes, s.clave, conComandas));
  // What came after her dishes stands under them, and so does what she turned on since.
  const pedidos = servicios.findIndex((s) => TRAS_SUS_PLATILLOS.some((t) => t === s.clave));
  const corte = pedidos === -1 ? servicios.length : pedidos;
  return [...fijas, ...servicios.slice(0, corte), ...(platillos && leToca(poderes, 'menu', conComandas) ? [MENU] : []), ...servicios.slice(corte)];
}

/** Card 129: her dishes, once she has one. */
const MENU: FilaDeMenu = { clave: 'platillos', label: ES.platillos.titulo, icono: ICONO_DE.menu, ruta: '/platillos' };

function serviciosDe(lleva: Lleva, loQueUsa: LoQueUsa | undefined): (FilaDeMenu & { readonly clave: Elegible })[] {
  if (loQueUsa === undefined) return [];
  const desde = (servicio: Elegible) => loQueUsa.elecciones[servicio]?.desde.getTime() ?? 0;
  return elegibles(loQueUsa)
    .filter(conMosaico)
    .filter((servicio) => loQueUsa.elecciones[servicio]?.estado === 'on')
    .filter((servicio) => loLleva(lleva, servicio) || DEL_AYUDANTE.includes(servicio))
    .sort((a, b) => desde(a) - desde(b))
    .map((servicio) => ({
      clave: servicio,
      label: PALABRA[servicio],
      icono: ICONO_DE[servicio],
      ruta: PANTALLA_DE[servicio] as Href & string,
    }));
}

/** What each row's inner screens are, so the menu still says where she is. */
const DENTRO: Readonly<Record<string, readonly string[]>> = {
  '/apartados': ['/apartado', '/entregar'],
  '/ofertas': ['/publicar', '/asi-la-ven'],
  '/pagina': ['/menu'],
  '/platillos': ['/platillo', '/traer-menu', '/que-lleva', '/precios'],
  '/insumos': ['/compras', '/merma'],
  '/pedidos': ['/pedido', '/vender'],
  '/tarjeta': ['/preparar-tarjeta', '/sellar', '/escanear', '/cartel'],
  '/promociones': ['/nueva-promocion'],
  '/mi-cocina': ['/activar', '/ajustes-apartados', '/calificaciones', '/cobro', '/como-se-come', '/como-se-usa', '/computadora', '/descuentos', '/desechable', '/direccion', '/domicilio', '/giro', '/quien-hizo-que', '/ubicacion', '/ventas', '/equipo', '/persona'],
  '/mesas': ['/plano'],
  '/comandas': ['/estaciones'],
};

/** A room the menu opens itself: it needs no *Volver* beside the menu. */
export function esDelMenu(ruta: string): boolean {
  return ruta in DENTRO;
}

/** Is she in this row's room? */
export function estaEn(fila: FilaDeMenu, ruta: string): boolean {
  if (ruta === fila.ruta) return true;
  if (fila.ruta === '/') return false;
  return [fila.ruta, ...(DENTRO[fila.ruta] ?? [])].some((cuarto) => ruta === cuarto || ruta.startsWith(`${cuarto}/`));
}

/** The screens with no menu beside them: the first run's last two are walked from start to end. */
export function sinMenu(ruta: string): boolean {
  return ruta === PARA_CLIENTES || ruta === '/que-mas' || ruta === '/ya-estas' || ruta.startsWith('/auth/');
}

/** A tab's address: the menu goes back to it, and opens anything else over the tabs. */
export function esPestana(ruta: string): boolean {
  return PESTANAS.some((una) => ruta === (una.ruta === 'index' ? '/' : `/${una.ruta}`));
}
