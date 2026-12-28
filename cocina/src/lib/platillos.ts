import { guardada, pathOf, type Foto } from '@/api/fotos';
import { parsePesos, pesosText } from '@/api/listing';
import { LIMITES, type Guardado, type Platillo, type PlatilloAGuardar, type Platillos } from '@/api/platillos';
import { formatMXN } from '@/format/mxn';
import { ES } from '@/strings';

// ============================================================================
// HER DISHES ON THE SCREEN, PURE: what the list draws, and one dish as she is writing it. Card 129
// of the board, on `@/api/platillos`. `test/platillosEnPantalla.test.ts` pins it.
//
// ⚠️ A NAME AND A PRICE ARE A DISH. Its part of the menu, its words, its photo and its sizes wait
// under *Más*, and with one part alone no part is drawn anywhere (`partesDe`).
// ⚠️ WHAT THIS SCREEN DOES NOT EDIT GOES BACK AS IT CAME (`resto`): its days and its hours. A dish is sent whole, so one left out would be taken off her menu.
// ============================================================================

/** One heading of her menu and what is under it; `nombre` null draws no heading. */
export interface Parte {
  readonly id: string | null;
  readonly nombre: string | null;
  readonly platillos: readonly Platillo[];
}

/** Her menu by its parts, the dishes with none last. ⚠️ One part alone has no heading. */
export function partesDe(menu: Platillos): Parte[] {
  const partes: Parte[] = menu.categorias.map((c) => ({
    id: c.id,
    nombre: c.nombre,
    platillos: menu.platillos.filter((p) => p.categoria === c.id),
  }));
  partes.push({ id: null, nombre: ES.platillos.sinParte, platillos: menu.platillos.filter((p) => p.categoria === null) });
  const llenas = partes.filter((parte) => parte.platillos.length > 0);
  return llenas.length === 1 ? llenas.map((parte) => ({ ...parte, nombre: null })) : llenas;
}

/** *$45*, or *Chico $30 · Grande $60*. */
export function precioTexto(p: Pick<Platillo, 'precio' | 'tamanos'>): string {
  if (p.precio !== null) return formatMXN(p.precio);
  return p.tamanos.map((t) => `${t.nombre} ${formatMXN(t.precio)}`).join(' · ');
}

/** Does her kitchen use dishes? Offered by Wera, and she has one: until then nothing new is drawn on *Hoy* or in the menu. */
export function usaPlatillos(menu: Platillos | undefined): boolean {
  return menu !== undefined && menu.seOfrecen && menu.platillos.length > 0;
}

// ---- one dish, as she writes it ----

export interface TamanoEscrito {
  readonly id: string;
  readonly nombre: string;
  readonly precio: string;
}

export interface Borrador {
  readonly id: string;
  /** What this phone was looking at; absent for a new one. */
  readonly version: number | undefined;
  readonly nombre: string;
  readonly precio: string;
  /** Empty: it has one price. */
  readonly tamanos: readonly TamanoEscrito[];
  readonly descripcion: string;
  readonly foto: Foto;
  readonly parte: string | null;
  /** A part she is naming now; it wins over `parte` once it has a name. */
  readonly parteNueva: { readonly id: string; readonly nombre: string } | null;
  readonly activo: boolean;
  /** The lists of options it asks for (`@/lib/opciones`), in order. */
  readonly grupos: readonly string[];
  readonly resto: Pick<Platillo, 'dias' | 'desde' | 'hasta' | 'orden'>;
}

/** A new dish: at the end of her menu, on sale, with nothing but its two boxes. */
export function nuevo(menu: Platillos, id: string): Borrador {
  const orden = Math.min(9999, menu.platillos.reduce((mayor, p) => Math.max(mayor, p.orden + 1), 0));
  return {
    id,
    version: undefined,
    nombre: '',
    precio: '',
    tamanos: [],
    descripcion: '',
    foto: guardada(null),
    parte: null,
    parteNueva: null,
    activo: true,
    grupos: [],
    resto: { dias: null, desde: null, hasta: null, orden },
  };
}

export function borradorDe(p: Platillo): Borrador {
  return {
    id: p.id,
    version: p.version,
    nombre: p.nombre,
    precio: p.precio === null ? '' : pesosText(p.precio),
    tamanos: p.tamanos.map((t) => ({ id: t.id, nombre: t.nombre, precio: pesosText(t.precio) })),
    descripcion: p.descripcion ?? '',
    foto: guardada(p.foto),
    parte: p.categoria,
    parteNueva: null,
    activo: p.activo,
    grupos: p.grupos,
    resto: { dias: p.dias, desde: p.desde, hasta: p.hasta, orden: p.orden },
  };
}

/** Does it carry anything that lives under *Más*? Then *Más* opens with it. */
export function tieneMas(b: Borrador): boolean {
  return b.tamanos.length > 0 || b.descripcion !== '' || b.foto.kind !== 'ninguna' || b.parte !== null || b.parteNueva !== null || b.grupos.length > 0 || !b.activo;
}

/** Did she change anything? What she would lose by leaving. */
export function cambio(antes: Borrador, ahora: Borrador): boolean {
  return JSON.stringify(sinArchivos(antes)) !== JSON.stringify(sinArchivos(ahora));
}
function sinArchivos(b: Borrador) {
  return { ...b, foto: pathOf(b.foto) };
}

/** *Tiene tamaños*: *Chico* and *Grande* already written, hers to change; ⚠️ the price she had is the first one's. Later ones start empty. */
export function conOtroTamano(b: Borrador, ids: readonly [string, string]): Borrador {
  if (b.tamanos.length > 0) return { ...b, tamanos: [...b.tamanos, { id: ids[0], nombre: '', precio: '' }] };
  return {
    ...b,
    precio: '',
    tamanos: [
      { id: ids[0], nombre: ES.platillos.tamanoSugerido[0], precio: b.precio },
      { id: ids[1], nombre: ES.platillos.tamanoSugerido[1], precio: '' },
    ],
  };
}

/** One size off. ⚠️ With one left it is a dish with one price again, that size's. */
export function sinTamano(b: Borrador, id: string): Borrador {
  const quedan = b.tamanos.filter((t) => t.id !== id);
  if (quedan.length > 1) return { ...b, tamanos: quedan };
  return { ...b, tamanos: [], precio: quedan[0]?.precio ?? b.precio };
}

const letras = (texto: string): string => texto.replace(/\s+/g, ' ').trim();
const largo = (texto: string): number => [...letras(texto)].length;
const plano = (texto: string): string => letras(texto).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

function precioMalo(escrito: string): boolean {
  const centavos = parsePesos(escrito);
  return centavos === null || centavos <= 0 || centavos > LIMITES.precioCentavos;
}

/** The first thing missing, in the order she fills it; `null` when it may be saved. */
export function revisar(b: Borrador): string | null {
  const T = ES.platillos.falta;
  if (letras(b.nombre) === '') return T.nombre;
  if (largo(b.nombre) > LIMITES.nombre) return T.largo(LIMITES.nombre);
  if (b.tamanos.length === 0) {
    if (letras(b.precio) === '') return T.precio;
    if (precioMalo(b.precio)) return T.precioRaro;
  }
  for (const t of b.tamanos) {
    if (letras(t.nombre) === '') return T.tamano;
    if (largo(t.nombre) > LIMITES.tamano) return T.largo(LIMITES.tamano);
    if (letras(t.precio) === '') return T.precioDe(letras(t.nombre));
    if (precioMalo(t.precio)) return T.precioRaroDe(letras(t.nombre));
  }
  if (largo(b.descripcion) > LIMITES.descripcion) return T.largo(LIMITES.descripcion);
  if (b.grupos.length > LIMITES.gruposPorPlatillo) return T.muchasListas(LIMITES.gruposPorPlatillo);
  if (b.parteNueva !== null && largo(b.parteNueva.nombre) > LIMITES.categoria) return T.largo(LIMITES.categoria);
  return null;
}

/** What *Guardar* sends, from a draft `revisar` let through. A part named like one she has IS that one. */
export function guardadoDe(b: Borrador, menu: Platillos): Guardado {
  const nombreNuevo = b.parteNueva === null ? '' : letras(b.parteNueva.nombre);
  const igual = nombreNuevo === '' ? undefined : menu.categorias.find((c) => plano(c.nombre) === plano(nombreNuevo));
  const nueva =
    b.parteNueva !== null && nombreNuevo !== '' && igual === undefined
      ? { id: b.parteNueva.id, nombre: nombreNuevo, orden: Math.min(9999, menu.categorias.reduce((mayor, c) => Math.max(mayor, c.orden + 1), 0)) }
      : null;
  const platillo: PlatilloAGuardar = {
    id: b.id,
    ...(b.version === undefined ? {} : { version: b.version }),
    categoria: nueva?.id ?? igual?.id ?? b.parte,
    nombre: letras(b.nombre),
    descripcion: letras(b.descripcion) === '' ? null : letras(b.descripcion),
    foto: pathOf(b.foto),
    precio: b.tamanos.length > 0 ? null : parsePesos(b.precio),
    dias: b.resto.dias,
    desde: b.resto.desde,
    hasta: b.resto.hasta,
    activo: b.activo,
    orden: b.resto.orden,
    noHay: null,
    tamanos: b.tamanos.map((t) => ({ id: t.id, nombre: letras(t.nombre), precio: parsePesos(t.precio) as number, noHay: null })),
    grupos: b.grupos,
  };
  return { ...(nueva === null ? {} : { categorias: [nueva] }), platillos: [platillo] };
}

/** A list of options ticked, or not: a new one goes last. */
export function conLista(b: Borrador, id: string, puesta: boolean): Borrador {
  const sin = b.grupos.filter((g) => g !== id);
  return { ...b, grupos: puesta ? [...sin, id] : sin };
}

/**
 * She took a list off every dish from inside this one. ⚠️ The database moves the version of each dish that
 * used it, so this phone's is moved too — by that one step and no more: a step further is another phone's.
 */
export function sinLista(b: Borrador, id: string, menu: Platillos): Borrador {
  const ahora = menu.platillos.find((p) => p.id === b.id);
  const propia = ahora !== undefined && b.version !== undefined && ahora.version === b.version + 1;
  return { ...conLista(b, id, false), version: propia ? ahora.version : b.version };
}

/**
 * Somebody changed it on another phone while she was writing (`antes` is how she opened it): her words stay in
 * the boxes, she is told how it stands now, and *Guardar* again is hers knowingly. What this screen does not
 * edit, and the lists of options if she touched none, become the newer one's.
 */
export function trasOtroTelefono(b: Borrador, antes: Borrador, menu: Platillos): { readonly borrador: Borrador; readonly aviso: string } {
  const parte = b.parte !== null && menu.categorias.some((c) => c.id === b.parte) ? b.parte : null;
  const quedan = b.grupos.filter((id) => menu.grupos.some((g) => g.id === id));
  const ahora = menu.platillos.find((p) => p.id === b.id);
  if (ahora === undefined) return { borrador: { ...b, parte, grupos: quedan, version: undefined }, aviso: ES.platillos.loQuitaron };
  const toco = JSON.stringify(b.grupos) !== JSON.stringify(antes.grupos);
  return {
    borrador: { ...b, parte, grupos: toco ? quedan : ahora.grupos, version: ahora.version, resto: borradorDe(ahora).resto },
    aviso: ES.platillos.loCambiaron(ahora.nombre, precioTexto(ahora)),
  };
}
