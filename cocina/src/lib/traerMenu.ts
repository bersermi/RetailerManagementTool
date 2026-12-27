import { parsePesos } from '@/api/listing';
import { LIMITES, type Categoria, type Grupo, type Guardado, type Platillo, type PlatilloAGuardar, type Platillos } from '@/api/platillos';
import type { CategoriaPropuesta, Duda } from '@/lib/propuestaDeMenu';
import { readKey, removeKey, writeKey, type DeviceStore } from '@/lib/store';

// ============================================================================
// FROM WHAT THE READER PROPOSES TO WHAT SHE SAVES. Card 128 of the board: she sees each dish read out of the
// menu she wrote (`@/lib/propuestaDeMenu`), answers what was in doubt, and saves the rest in one go.
//
// ⚠️ NOTHING IN DOUBT IS SAVED: a line waits (`pendiente`) until she answers it, and what waits is left out of
// the save, never blocking the others. ⚠️ EVERY ANSWER CAN BE TAKEN BACK: a line keeps what was read and only its
// `estado` changes; what is joined — a size into the dish above — is worked out each time (`platillosDe`).
// ⚠️ DOING IT TWICE ADDS NOTHING TWICE: a dish whose name is already on her menu is not sent again.
// ⚠️ NO CHOICE IS TIED TO A DISH FOR HER: a group waits until she says which dishes use it.
// ⚠️ WHAT ONE SAVE KEPT IS CLOSED HERE (`guardado`): the rest can be answered later, and changing it is *Menú*'s. A dish
// with a size still in doubt waits whole, so no answer comes after its dish.
// A line that sells nothing and names no price — a greeting, her hours — starts left out, and is shown.
//
// Pure, and plain data, so the phone can keep it while she is away (`dejarAMedias`, `loQueDejo`). The one save it makes is
// `@/api/platillos`' `Guardado` (card 127).
// ============================================================================

/** What she has said of a line. `tamano`: a size of the dish above. `extra`: it adds to other dishes. `fuera`: not saved. */
export type Estado = 'pendiente' | 'listo' | 'tamano' | 'extra' | 'fuera';

export interface RenglonLeido {
  readonly clave: string;
  /** Which category of the text it came under, by its place. */
  readonly seccion: number;
  readonly nombre: string;
  readonly descripcion: string;
  /** As typed: `45`, `45.50`, or empty. */
  readonly precio: string;
  readonly tamanos: readonly { readonly nombre: string; readonly precio: string }[];
  /** What her description says may be chosen; saved as a choice only when `seElige`. */
  readonly opciones: readonly string[];
  readonly seElige: boolean;
  readonly duda: Duda | null;
  /** *¿Cuesta $18?* */
  readonly pregunta: { readonly nombre: string; readonly precio: string } | null;
  readonly estado: Estado;
  /** The id it was saved under from here, and `null` until then. */
  readonly guardado: string | null;
}

export interface GrupoLeido {
  readonly clave: string;
  readonly seccion: number;
  readonly titulo: string;
  readonly opciones: readonly string[];
  readonly duda: Duda | null;
  /** The dishes she says use it, by `clave`. None: it waits. */
  readonly para: readonly string[];
  /** One is chosen, or the dish brings them all and they go in its description; `null`, she has not said. */
  readonly modo: 'elige' | 'trae' | 'fuera' | null;
  readonly guardado: string | null;
}

export interface Borrador {
  readonly secciones: readonly (string | null)[];
  readonly renglones: readonly RenglonLeido[];
  readonly grupos: readonly GrupoLeido[];
  /** The dishes she says take a category's extras, by the category's place. None: they wait. */
  readonly extrasPara: Readonly<Record<number, readonly string[]>>;
}

function pesosDe(centavos: number): string {
  const resto = centavos % 100;
  return `${Math.trunc(centavos / 100)}${resto === 0 ? '' : `.${String(resto).padStart(2, '0')}`}`;
}

/** What the reader proposes, ready for her to answer. */
export function borradorDe(propuesta: readonly CategoriaPropuesta[]): Borrador {
  const renglones: RenglonLeido[] = [];
  const grupos: GrupoLeido[] = [];
  propuesta.forEach((categoria, seccion) => {
    for (const uno of categoria.platillos) {
      renglones.push({
        clave: `p${renglones.length}`,
        seccion,
        nombre: uno.nombre,
        descripcion: uno.descripcion ?? '',
        precio: uno.precio === null ? '' : pesosDe(uno.precio),
        tamanos: uno.tamanos.map((t) => ({ nombre: t.nombre, precio: pesosDe(t.precio) })),
        opciones: uno.opciones,
        seElige: false,
        duda: uno.duda,
        pregunta: uno.pregunta === null ? null : { nombre: uno.pregunta.nombre, precio: pesosDe(uno.pregunta.precio) },
        estado: uno.duda === null ? 'listo' : uno.duda === 'pareceAviso' && uno.precio === null ? 'fuera' : 'pendiente',
        guardado: null,
      });
    }
    for (const uno of categoria.extras) {
      renglones.push({ clave: `p${renglones.length}`, seccion, nombre: uno.nombre, descripcion: '', precio: pesosDe(uno.precio), tamanos: [], opciones: [], seElige: false, duda: null, pregunta: null, estado: 'extra', guardado: null });
    }
    for (const uno of categoria.grupos) {
      grupos.push({ clave: `g${grupos.length}`, seccion, titulo: uno.titulo, opciones: uno.opciones, duda: uno.duda, para: [], modo: uno.duda === null ? 'elige' : null, guardado: null });
    }
  });
  return { secciones: propuesta.map((c) => c.titulo), renglones, grupos, extrasPara: {} };
}

/**
 * A text read again keeps what she had answered of the lines that did not change. ⚠️ BY WHAT WAS READ, in order, and
 * never by place: a dish added at the top moves nobody's answer.
 */
export function conLoQueDijo(nuevo: Borrador, antesLeido: Borrador, antes: Borrador): Borrador {
  const huella = (b: Borrador, uno: RenglonLeido | GrupoLeido) => JSON.stringify([b.secciones[uno.seccion], { ...uno, clave: '', seccion: 0 }]);
  const empareja = <T extends RenglonLeido | GrupoLeido>(nuevos: readonly T[], leidos: readonly T[], dichos: readonly T[]) => {
    const quedan = leidos.map((uno, i) => ({ huella: huella(antesLeido, uno), dicho: dichos[i] }));
    return nuevos.map((uno) => {
      const i = quedan.findIndex((q) => q.huella === huella(nuevo, uno));
      return i === -1 ? null : quedan.splice(i, 1)[0].dicho;
    });
  };
  const renglones = empareja(nuevo.renglones, antesLeido.renglones, antes.renglones);
  const ahora = new Map(renglones.flatMap((dicho, i) => (dicho === null ? [] : [[dicho.clave, nuevo.renglones[i].clave] as const])));
  const grupos = empareja(nuevo.grupos, antesLeido.grupos, antes.grupos);
  const siguen = (para: readonly string[] | undefined) => (para ?? []).flatMap((clave) => ahora.get(clave) ?? []);
  // A category's extras go by its title; one that is gone takes its answer with it.
  const extrasPara = Object.fromEntries(
    nuevo.secciones.flatMap((titulo, seccion) => {
      const era = antes.secciones.indexOf(titulo);
      const para = siguen(antes.extrasPara[era]);
      return para.length === 0 ? [] : [[seccion, para] as const];
    }),
  );
  return {
    extrasPara,
    secciones: nuevo.secciones,
    renglones: nuevo.renglones.map((uno, i) => ({ ...uno, ...renglones[i], clave: uno.clave, seccion: uno.seccion })),
    grupos: nuevo.grupos.map((uno, i) => ({ ...uno, ...grupos[i], clave: uno.clave, seccion: uno.seccion, para: siguen(grupos[i]?.para) })),
  };
}

export function cambiarRenglon(borrador: Borrador, clave: string, parte: Partial<Omit<RenglonLeido, 'clave' | 'seccion'>>): Borrador {
  return { ...borrador, renglones: borrador.renglones.map((uno) => (uno.clave === clave ? { ...uno, ...parte } : uno)) };
}

export function cambiarGrupo(borrador: Borrador, clave: string, parte: Partial<Pick<GrupoLeido, 'titulo' | 'para' | 'modo'>>): Borrador {
  return { ...borrador, grupos: borrador.grupos.map((uno) => (uno.clave === clave ? { ...uno, ...parte } : uno)) };
}

/** Which dishes take a category's extras. */
export function cambiarExtras(borrador: Borrador, seccion: number, para: readonly string[]): Borrador {
  return { ...borrador, extrasPara: { ...borrador.extrasPara, [seccion]: para } };
}

/** *Sí, cuesta $18*. */
export function siCuesta(borrador: Borrador, clave: string): Borrador {
  const pregunta = borrador.renglones.find((uno) => uno.clave === clave)?.pregunta ?? null;
  return pregunta === null ? borrador : cambiarRenglon(borrador, clave, { ...pregunta, estado: 'listo' });
}

/**
 * The dish a line would be a size of: the nearest one above it in its category, unless she wrote it with a price of
 * its own. `null` when there is none. ⚠️ BY WHAT WAS READ: a price typed since never sends its sizes to another dish.
 */
export function platilloDeArriba(borrador: Borrador, clave: string): RenglonLeido | null {
  const aqui = borrador.renglones.findIndex((uno) => uno.clave === clave);
  for (let i = aqui - 1; i >= 0; i -= 1) {
    const uno = borrador.renglones[i];
    if (uno.seccion !== borrador.renglones[aqui].seccion) return null;
    if (uno.estado === 'tamano' || uno.estado === 'extra' || uno.estado === 'fuera' || uno.duda === 'pareceTamano') continue;
    return uno.precio === '' || uno.duda === 'sinPrecio' ? uno : null;
  }
  return null;
}

/** The first of its category, and so what its title names (*GRINGAS* / *Chica $45*). */
function deSuTitulo(borrador: Borrador, clave: string): boolean {
  const aqui = borrador.renglones.findIndex((uno) => uno.clave === clave);
  return borrador.renglones.slice(0, aqui).every((uno) => uno.seccion !== borrador.renglones[aqui].seccion || uno.estado === 'extra' || uno.estado === 'fuera' || uno.duda === 'pareceTamano');
}

/** What *Es un tamaño de …* would name, or `null` when there is nothing for it to be a size of. */
export function tamanoDe(borrador: Borrador, clave: string): string | null {
  const uno = borrador.renglones.find((r) => r.clave === clave);
  if (uno === undefined || uno.precio === '' || uno.tamanos.length > 0) return null;
  return platilloDeArriba(borrador, clave)?.nombre ?? (deSuTitulo(borrador, clave) ? borrador.secciones[uno.seccion] : null);
}

/** What keeps a dish from being saved. */
/** `espera`: a size of it is still in doubt. */
export type Falta = 'espera' | 'nombre' | 'nombreLargo' | 'precio' | 'descripcionLarga' | 'tamanoLargo' | 'tamanosRepetidos' | 'muchosTamanos';

/** A dish as it would be saved, with the sizes she joined to it. */
export interface PlatilloListo {
  readonly clave: string;
  readonly seccion: number;
  readonly nombre: string;
  readonly descripcion: string;
  readonly precio: string;
  readonly tamanos: readonly { readonly nombre: string; readonly precio: string }[];
  readonly falta: Falta | null;
}

const letras = (texto: string) => [...texto.trim()].length;
const centavos = (precio: string) => parsePesos(precio) ?? 0;
const cobrable = (precio: string) => centavos(precio) > 0 && centavos(precio) <= LIMITES.precioCentavos;

/** Two names she would call the same: capitals, accents and spaces apart. ⚠️ An ñ is a letter and not an accent: *caña* and *cana* are two. */
export function mismoNombre(texto: string): string {
  return texto.normalize('NFD').replace(/(n\u0303)|\p{M}/giu, (_m, enie: string | undefined) => enie ?? '').normalize('NFC').replace(/\s+/g, ' ').trim().toLocaleLowerCase('es-MX');
}

function faltaDe(uno: Omit<PlatilloListo, 'falta'>): Falta | null {
  if (uno.nombre.trim() === '') return 'nombre';
  if (letras(uno.nombre) > LIMITES.nombre) return 'nombreLargo';
  if (letras(uno.descripcion) > LIMITES.descripcion) return 'descripcionLarga';
  if (uno.tamanos.length === 0) return cobrable(uno.precio) ? null : 'precio';
  if (uno.tamanos.length > LIMITES.tamanosPorPlatillo) return 'muchosTamanos';
  if (uno.tamanos.some((t) => t.nombre.trim() === '' || letras(t.nombre) > LIMITES.tamano)) return 'tamanoLargo';
  if (new Set(uno.tamanos.map((t) => mismoNombre(t.nombre))).size < uno.tamanos.length) return 'tamanosRepetidos';
  return uno.tamanos.every((t) => cobrable(t.precio)) ? null : 'precio';
}

/** Her dishes with their sizes joined. A dish still in doubt is here once a size gave it a price. */
export function platillosDe(borrador: Borrador): PlatilloListo[] {
  const dados = new Map<string, { nombre: string; precio: string }[]>();
  const deTitulo = new Map<number, PlatilloListo>();
  for (const uno of borrador.renglones) {
    if (uno.estado !== 'tamano') continue;
    const tamano = { nombre: uno.nombre, precio: uno.precio };
    const arriba = platilloDeArriba(borrador, uno.clave);
    if (arriba !== null) {
      dados.set(arriba.clave, [...(dados.get(arriba.clave) ?? []), tamano]);
      continue;
    }
    const antes = deTitulo.get(uno.seccion);
    // The first size carries the dish the title names.
    if (antes === undefined) deTitulo.set(uno.seccion, { clave: uno.clave, seccion: uno.seccion, nombre: borrador.secciones[uno.seccion] ?? '', descripcion: '', precio: '', tamanos: [tamano], falta: null });
    else deTitulo.set(uno.seccion, { ...antes, tamanos: [...antes.tamanos, tamano] });
  }
  const trae = new Map<string, string[]>();
  for (const uno of borrador.grupos) {
    if (uno.modo !== 'trae' || uno.guardado !== null) continue;
    for (const clave of uno.para) trae.set(clave, [...(trae.get(clave) ?? []), uno.opciones.join(', ')]);
  }
  // Under a dish with no price, or under the title once one of its sizes was joined.
  const esperan = new Set<string>();
  for (const uno of borrador.renglones) {
    if (uno.estado !== 'pendiente' || uno.duda !== 'pareceTamano' || uno.precio === '') continue;
    const de = platilloDeArriba(borrador, uno.clave)?.clave ?? (deSuTitulo(borrador, uno.clave) ? deTitulo.get(uno.seccion)?.clave : undefined);
    if (de !== undefined) esperan.add(de);
  }
  const listo = (sin: Omit<PlatilloListo, 'falta'>): PlatilloListo => {
    const con = { ...sin, descripcion: [sin.descripcion.trim(), ...(trae.get(sin.clave) ?? [])].filter((x) => x !== '').join(', ') };
    return { ...con, falta: esperan.has(sin.clave) ? 'espera' : faltaDe(con) };
  };
  const platillos: PlatilloListo[] = [];
  for (const uno of borrador.renglones) {
    const suyos = dados.get(uno.clave) ?? [];
    const base = [...deTitulo.values()].find((d) => d.clave === uno.clave);
    if (base !== undefined) {
      platillos.push(listo(base));
      continue;
    }
    if (uno.estado !== 'listo' && !(uno.estado === 'pendiente' && uno.duda === 'sinPrecio' && suyos.length > 0)) continue;
    const { clave, seccion, nombre, descripcion, precio } = uno;
    platillos.push(listo({ clave, seccion, nombre, descripcion, precio, tamanos: [...uno.tamanos, ...suyos] }));
  }
  return platillos;
}

/** A group as it would be saved: a list of hers, a description's choices, or a category's extras. */
export interface GrupoListo {
  readonly clave: string;
  readonly titulo: string;
  readonly minimo: number;
  readonly maximo: number | null;
  readonly opciones: readonly { readonly nombre: string; readonly precio: string }[];
  readonly para: readonly string[];
}

/** *Elige 2 guisados* → two; *hasta 3* → up to three; anything else, one. */
export function cuantasSeEligen(titulo: string): { readonly minimo: number; readonly maximo: number } {
  const m = /(?<!\p{L})(hasta\s+)?(\d{1,2}|dos|tres|cuatro|cinco)(?!\p{L}|°|er|do|ro)/iu.exec(titulo);
  if (m === null) return { minimo: 1, maximo: 1 };
  const n = { dos: 2, tres: 3, cuatro: 4, cinco: 5 }[m[2].toLowerCase()] ?? Number(m[2]);
  return n < 1 ? { minimo: 1, maximo: 1 } : { minimo: m[1] === undefined ? n : 1, maximo: n };
}

/** The name her extras are saved under. */
export const EXTRAS = 'Extras';

/** The categories with something that adds to a dish. */
export function extrasDe(borrador: Borrador): { readonly seccion: number; readonly extras: readonly RenglonLeido[] }[] {
  return borrador.secciones
    .map((_, seccion) => ({ seccion, extras: borrador.renglones.filter((uno) => uno.estado === 'extra' && uno.guardado === null && uno.seccion === seccion) }))
    .filter((uno) => uno.extras.length > 0);
}

export function gruposDe(borrador: Borrador): GrupoListo[] {
  const guardables = new Set(platillosDe(borrador).filter((p) => p.falta === null).map((p) => p.clave));
  const suyos = (para: readonly string[]) => para.filter((clave) => guardables.has(clave));
  const grupos: GrupoListo[] = borrador.grupos
    .filter((uno) => uno.modo === 'elige' && uno.guardado === null)
    .map((uno) => ({ clave: uno.clave, titulo: uno.titulo, ...cuantasSeEligen(uno.titulo), opciones: uno.opciones.map((nombre) => ({ nombre, precio: '0' })), para: suyos(uno.para) }));
  for (const uno of borrador.renglones) {
    if (uno.seElige && uno.guardado === null && uno.opciones.length > 1) grupos.push({ clave: `d${uno.clave}`, titulo: uno.nombre, minimo: 1, maximo: 1, opciones: uno.opciones.map((nombre) => ({ nombre, precio: '0' })), para: suyos([uno.clave]) });
  }
  for (const { seccion, extras } of extrasDe(borrador)) {
    grupos.push({ clave: `x${seccion}`, titulo: EXTRAS, minimo: 0, maximo: null, opciones: extras.filter((e) => cobrable(e.precio)).map((e) => ({ nombre: e.nombre, precio: e.precio })), para: suyos(borrador.extrasPara[seccion] ?? []) });
  }
  return grupos.filter((uno) => uno.para.length > 0 && uno.opciones.length > 0);
}

// ---- her menu as it is, and the one save ------------------------------------------

/** As much of her saved menu as this needs. */
export type MenuActual = Pick<Platillos, 'categorias' | 'grupos' | 'platillos'>;

/** The dishes already on her menu, and which each is. ⚠️ ONE FOR ONE: two *Pastor* read and one saved leaves one to add. */
export function yaEstan(borrador: Borrador, platillos: readonly PlatilloListo[], actual: MenuActual): Map<string, Platillo | null> {
  const suyo = new Map(borrador.renglones.map((uno) => [uno.clave, uno.guardado]));
  const quedan = [...actual.platillos];
  const ya = new Map<string, Platillo | null>();
  const toma = (clave: string, i: number) => ya.set(clave, i === -1 ? null : quedan.splice(i, 1)[0]);
  // Saved from here first, whatever she calls it now; one she has taken off her menu since is not brought back.
  for (const { clave } of platillos) {
    const id = suyo.get(clave) ?? null;
    if (id !== null) toma(clave, quedan.findIndex((p) => p.id === id));
  }
  for (const { clave, nombre } of platillos) {
    if (ya.has(clave)) continue;
    const i = quedan.findIndex((p) => mismoNombre(p.nombre) === mismoNombre(nombre));
    if (i !== -1) toma(clave, i);
  }
  return ya;
}

/**
 * What she answered the last time she brought this menu, read off her menu itself, so it is not asked twice: *Vaso* is a
 * size of her *Agua del día*, *Pambazo* does cost $45, *Con queso* is one of her extras. ⚠️ ONLY WHAT IS THERE AS READ, price included.
 */
export function conLoQueTiene(borrador: Borrador, actual: MenuActual): Borrador {
  const igual = (a: string, b: string) => mismoNombre(a) === mismoNombre(b);
  const pendientes = borrador.renglones.filter((uno) => uno.estado === 'pendiente').map((uno) => uno.clave);
  return pendientes.reduce((b, clave) => {
    const uno = b.renglones.find((r) => r.clave === clave) as RenglonLeido;
    const { pregunta } = uno;
    if (pregunta !== null) return actual.platillos.some((p) => igual(p.nombre, pregunta.nombre) && p.precio === centavos(pregunta.precio)) ? siCuesta(b, clave) : b;
    if (uno.precio === '') return b;
    const de = tamanoDe(b, clave);
    if (uno.duda === 'pareceTamano' && de !== null && actual.platillos.some((p) => igual(p.nombre, de) && p.tamanos.some((t) => igual(t.nombre, uno.nombre) && t.precio === centavos(uno.precio)))) {
      return cambiarRenglon(b, clave, { estado: 'tamano' });
    }
    const esExtra = uno.duda === 'pareceExtra' && actual.grupos.some((g) => g.opciones.some((o) => igual(o.nombre, uno.nombre) && o.extra === centavos(uno.precio)));
    return esExtra ? cambiarRenglon(b, clave, { estado: 'extra' }) : b;
  }, borrador);
}

/** A choice she already has, by its title and what may be chosen: read again, it is not asked again. */
export function yaEsta(grupo: { readonly titulo: string; readonly opciones: readonly string[] }, actual: MenuActual): boolean {
  const cosas = (titulo: string, opciones: readonly string[]) => JSON.stringify([titulo, ...opciones].map(mismoNombre));
  return actual.grupos.some((g) => cosas(g.nombre, g.opciones.map((o) => o.nombre)) === cosas(grupo.titulo, grupo.opciones));
}

/** What waits for her answer, by `clave`: a line, a dish that cannot be saved yet, a choice, or `x` and its category's place for the extras. */
export function porResponder(borrador: Borrador, actual: MenuActual): Set<string> {
  const platillos = platillosDe(borrador);
  const ya = yaEstan(borrador, platillos, actual);
  const resueltos = new Set(platillos.map((p) => p.clave));
  return new Set([
    ...borrador.renglones.filter((uno) => uno.estado === 'pendiente' && !resueltos.has(uno.clave)).map((uno) => uno.clave),
    ...platillos.filter((p) => p.falta !== null && p.falta !== 'espera' && !ya.has(p.clave)).map((p) => p.clave),
    ...borrador.grupos.filter((g) => g.guardado === null && g.modo !== 'fuera' && (g.modo === null || g.para.length === 0) && !yaEsta(g, actual)).map((g) => g.clave),
    ...extrasDe(borrador)
      .filter((e) => (borrador.extrasPara[e.seccion] ?? []).length === 0 && !yaEsta({ titulo: EXTRAS, opciones: e.extras.map((x) => x.nombre) }, actual))
      .map((e) => `x${e.seccion}`),
  ]);
}

/** One save. */
export interface Importado {
  readonly cambios: {
    readonly categorias: readonly Omit<Categoria, 'version'>[];
    readonly grupos: readonly Omit<Grupo, 'version'>[];
    readonly platillos: readonly PlatilloAGuardar[];
  };
  /** The dishes it adds, by the line each came from. */
  readonly nuevos: ReadonlyMap<string, string>;
  /** Dishes she already had, as they were before a choice was added to them. */
  readonly antes: readonly Platillo[];
}

/** A choice asks for twenty at most (`0113`). */
const SE_ELIGEN = 20;

const alFinal = (filas: readonly { readonly orden: number }[]) => filas.reduce((mayor, uno) => Math.max(mayor, uno.orden + 1), 0);
const corto = (texto: string, letrasMaximo: number) => [...texto.trim()].slice(0, letrasMaximo).join('');

/**
 * Everything new, in one save; `null` when there is nothing to add. ⚠️ CALLED ONCE PER TAP and its answer kept: a
 * retry sends the same ids, so a save whose answer was lost is not made twice.
 */
export function guardadoDe(borrador: Borrador, actual: MenuActual, nuevoId: () => string): Importado | null {
  const listos = platillosDe(borrador).filter((p) => p.falta === null);
  const ya = yaEstan(borrador, listos, actual);
  const nuevos = listos.filter((p) => !ya.has(p.clave));

  const ids = new Map(nuevos.map((p) => [p.clave, nuevoId()]));
  const conocidas = new Map(actual.categorias.map((c) => [mismoNombre(c.nombre), c.id]));
  const categorias: Omit<Categoria, 'version'>[] = [];
  const primera = alFinal(actual.categorias);
  const categoriaDe = (seccion: number): string | null => {
    const nombre = corto(borrador.secciones[seccion] ?? '', LIMITES.categoria);
    if (nombre === '') return null;
    const conocida = conocidas.get(mismoNombre(nombre));
    if (conocida !== undefined) return conocida;
    const id = nuevoId();
    conocidas.set(mismoNombre(nombre), id);
    categorias.push({ id, nombre, orden: primera + categorias.length });
    return id;
  };

  const suyos = gruposDe(borrador)
    .filter((g) => !yaEsta({ titulo: g.titulo, opciones: g.opciones.map((o) => o.nombre) }, actual))
    .map((g) => ({ ...g, id: nuevoId(), para: g.para.filter((clave) => ids.has(clave) || (ya.get(clave) ?? null) !== null) }))
    .filter((g) => g.para.length > 0);
  if (nuevos.length === 0 && suyos.length === 0) return null;
  const desdeGrupo = alFinal(actual.grupos);
  const grupos = suyos.map((g, i) => {
    const tope = Math.min(g.opciones.length, SE_ELIGEN);
    return {
      id: g.id,
      nombre: corto(g.titulo, LIMITES.grupo),
      minimo: Math.min(g.minimo, tope),
      maximo: g.maximo === null ? null : Math.min(g.maximo, tope),
      orden: desdeGrupo + i,
      opciones: g.opciones.slice(0, LIMITES.opcionesPorGrupo).map((o) => ({ id: nuevoId(), nombre: corto(o.nombre, LIMITES.nombre), extra: centavos(o.precio), noHay: null })),
    };
  });

  const desde = alFinal(actual.platillos);
  const platillos = nuevos.map((p, i) => ({
    id: ids.get(p.clave) as string,
    categoria: categoriaDe(p.seccion),
    nombre: p.nombre.trim(),
    descripcion: p.descripcion.trim() === '' ? null : p.descripcion.trim(),
    foto: null,
    precio: p.tamanos.length > 0 ? null : centavos(p.precio),
    dias: null,
    desde: null,
    hasta: null,
    activo: true,
    orden: desde + i,
    noHay: null,
    tamanos: p.tamanos.map((t) => ({ id: nuevoId(), nombre: t.nombre.trim(), precio: centavos(t.precio), noHay: null })),
    grupos: suyos.filter((g) => g.para.includes(p.clave)).map((g) => g.id).slice(0, LIMITES.gruposPorPlatillo),
  }));

  // A choice answered after its dish was saved goes to that dish, sent whole as it is now.
  const antes = listos.flatMap((p) => {
    const platillo = ya.get(p.clave) ?? null;
    return platillo !== null && suyos.some((g) => g.para.includes(p.clave)) ? [{ clave: p.clave, platillo }] : [];
  });
  const cambiados = antes.map(({ clave, platillo }) => ({
    ...platillo,
    grupos: [...platillo.grupos, ...suyos.filter((g) => g.para.includes(clave)).map((g) => g.id)].slice(0, LIMITES.gruposPorPlatillo),
  }));

  return { cambios: { categorias, grupos, platillos: [...platillos, ...cambiados] }, nuevos: ids, antes: antes.map((uno) => uno.platillo) };
}

/**
 * The draft once a save was kept: what went in it is closed, and what waits stays to be answered. ⚠️ BY WHAT WAS SENT,
 * so a line she changed while it travelled is closed as it was saved.
 */
export function yaGuardado(borrador: Borrador, { nuevos }: Importado, actual: MenuActual): Borrador {
  const ya = yaEstan(borrador, platillosDe(borrador), actual);
  const cerrado = (clave: string) => nuevos.has(clave) || ya.has(clave);
  const idDe = (clave: string) => nuevos.get(clave) ?? ya.get(clave)?.id ?? null;
  const responden = porResponder(borrador, actual);
  return {
    ...borrador,
    renglones: borrador.renglones.map((uno) => {
      if (uno.guardado !== null) return uno;
      if (cerrado(uno.clave)) return { ...uno, guardado: idDe(uno.clave) };
      if (uno.estado === 'tamano') {
        const primero = borrador.renglones.find((r) => r.seccion === uno.seccion && r.estado === 'tamano' && platilloDeArriba(borrador, r.clave) === null)?.clave;
        const de = platilloDeArriba(borrador, uno.clave)?.clave ?? primero;
        return de !== undefined && cerrado(de) ? { ...uno, guardado: idDe(de) } : uno;
      }
      return uno.estado === 'extra' && !responden.has(`x${uno.seccion}`) && (borrador.extrasPara[uno.seccion] ?? []).some(cerrado) ? { ...uno, guardado: uno.clave } : uno;
    }),
    grupos: borrador.grupos.map((g) => (g.guardado === null && g.modo !== null && g.modo !== 'fuera' && g.para.some(cerrado) ? { ...g, guardado: g.clave } : g)),
    extrasPara: Object.fromEntries(Object.entries(borrador.extrasPara).filter(([, para]) => !para.some(cerrado))),
  };
}

/** A menu holds so many dishes, categories and choices (`0113`), counted with what she already has. */
export function noCabe({ cambios }: Importado, actual: MenuActual): boolean {
  const nuevos = { categorias: cambios.categorias.length, grupos: cambios.grupos.length, platillos: cambios.platillos.filter((p) => p.version === undefined).length };
  return (['platillos', 'categorias', 'grupos'] as const).some((que) => actual[que].length + nuevos[que] > LIMITES[que]);
}

// ---- *Deshacer* -------------------------------------------------------------------

/**
 * What *Deshacer* takes back: everything the save made that nobody has touched since. ⚠️ A DISH SOMEBODY CHANGED STAYS,
 * AND SO DO ITS CATEGORY AND ITS CHOICES — and those of a dish added since — or taking them back would change it.
 * `quedan` are the names of the changed ones, to tell her.
 */
export function deshacerDe(importado: Importado, alGuardar: Platillos, ahora: Platillos): { readonly deshacer: Guardado; readonly quedan: readonly string[] } {
  const intacta = (lista: 'categorias' | 'grupos' | 'platillos', id: string) => {
    const antes = alGuardar[lista].find((uno) => uno.id === id);
    const hoy = ahora[lista].find((uno) => uno.id === id);
    return antes !== undefined && hoy !== undefined && antes.version === hoy.version;
  };
  const hechos = [...importado.nuevos.values()];
  const seVan = hechos.filter((id) => intacta('platillos', id));
  // Those she already had go back to what they were, saying which version this phone saw.
  const vuelven = importado.antes.filter((p) => intacta('platillos', p.id)).map((p) => ({ ...p, version: ahora.platillos.find((hoy) => hoy.id === p.id)?.version }));
  const seQuedan = ahora.platillos.filter((p) => !seVan.includes(p.id)).map((p) => vuelven.find((v) => v.id === p.id) ?? p);
  return {
    deshacer: {
      platillos: vuelven,
      quitar: {
        categorias: importado.cambios.categorias.map((c) => c.id).filter((id) => intacta('categorias', id) && !seQuedan.some((p) => p.categoria === id)),
        grupos: importado.cambios.grupos.map((g) => g.id).filter((id) => intacta('grupos', id) && !seQuedan.some((p) => p.grupos.includes(id))),
        platillos: seVan,
      },
    },
    quedan: seQuedan.filter((p) => (hechos.includes(p.id) || importado.antes.some((a) => a.id === p.id)) && !intacta('platillos', p.id)).map((p) => p.nombre),
  };
}

// ---- left half-way ----------------------------------------------------------------

/** What she was doing when she left. `leido` is what the reader said of `texto`; `dicho`, with her answers. */
export interface AMedias {
  readonly texto: string;
  readonly leido: Borrador;
  readonly dicho: Borrador;
}

/** ⚠️ Moved when `Borrador` changes shape: a draft of another shape reads as none. */
const FORMA = 1;

export function claveDeTraer(kitchenId: string): string {
  return `wera-cocina.traer-menu.${kitchenId}`;
}

/** Kept on this phone alone, for this kitchen; `null` forgets it. */
export function dejarAMedias(store: DeviceStore | undefined, kitchenId: string, amedias: AMedias | null): void {
  if (amedias === null) removeKey(store, claveDeTraer(kitchenId));
  else writeKey(store, claveDeTraer(kitchenId), JSON.stringify({ forma: FORMA, ...amedias }));
}

export function loQueDejo(store: DeviceStore | undefined, kitchenId: string): AMedias | null {
  try {
    const dato = JSON.parse(readKey(store, claveDeTraer(kitchenId)) ?? 'null') as (AMedias & { forma?: number }) | null;
    if (dato === null || dato.forma !== FORMA || typeof dato.texto !== 'string') return null;
    const entero = (b: Borrador) => Array.isArray(b.secciones) && Array.isArray(b.renglones) && Array.isArray(b.grupos) && typeof b.extrasPara === 'object';
    return entero(dato.leido) && entero(dato.dicho) ? { texto: dato.texto, leido: dato.leido, dicho: dato.dicho } : null;
  } catch {
    return null;
  }
}
