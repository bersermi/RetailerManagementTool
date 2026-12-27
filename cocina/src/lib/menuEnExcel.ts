// ============================================================================
// HER MENU IN AN EXCEL FILE, AND WHAT CHANGED IN IT WHEN IT COMES BACK. Pure, on `@/lib/libroDeExcel` and
// `@/lib/cambiosDeMenu`; `test/menuEnExcel.test.ts` pins it.
//
// ⚠️ A ROW IS MATCHED BY ITS *CLAVE*, never by its name first: she may rename a dish. ⚠️ THE FILE CARRIES THE MENU AS IT WAS
// (`HOJA_DE_ANTES`): only a cell she changed is a change, so a price raised on a phone after the download is not put back by a cell nobody
// touched. Changed in both places, she is asked.
// ⚠️ NOTHING IS GUESSED: a price that may be two things (*1,250* written as a word) is asked, and what is wrong is said and left out; the rest goes.
// ⚠️ A ROW ERASED ERASES NOTHING. ⚠️ ANOTHER KITCHEN'S FILE STOPS BEFORE ANYTHING IS COMPARED, or each of its rows would be a new dish.
// ⚠️⚠️ THE HEADINGS AND THE KEY ARE A FORMAT: people keep these files. A column is added freely; renaming one raises `FORMATO`, and the old name is still read.
// The file does not carry photos, days and hours, or lists of options: they stay as they are.
// ============================================================================

import { LIMITES, pesosTexto, type CategoriaAGuardar, type Platillo, type PlatilloAGuardar, type Platillos } from '@/api/platillos';
import { formatMXN } from '@/format/mxn';
import { plano, valorDe, type Cambio, type Campo, type Nuevos, type Valor } from '@/lib/cambiosDeMenu';
import { cifra, palabra, type Celda, type Fila, type Hoja, type HojaNueva } from '@/lib/libroDeExcel';
import { mismoNombre } from '@/lib/traerMenu';
import { ES } from '@/strings';

const X = ES.menuEnExcel;

export const FORMATO = 1;
/** What says it is ours, in the second sheet's first cell. Never translated, never changed. */
const SELLO = 'wera-cocina-menu';

type Columna = 'platillo' | 'tamano' | 'precio' | 'parte' | 'descripcion' | 'seVende' | 'clave';
const COLUMNAS: readonly { readonly cual: Columna; readonly ancho: number }[] = [
  { cual: 'platillo', ancho: 34 },
  { cual: 'tamano', ancho: 14 },
  { cual: 'precio', ancho: 11 },
  { cual: 'parte', ancho: 20 },
  { cual: 'descripcion', ancho: 48 },
  { cual: 'seVende', ancho: 11 },
  { cual: 'clave', ancho: 42 },
];

// ---- out ----

function filasDelMenu(menu: Platillos): Fila[] {
  const partes = new Map(menu.categorias.map((c) => [c.id, c]));
  const lugar = (p: Platillo) => (p.categoria === null ? Number.MAX_SAFE_INTEGER : (partes.get(p.categoria)?.orden ?? 0));
  const enOrden = [...menu.platillos].sort((a, b) => lugar(a) - lugar(b) || a.orden - b.orden);
  return enOrden.flatMap((p) => {
    const fila = (tamano: string, precio: number, clave: string): Fila => [
      palabra(p.nombre),
      palabra(tamano),
      cifra(pesosTexto(precio)),
      palabra(p.categoria === null ? '' : (partes.get(p.categoria)?.nombre ?? '')),
      palabra(p.descripcion ?? ''),
      palabra(p.activo ? X.si : X.no),
      palabra(clave),
    ];
    return p.precio !== null ? [fila('', p.precio, p.id)] : p.tamanos.map((t) => fila(t.nombre, t.precio, `${p.id}/${t.id}`));
  });
}

/** ⚠️ The second sheet is the first one as it left, with the format, the kitchen and the moment over it. */
export function hojasDelMenu(menu: Platillos, kitchenId: string, ahora: Date): HojaNueva[] {
  const cabeza = COLUMNAS.map(({ cual }) => palabra(X.columnas[cual]));
  const filas = filasDelMenu(menu);
  const anchos = COLUMNAS.map(({ ancho }) => ancho);
  return [
    { nombre: X.hoja, filas: [cabeza, ...filas], anchos, conCabeza: true },
    { nombre: X.hojaDeAntes, filas: [[SELLO, String(FORMATO), kitchenId, ahora.toISOString()].map(palabra), [palabra(X.noTocar)], cabeza, ...filas], anchos },
  ];
}

// ---- back: is it hers? ----

type Renglon = Readonly<Record<Columna, Celda | null>>;

interface FilaLeida extends Renglon {
  /** Its place in the sheet, as Excel numbers it. */
  readonly n: number;
}

export interface Archivo {
  readonly filas: readonly FilaLeida[];
  /** How each key was when she downloaded it; `null` when the file does not say (saved as text). */
  readonly antes: ReadonlyMap<string, Renglon> | null;
  /** The columns the file has: one she took off changes nothing. */
  readonly tiene: ReadonlySet<Columna>;
}

export type PorqueNo = 'ilegible' | 'noEsMenu' | 'otraCocina' | 'masNuevo';

function columnasEn(cabeza: Fila | undefined): Map<Columna, number> {
  const van = new Map<Columna, number>();
  (cabeza ?? []).forEach((celda, i) => {
    const cual = COLUMNAS.find((c) => plano(X.columnas[c.cual]) === plano(celda.texto))?.cual;
    if (cual !== undefined && !van.has(cual)) van.set(cual, i);
  });
  return van;
}

function renglonDe(fila: Fila, columnas: ReadonlyMap<Columna, number>): Renglon {
  return Object.fromEntries(COLUMNAS.map(({ cual }) => [cual, columnas.has(cual) ? (fila[columnas.get(cual) as number] ?? palabra('')) : null])) as unknown as Renglon;
}

/** Those of that name. Two may be told apart by an accent alone: written just as one of them, it is that one. */
function lasDe<T extends { readonly nombre: string }>(nombre: string, todas: readonly T[]): readonly T[] {
  const llano = (texto: string) => texto.normalize('NFC').replace(/\s+/g, ' ').trim().toLocaleLowerCase('es-MX');
  const iguales = todas.filter((una) => mismoNombre(una.nombre) === mismoNombre(nombre));
  const exactas = iguales.filter((una) => llano(una.nombre) === llano(nombre));
  return exactas.length > 0 ? exactas : iguales;
}

const dice = (celda: Celda | null): string => (celda?.texto ?? '').replace(/\s+/g, ' ').trim();
const platilloDe = (clave: string): string => clave.split('/')[0] as string;

export function abrirMenu(hojas: readonly Hoja[] | null, kitchenId: string, menu: Platillos): Archivo | PorqueNo {
  if (hojas === null) return 'ilegible';
  const sellada = hojas.find((h) => h.filas[0]?.[0]?.texto === SELLO);
  if (sellada !== undefined) {
    const formato = Number(sellada.filas[0]?.[1]?.texto);
    if (!Number.isInteger(formato) || formato > FORMATO) return 'masNuevo';
    if (sellada.filas[0]?.[2]?.texto !== kitchenId) return 'otraCocina';
  }
  const deAntes = sellada?.filas.findIndex((f) => columnasEn(f).has('clave')) ?? -1;
  const columnasDeAntes = columnasEn(sellada?.filas[deAntes]);
  const hoja = hojas.find((h) => h !== sellada && columnasEn(h.filas[0]).has('platillo') && columnasEn(h.filas[0]).has('precio'));
  if (hoja === undefined) return 'noEsMenu';
  const columnas = columnasEn(hoja.filas[0]);
  const filas = hoja.filas
    .map((fila, i) => ({ ...renglonDe(fila, columnas), n: i + 1 }))
    .slice(1)
    .filter((r) => COLUMNAS.some(({ cual }) => cual !== 'seVende' && dice(r[cual]) !== ''));
  const claves = filas.map((r) => dice(r.clave)).filter((c) => c !== '');
  // With no second sheet only its keys can tell: not one is of this menu, so it is not this menu.
  if (sellada === undefined && claves.length > 0 && !claves.some((c) => menu.platillos.some((p) => p.id === platilloDe(c)))) return 'otraCocina';
  const antes =
    sellada === undefined || deAntes < 0 ? null : new Map(sellada.filas.slice(deAntes + 1).map((f) => renglonDe(f, columnasDeAntes)).map((r): [string, Renglon] => [dice(r.clave), r]));
  return { filas, antes, tiene: new Set(columnas.keys()) };
}

// ---- a price, as people write one ----

/** One price, or the two it may be; `null` for what is not one. */
export type PrecioLeido = readonly [number] | readonly [number, number] | null;

export function leerPrecio(celda: Celda): PrecioLeido {
  const bueno = (centavos: number): PrecioLeido => (Number.isSafeInteger(centavos) && centavos > 0 && centavos <= LIMITES.precioCentavos ? [centavos] : null);
  // ⚠️ Excel keeps 19.50 as 19.499999999999996.
  if (celda.numero) return bueno(Math.round(Number(celda.texto) * 100));
  const escrito = celda.texto.replace(/\s|\$|mxn|pesos/gi, '');
  const pesos = (entero: string, centavos = ''): number => Number(entero.replace(/[.,]/g, '')) * 100 + Number(centavos.padEnd(2, '0'));
  const simple = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(escrito);
  if (simple !== null) return bueno(pesos(simple[1] as string, simple[2]));
  // *1,250.00* and *1.250,00*: the last mark is the centavos'.
  const conMiles = /^(\d{1,3}(?:,\d{3})+)\.(\d{1,2})$/.exec(escrito) ?? /^(\d{1,3}(?:\.\d{3})+),(\d{1,2})$/.exec(escrito);
  if (conMiles !== null) return bueno(pesos(conMiles[1] as string, conMiles[2]));
  // ⚠️ *1,250*: a thousand and something, or one peso with a digit too many.
  const dudoso = /^(\d{1,3})[.,](\d{3})$/.exec(escrito);
  if (dudoso === null) return null;
  const [mucho, poco] = [pesos(escrito), pesos(dudoso[1] as string, (dudoso[2] as string).slice(0, 2))];
  if (bueno(mucho) === null) return bueno(poco) === null ? null : [poco, poco];
  return bueno(poco) === null ? [mucho] : [mucho, poco];
}

const SI: readonly string[] = ['si', 's', 'x', 'yes', 'verdadero', 'true', '1'];
const NO: readonly string[] = ['no', 'n', 'falso', 'false', '0'];

// ---- what she sees before anything is saved ----

/** What she answered, by the question's key: which of its options. */
export type Respuestas = Readonly<Record<string, number>>;

export interface Pregunta {
  readonly clave: string;
  readonly texto: string;
  readonly opciones: readonly string[];
  readonly elegida: number | undefined;
}

export interface Linea {
  readonly campo: Campo;
  readonly tamano: string | null;
  /** As she reads it; empty for nothing. */
  readonly antes: string;
  readonly ahora: string;
  /** A price that moves by half or more: said, never stopped. */
  readonly grande: boolean;
}

export interface Revisado {
  readonly clave: string;
  readonly nombre: string;
  readonly nuevo: boolean;
  readonly lineas: readonly Linea[];
  readonly preguntas: readonly Pregunta[];
  /** Why something of it is not saved. */
  readonly problemas: readonly string[];
}

export interface Revision {
  readonly cambios: readonly Cambio[];
  readonly nuevos: Nuevos;
  /** Only what changes, asks or is wrong, in the file's order. */
  readonly platillos: readonly Revisado[];
  readonly porResponder: number;
  /** Dishes of her menu the file does not name: they stay as they are. */
  readonly ausentes: number;
}

const GRANDE = 1.5;

/** The id a new thing will have: the same for the same name while the file is open, or a second look would make another. */
export type IdDe = (clave: string) => string;

export function revisarMenu(archivo: Archivo, menu: Platillos, respuestas: Respuestas, idDe: IdDe): Revision {
  const { filas, antes, tiene } = archivo;
  const cambios: Cambio[] = [];
  const categorias: CategoriaAGuardar[] = [];
  const platillos: PlatilloAGuardar[] = [];
  const van = new Map<string, { nombre: string; nuevo: boolean; lineas: Linea[]; preguntas: Pregunta[]; problemas: string[] }>();
  const de = (clave: string, nombre: string, nuevo = false) => {
    const uno = van.get(clave) ?? { nombre, nuevo, lineas: [], preguntas: [], problemas: [] };
    van.set(clave, uno);
    return uno;
  };

  /** The part of that name: hers, or one this file makes. */
  function parteDe(nombre: string): string {
    const [suya] = lasDe(nombre, [...menu.categorias, ...categorias]);
    if (suya !== undefined) return suya.id;
    const orden = Math.min(9999, [...menu.categorias, ...categorias].reduce((mayor, c) => Math.max(mayor, c.orden + 1), 0));
    const nueva = { id: idDe(`parte:${mismoNombre(nombre)}`), nombre, orden };
    categorias.push(nueva);
    return nueva.id;
  }
  const nombreDeParte = (id: Valor | undefined): string => [...menu.categorias, ...categorias].find((c) => c.id === id)?.nombre ?? '';

  /** The price of a cell, asked when it may be two; `undefined` while it cannot be known, and then it is said. */
  function precioDe(r: FilaLeida, sale: { preguntas: Pregunta[]; problemas: string[] }): number | undefined {
    const celda = r.precio ?? palabra('');
    if (dice(celda) === '') return void sale.problemas.push(X.falta.precio(dice(r.tamano)));
    const leido = leerPrecio(celda);
    if (leido === null) return void sale.problemas.push(X.falta.precioRaro(dice(celda)));
    if (leido.length === 1) return leido[0];
    const clave = `${r.n}|duda`;
    const elegida = respuestas[clave];
    sale.preguntas.push({ clave, texto: X.duda(dice(celda)), opciones: [...new Set(leido)].map((centavos) => formatMXN(centavos)), elegida });
    return elegida === undefined ? undefined : leido[elegida];
  }

  // ---- which row is which dish ----
  const enMenu = (clave: string) => {
    const [id, tamano = null] = clave.split('/');
    const p = menu.platillos.find((uno) => uno.id === id);
    const t = p?.tamanos.find((uno) => uno.id === tamano) ?? null;
    return p === undefined || (tamano === null) !== (p.precio !== null) || (tamano !== null && t === null) ? undefined : { p, t };
  };
  const suyas = new Map<string, FilaLeida>();
  /** Those written by hand, found by their name: what they leave empty was not said, and takes nothing off. */
  const aMano = new Set<string>();
  const sinClave: FilaLeida[] = [];
  const seParece = (r: FilaLeida, clave: string): boolean => {
    const { p, t } = enMenu(clave) as { p: Platillo; t: Platillo['tamanos'][number] | null };
    const era = antes?.get(clave);
    const nombres = [p.nombre, dice(era?.platillo ?? null)].map(mismoNombre);
    return nombres.includes(mismoNombre(dice(r.platillo))) && (t === null || [t.nombre, dice(era?.tamano ?? null)].map(mismoNombre).includes(mismoNombre(dice(r.tamano))));
  };
  for (const r of filas) {
    const clave = dice(r.clave);
    if (clave === '') sinClave.push(r);
    else if (enMenu(clave) === undefined) de(`fila:${r.n}`, dice(r.platillo)).problemas.push(X.falta.yaNoEsta);
    else {
      // ⚠️ A ROW COPIED TO MAKE ANOTHER DISH brings the key along: the one that keeps the name is the dish.
      const otra = suyas.get(clave);
      if (otra === undefined) suyas.set(clave, r);
      else if (seParece(otra, clave) === seParece(r, clave)) de(`fila:${r.n}`, dice(r.platillo)).problemas.push(X.falta.repetido);
      else if (seParece(otra, clave)) sinClave.push(r);
      else {
        suyas.set(clave, r);
        sinClave.push(otra);
      }
    }
  }
  const porNombre = new Map<string, FilaLeida[]>();
  for (const r of sinClave.sort((a, b) => a.n - b.n)) {
    const nombre = mismoNombre(dice(r.platillo));
    if (nombre === '') {
      de(`fila:${r.n}`, X.renglon(r.n)).problemas.push(X.falta.nombre);
      continue;
    }
    const iguales = lasDe(dice(r.platillo), menu.platillos);
    if (iguales.length === 0) {
      porNombre.set(nombre, [...(porNombre.get(nombre) ?? []), r]);
      continue;
    }
    // No key and the name of one she has: that one, if there is only one and the file does not bring it already.
    const claves = iguales.flatMap((p) => (p.precio !== null ? (dice(r.tamano) === '' ? [p.id] : []) : lasDe(dice(r.tamano), p.tamanos).map((t) => `${p.id}/${t.id}`)));
    const [clave] = claves;
    if (claves.length === 1 && clave !== undefined && !suyas.has(clave)) {
      suyas.set(clave, r);
      aMano.add(clave);
    } else de(`fila:${r.n}`, dice(r.platillo)).problemas.push(claves.length === 0 ? X.falta.tamanoNuevo : X.falta.repetido);
  }

  // ---- what changed in each she has ----
  const porPlatillo = new Map<string, [string, FilaLeida][]>();
  for (const [clave, r] of suyas) porPlatillo.set(platilloDe(clave), [...(porPlatillo.get(platilloDe(clave)) ?? []), [clave, r]]);

  for (const [id, renglones] of porPlatillo) {
    const p = menu.platillos.find((uno) => uno.id === id) as Platillo;
    const sale = { nombre: p.nombre, nuevo: false, lineas: [] as Linea[], preguntas: [] as Pregunta[], problemas: [] as string[] };

    /** `hay`, `era` and `quiere` as she reads them. Equal to what it was, nobody touched it; `a` is asked for only when it is a change. */
    const comparar = (campo: Campo, tamano: string | null, hay: string, era: string, quiere: string, a: () => Valor | undefined, grande = false) => {
      if (quiere === era || quiere === hay) return;
      if (hay !== era) {
        // ⚠️ With what it is now: moved again, it is asked again.
        const clave = `${id}|${tamano ?? ''}|${campo}|${hay}`;
        const elegida = respuestas[clave];
        const nombre = tamano === null ? null : (p.tamanos.find((t) => t.id === tamano)?.nombre ?? null);
        sale.preguntas.push({ clave, texto: X.ambos(X.campos[campo], nombre), opciones: [X.delArchivo(quiere), X.elDeAhora(hay)], elegida });
        if (elegida !== 0) return;
      }
      const valor = a();
      if (valor === undefined) return;
      cambios.push({ platillo: id, tamano, campo, de: valorDe(p, tamano, campo) as Valor, a: valor });
      sale.lineas.push({ campo, tamano: tamano === null ? null : (p.tamanos.find((t) => t.id === tamano)?.nombre ?? null), antes: hay, ahora: quiere, grande });
    };

    /** What a column says of the dish: the same on each of its rows, but for those she changed. */
    const delPlatillo = (columna: Columna): { era: string; quiere: string } | null => {
      if (!tiene.has(columna)) return null;
      const hay = columna === 'platillo' ? p.nombre : columna === 'parte' ? nombreDeParte(p.categoria) : columna === 'descripcion' ? (p.descripcion ?? '') : p.activo ? X.si : X.no;
      const leidos = renglones.map(([clave, r]) => ({
        era: antes?.has(clave) ? dice((antes.get(clave) as Renglon)[columna]) : null,
        quiere: aMano.has(clave) && (columna === 'platillo' || dice(r[columna]) === '') ? hay : dice(r[columna]),
      }));
      const era = leidos.find((x) => x.era !== null)?.era ?? null;
      const distintos = [...new Set(leidos.filter((x) => x.quiere !== (x.era ?? hay) && x.quiere !== hay).map((x) => x.quiere))];
      if (distintos.length > 1) {
        sale.problemas.push(X.falta.dosCosas(X.columnas[columna]));
        return null;
      }
      return { era: era ?? hay, quiere: distintos[0] ?? era ?? hay };
    };

    const nombre = delPlatillo('platillo');
    if (nombre !== null) {
      if (nombre.quiere === '') sale.problemas.push(X.falta.nombre);
      else if ([...nombre.quiere].length > LIMITES.nombre) sale.problemas.push(X.falta.largo(X.columnas.platillo, LIMITES.nombre));
      else comparar('nombre', null, p.nombre, nombre.era, nombre.quiere, () => nombre.quiere);
    }
    for (const [clave, r] of renglones) {
      const { t } = enMenu(clave) as { t: Platillo['tamanos'][number] | null };
      const era = antes?.get(clave);
      if (t !== null && tiene.has('tamano') && !aMano.has(clave)) {
        const quiere = dice(r.tamano);
        if (quiere === '' || [...quiere].length > LIMITES.tamano) sale.problemas.push(X.falta.tamano(LIMITES.tamano));
        else comparar('tamano', t.id, t.nombre, era === undefined ? t.nombre : dice(era.tamano), quiere, () => quiere);
      }
      const precio = precioDe(r, sale);
      if (precio === undefined) continue;
      const hay = (t?.precio ?? p.precio) as number;
      const deAntes = era?.precio == null ? null : leerPrecio(era.precio);
      const proporcion = Math.max(precio / hay, hay / precio);
      comparar('precio', t?.id ?? null, formatMXN(hay), formatMXN(deAntes?.[0] ?? hay), formatMXN(precio), () => precio, proporcion >= GRANDE);
    }
    const parte = delPlatillo('parte');
    if (parte !== null) {
      if ([...parte.quiere].length > LIMITES.categoria) sale.problemas.push(X.falta.largo(X.columnas.parte, LIMITES.categoria));
      else {
        const hay = nombreDeParte(p.categoria);
        // The same part with another accent or capital is the same part.
        const quiere = mismoNombre(parte.quiere) === mismoNombre(hay) ? hay : mismoNombre(parte.quiere) === mismoNombre(parte.era) ? parte.era : parte.quiere;
        comparar('parte', null, hay, parte.era, quiere, () => (quiere === '' ? null : parteDe(quiere)));
      }
    }
    const descripcion = delPlatillo('descripcion');
    if (descripcion !== null) {
      if ([...descripcion.quiere].length > LIMITES.descripcion) sale.problemas.push(X.falta.largo(X.columnas.descripcion, LIMITES.descripcion));
      else comparar('descripcion', null, p.descripcion ?? '', descripcion.era, descripcion.quiere, () => descripcion.quiere || null);
    }
    const vende = delPlatillo('seVende');
    if (vende !== null && vende.quiere !== '') {
      const si = SI.includes(plano(vende.quiere));
      if (!si && !NO.includes(plano(vende.quiere))) sale.problemas.push(X.falta.seVende(vende.quiere));
      else comparar('activo', null, p.activo ? X.si : X.no, SI.includes(plano(vende.era)) ? X.si : X.no, si ? X.si : X.no, () => si);
    }
    if (sale.lineas.length + sale.preguntas.length + sale.problemas.length > 0) van.set(id, sale);
  }

  // ---- the new ones ----
  let orden = menu.platillos.reduce((mayor, p) => Math.max(mayor, p.orden + 1), 0);
  for (const [nombre, renglones] of porNombre) {
    const [primera] = renglones as [FilaLeida, ...FilaLeida[]];
    const sale = de(`nuevo:${nombre}`, dice(primera.platillo), true);
    const antesDe = sale.problemas.length;
    const conTamanos = renglones.some((r) => dice(r.tamano) !== '');
    const nombres = renglones.map((r) => mismoNombre(dice(r.tamano)));
    if ([...sale.nombre].length > LIMITES.nombre) sale.problemas.push(X.falta.largo(X.columnas.platillo, LIMITES.nombre));
    if (new Set(nombres).size < nombres.length) sale.problemas.push(X.falta.repetido);
    else if (conTamanos && (nombres.includes('') || renglones.length > LIMITES.tamanosPorPlatillo || renglones.some((r) => [...dice(r.tamano)].length > LIMITES.tamano))) sale.problemas.push(X.falta.tamano(LIMITES.tamano));
    const alguno = (columna: Columna) => renglones.map((r) => dice(r[columna])).find((x) => x !== '') ?? '';
    const [parte, descripcion, vende] = [alguno('parte'), alguno('descripcion'), alguno('seVende')];
    if ([...parte].length > LIMITES.categoria) sale.problemas.push(X.falta.largo(X.columnas.parte, LIMITES.categoria));
    if ([...descripcion].length > LIMITES.descripcion) sale.problemas.push(X.falta.largo(X.columnas.descripcion, LIMITES.descripcion));
    if (vende !== '' && ![...SI, ...NO].includes(plano(vende))) sale.problemas.push(X.falta.seVende(vende));
    const precios = renglones.map((r) => precioDe(r, sale));
    renglones.forEach((r, i) => {
      const centavos = precios[i];
      if (centavos !== undefined) sale.lineas.push({ campo: 'precio', tamano: dice(r.tamano) || null, antes: '', ahora: formatMXN(centavos), grande: false });
    });
    for (const [campo, ahora] of [['parte', parte], ['descripcion', descripcion]] as const) {
      if (ahora !== '') sale.lineas.push({ campo, tamano: null, antes: '', ahora, grande: false });
    }
    if (sale.problemas.length > antesDe || precios.includes(undefined)) continue;
    platillos.push({
      id: idDe(`platillo:${nombre}`),
      categoria: parte === '' ? null : parteDe(parte),
      nombre: sale.nombre,
      descripcion: descripcion || null,
      foto: null,
      precio: conTamanos ? null : (precios[0] as number),
      dias: null,
      desde: null,
      hasta: null,
      activo: vende === '' || SI.includes(plano(vende)),
      orden: Math.min(9999, orden),
      noHay: null,
      tamanos: conTamanos ? renglones.map((r, i) => ({ id: idDe(`tamano:${nombre}|${mismoNombre(dice(r.tamano))}`), nombre: dice(r.tamano), precio: precios[i] as number, noHay: null })) : [],
      grupos: [],
    });
    orden += 1;
  }

  const lista = [...van].map(([clave, uno]) => ({ clave, ...uno }));
  return {
    cambios,
    nuevos: { categorias, platillos },
    platillos: lista,
    porResponder: lista.reduce((n, uno) => n + uno.preguntas.filter((q) => q.elegida === undefined).length, 0),
    ausentes: menu.platillos.filter((p) => !porPlatillo.has(p.id)).length,
  };
}

/** Does her menu, with these, still fit? */
export function noCabeEnElMenu({ nuevos }: Revision, menu: Platillos): boolean {
  return menu.platillos.length + nuevos.platillos.length > LIMITES.platillos || menu.categorias.length + nuevos.categorias.length > LIMITES.categorias;
}
