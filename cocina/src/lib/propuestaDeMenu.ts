// ============================================================================
// FROM THE MENU SHE WROTE TO DISHES SHE CAN CORRECT. Reads her text (`@/vecinos/menu`'s `menuDe`) and
// proposes categories, dishes, sizes and choices, for a screen that shows them before anything is kept.
//
//   Guisados: mole, milanesa, rajas              a set of choices
//   Agua del día vaso $18 litro $35              a dish with two sizes
//   Chilaquiles - verdes o rojos $75             a dish with two choices
//
// ⚠️ NO LINE IS LOST: each one comes back as a category, a dish, a set of choices or an extra.
// ⚠️ NO PRICE IS GUESSED: every price is one `menuDe` read, or an amount with `$` right after a size
// this file knows. Anything else is a dish with no price and a `duda`, in her own words.
// Its screen is *Traer mi menú escrito* (`@/lib/traerMenu`).
// ============================================================================

import { menuDe, type RenglonDeMenu } from '@/vecinos/menu';

/**
 * Why she has to look at a line: it names no price; it names one that reads more than one way; it is only
 * a size (*Vaso $18*, under its dish); it tells something and sells nothing (*Envío $20*, *Horario: …*);
 * a list may be what a dish brings, and no choice (*Comida corrida: sopa, arroz y agua*); or it may add to
 * another dish and not be sold alone (*Con huevo $15*, *+ Aguacate $15*, a line under *Extras*).
 */
export type Duda = 'sinPrecio' | 'precioNoClaro' | 'pareceTamano' | 'pareceAviso' | 'pareceLoQueTrae' | 'pareceExtra';

/** `precio` in integer centavos. */
export interface TamanoPropuesto {
  readonly nombre: string;
  readonly precio: number;
}

export interface PlatilloPropuesto {
  readonly nombre: string;
  readonly descripcion: string | null;
  /** In integer centavos; `null` when it has sizes, or no price that reads one way. */
  readonly precio: number | null;
  readonly tamanos: readonly TamanoPropuesto[];
  /** What she lets them choose, read from her description; it stays in the description too. */
  readonly opciones: readonly string[];
  readonly duda: Duda | null;
  /** *Pastor 18*, with no `$`: the dish it would be if she says that is its price. ⚠️ To ask her, never to save. */
  readonly pregunta: { readonly nombre: string; readonly precio: number } | null;
}

export interface GrupoPropuesto {
  readonly titulo: string;
  readonly opciones: readonly string[];
  readonly duda: Duda | null;
}

/** What adds to a dish's price: *Con huevo + $15*. In integer centavos. */
export interface ExtraPropuesto {
  readonly nombre: string;
  readonly precio: number;
}

export interface CategoriaPropuesta {
  readonly titulo: string | null;
  readonly platillos: readonly PlatilloPropuesto[];
  readonly grupos: readonly GrupoPropuesto[];
  readonly extras: readonly ExtraPropuesto[];
}

const MEDIDA = '(?:medio|media|1/2|1/4|½|¼|1)\\s+(?:litro|orden|kilo|l|kg)|litro|kilo|vaso|jarra|taza|chic[oa]|median[oa]|grande|individual|familiar|complet[oa]|orden|media|pieza|sencill[oa]|doble|ch|gde';
const SOLO_MEDIDA = new RegExp(`^(?:${MEDIDA})$`, 'iu');
/** A size and its amount, `$` required: *vaso $18*, *1/2 orden: $40*. */
const TAMANO = new RegExp(`(?<![\\p{L}\\d/])(${MEDIDA})\\s*[:=\\-–—.…]*\\s*\\$\\s?(\\d{1,3}(?:,\\d{3})+|\\d{1,5})(?:\\.(\\d{2}))?(?![\\d.,]*\\d)`, 'giu');

/** What may stand between two sizes, or around them. */
const SEPARADOR = /^[\s,;/|()·.\-–—]*(?:[yo]\s+)?$/iu;

const DIA = '(?:lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bados?|domingos?)';

/** A line that tells something and sells nothing. */
const AVISO = new RegExp(
  `^(?:incluye|horarios?|abrimos|abiert[oa]|cerrad[oa]|pedidos?|tel[eé]fono|tel|cel|whats(?:app)?|direcci[oó]n|ubicad[oa]s?|ubicaci[oó]n|sucursal(?:es)?|estamos|nota|servicio|env[ií]os?|entregas?|promoci[oó]n|precios?|costos?|total|pagos?|(?:m[eé]todos?|formas?) de pago|aceptamos|acepta|d[ií]as?|hola|buen[oa]s|gracias|${DIA})(?![\\p{L}])`,
  'iu',
);

/** A title that asks to choose, so what follows it is choices. */
const ELIGE = /^(?:elige|escoge|a elegir|a escoger|opciones|guisados?|salsas?|sabores|rellenos?|carnes?|sopas?|aguas?|tipos? de)(?!\p{L})/iu;

/** A section of things that add to a dish. */
const EXTRAS = /^(?:extras?|adicional(?:es)?|agregados?|complementos?)(?!\p{L})/iu;

/** A line whose first words add to another dish: *Con huevo*, *Extra queso*. */
const PARECE_EXTRA = /^(?:con|extra)\s/iu;

/** A name with no drawing and no mark before it: *¡Gracias!*, *📍 Ubicados*. */
function sinAdorno(texto: string): string {
  return texto.replace(/^[^\p{L}\p{N}$+]+/u, '');
}

function esAviso(texto: string): boolean {
  return AVISO.test(sinAdorno(texto));
}

function tieneMonto(linea: string): boolean {
  return /\$|\d\s?(?:pesos|mxn)\b/i.test(linea);
}

function tamanosDe(linea: string): { nombre: string; tamanos: TamanoPropuesto[] } | null {
  const hallados = [...linea.matchAll(TAMANO)];
  if (hallados.length < 2) return null;
  const inicio = hallados[0].index;
  let hasta = inicio;
  for (const uno of hallados) {
    if (!SEPARADOR.test(linea.slice(hasta, uno.index))) return null;
    hasta = uno.index + uno[0].length;
  }
  if (!SEPARADOR.test(linea.slice(hasta))) return null;

  const nombre = linea.slice(0, inicio).replace(/[\s.…:,(=\-–—]+$/u, '').replace(/\s+de$/iu, '');
  // A number left at the end was part of the size: *Barbacoa 2 kilo $600*, *Carne 2 y medio kilo $300*.
  if (nombre === '' || /(?:[\d½¼]|(?<!\p{L})(?:y|un|una|dos|tres|cuatro|cinco|seis|diez))$/iu.test(nombre) || tieneMonto(nombre)) return null;
  const tamanos = hallados.map((uno) => ({
    nombre: uno[1].charAt(0).toLocaleUpperCase('es-MX') + uno[1].slice(1),
    precio: Number(uno[2].replace(/,/g, '')) * 100 + Number(uno[3] ?? '0'),
  }));
  // The same size twice reads as a mistake of hers, and only she knows which amount holds.
  if (new Set(tamanos.map((uno) => uno.nombre.toLocaleLowerCase('es-MX'))).size < tamanos.length) return null;
  return { nombre, tamanos };
}

/** A day, a way to take it, or doing without: not something she would list to choose. */
const NO_SE_ELIGE = new RegExp(`^(?:${DIA}|para|sin|aqu[ií]|llevar)(?!\\p{L})`, 'iu');

/** *verdes o rojos, con huevo* → two; *res, pollo o cerdo* → three; anything less clear → none. */
function opcionesDe(descripcion: string | null): string[] {
  if (descripcion === null) return [];
  const partes = descripcion.replace(/\.$/, '').split(/\s*,\s*/);
  const conO = partes.findIndex((parte) => /\s[ou]\s/iu.test(parte));
  // Choices are the whole description, or its first part: *sopa, arroz, pollo o res* lists what comes with it.
  if (conO === -1 || (conO > 0 && conO < partes.length - 1)) return [];
  const juntas = partes.slice(0, conO + 1).flatMap((parte) => parte.split(/\s+[ou]\s+/iu));
  const limpias = juntas.map((una, i) => (i === 0 ? una.replace(/^(?:a elegir:?|con|de|en)\s+/iu, '') : una).trim());
  if (conO > 0 && /^(?:con|incluye|sopa|arroz|consom[eé])(?:\s|$)/iu.test(partes[0])) return [];
  const claras = limpias.every((una) => una !== '' && una.split(' ').length <= 3 && !/\sy\s|\d|:/iu.test(una) && !NO_SE_ELIGE.test(una));
  return claras ? limpias : [];
}

function grupoDe(linea: string): GrupoPropuesto | null {
  const m = /^([^:]{2,40}):\s*(\S.*)$/u.exec(linea);
  if (m === null || tieneMonto(linea) || esAviso(m[1])) return null;
  const opciones = m[2]
    .replace(/\.$/, '')
    .split(/\s*[,;/]\s*|\s+[oyu]\s+/iu)
    .map((una) => una.trim())
    .filter((una) => una !== '');
  if (opciones.length < 2 || opciones.some((una) => /\d/.test(una))) return null;
  const seElige = ELIGE.test(m[1]) || /\s[ou]\s/iu.test(m[2]);
  return { titulo: m[1].trim(), opciones, duda: seElige ? null : 'pareceLoQueTrae' };
}

function enMayusculas(linea: string): boolean {
  return /\p{Lu}{4}/u.test(linea) && linea === linea.toLocaleUpperCase('es-MX');
}

function escritoDe(renglon: RenglonDeMenu): string {
  return renglon.descripcion === null ? renglon.nombre : `${renglon.nombre} - ${renglon.descripcion}`;
}

/** *Pastor $18 c/u* says one price; what follows it adds nothing. */
function sinCadaUno(renglon: RenglonDeMenu): RenglonDeMenu {
  if (renglon.precio !== null) return renglon;
  const linea = renglon.nombre.replace(/\s*(?:c\/u|cada un[oa]|\.-)\.?$/iu, '');
  return linea === renglon.nombre ? renglon : (leidoSolo(linea) ?? renglon);
}

/** One line read alone, when it has a price. */
function leidoSolo(linea: string): RenglonDeMenu | null {
  const uno = menuDe(linea)[0]?.renglones[0];
  return uno !== undefined && uno.precio !== null ? uno : null;
}

function extraDe(linea: string): ExtraPropuesto | null {
  const m = /^(?:extra:?\s+)?([^+$\d]+?)\s*\+\s*(\$\s?[\d,.]+)$/iu.exec(linea);
  // *+ $15 con queso*, the amount first.
  const alReves = /^\+\s*(\$\s?[\d,.]+)\s+([^+$\d]+)$/u.exec(linea);
  const leido = m !== null ? leidoSolo(`${m[1]} ${m[2]}`) : alReves !== null ? leidoSolo(`${alReves[2]} ${alReves[1]}`) : null;
  return leido === null || leido.precio === null ? null : { nombre: leido.nombre, precio: leido.precio };
}

function dudaDe({ nombre, precio }: RenglonDeMenu): Duda | null {
  if (esAviso(nombre) || /\d{4}[\s-]?\d{4}/.test(nombre)) return 'pareceAviso';
  if (SOLO_MEDIDA.test(nombre)) return 'pareceTamano';
  // A `+` first is an extra, or the bullet of a list: only she knows.
  if (precio !== null) return PARECE_EXTRA.test(nombre) || nombre.startsWith('+') ? 'pareceExtra' : null;
  return /\d/.test(nombre) ? 'precioNoClaro' : 'sinPrecio';
}

/** The least and the most, in pesos, a number with no `$` is asked about: not a *Combo 2*, not a year or a phone. */
const PREGUNTA = { desde: 5, hasta: 1000 } as const;

/** *Pastor 18* → is it $18? Nothing when the number may be a piece count, a deal or a measure. */
function preguntaDe(linea: string): PlatilloPropuesto['pregunta'] {
  const m = /^(\D*\p{L}\D*?)[\s.…:=\-–—]+(\d{1,4})$/u.exec(linea);
  if (m === null || /(?:^|\s)(?:x|por|a|de|desde|hasta|o|y|u|más|mas|combo|paquete|menú|menu|no|núm|num)\.?$/iu.test(m[1])) return null;
  const pesos = Number(m[2]);
  if (pesos < PREGUNTA.desde || pesos > PREGUNTA.hasta) return null;
  return { nombre: m[1].trim(), precio: pesos * 100 };
}

function platilloDe(escrito: RenglonDeMenu): PlatilloPropuesto {
  const renglon = sinCadaUno(escrito);
  if (renglon.precio === null) {
    const conTamanos = tamanosDe(renglon.nombre);
    if (conTamanos !== null) {
      const guion = /^(.*?\S)\s+[-–—]\s+(\S.*)$/u.exec(conTamanos.nombre);
      const descripcion = guion?.[2] ?? null;
      const nombre = guion?.[1] ?? conTamanos.nombre;
      return { nombre, descripcion, precio: null, tamanos: conTamanos.tamanos, opciones: opcionesDe(descripcion), duda: esAviso(nombre) ? 'pareceAviso' : null, pregunta: null };
    }
  }
  const { descripcion, precio } = renglon;
  const duda = dudaDe(renglon);
  const nombre = duda === 'pareceExtra' ? renglon.nombre.replace(/^\+\s*/, '') : renglon.nombre;
  return { nombre, descripcion, precio, tamanos: [], opciones: opcionesDe(descripcion), duda, pregunta: duda === 'precioNoClaro' ? preguntaDe(escritoDe(renglon)) : null };
}

interface CategoriaEnCurso {
  titulo: string | null;
  readonly platillos: PlatilloPropuesto[];
  readonly grupos: GrupoPropuesto[];
  readonly extras: ExtraPropuesto[];
}

function vacia(titulo: string | null): CategoriaEnCurso {
  return { titulo, platillos: [], grupos: [], extras: [] };
}

/** A `#` line. One with a price is a dish too, and one with a list is a set of choices too. */
function abierta(titulo: string | null): CategoriaEnCurso {
  if (titulo === null) return vacia(null);
  const grupo = grupoDe(titulo);
  if (grupo !== null) return { ...vacia(grupo.titulo), grupos: [grupo] };
  if (!tieneMonto(titulo)) return vacia(titulo);
  const platillo = platilloDe(menuDe(titulo)[0].renglones[0]);
  return { ...vacia(platillo.duda === null ? platillo.nombre : titulo.replace(/\s*[-–—:.…]*\s*\$.*$/u, '')), platillos: [platillo] };
}

/** Which of the lines `menuDe` reads come after an empty one, in its order: it drops them, and they end a list. */
function trasUnHueco(texto: string): boolean[] {
  const tras: boolean[] = [];
  let hueco = false;
  for (const cruda of texto.split(/\r\n?|\n/)) {
    if (menuDe(cruda).length === 0) {
      hueco = true;
      continue;
    }
    tras.push(hueco);
    hueco = false;
  }
  return tras;
}

/** Her menu as dishes to correct — `[]` for a text with nothing in it. */
export function platillosPropuestos(texto: string): CategoriaPropuesta[] {
  const propuesta: CategoriaEnCurso[] = [];
  const huecos = trasUnHueco(texto);
  let leidas = 0;
  for (const seccion of menuDe(texto)) {
    if (seccion.titulo !== null) leidas += 1;
    const primera = leidas;
    leidas += seccion.renglones.length;
    // Capitals open a category only in a menu whose dishes are not all written that way.
    const gritaTodo = !seccion.renglones.some((uno) => uno.precio !== null && !enMayusculas(uno.nombre));
    const lineas = seccion.renglones.map(escritoDe);
    const sinMonto = (i: number) => i < lineas.length && seccion.renglones[i].precio === null && !/\d/.test(lineas[i]);
    const abre = (i: number) =>
      sinMonto(i) && i < lineas.length - 1 && (/:$/u.test(lineas[i]) || (!gritaTodo && seccion.renglones[i].descripcion === null && enMayusculas(lineas[i])));

    let actual = abierta(seccion.titulo);
    propuesta.push(actual);
    for (let i = 0; i < lineas.length; i += 1) {
      const linea = lineas[i];
      if (abre(i)) {
        const titulo = linea.replace(/\s*:$/u, '');
        // *Elige tu guisado:* and a dish a line, none with a price: they are its choices.
        let hasta = i + 1;
        while (sinMonto(hasta) && (hasta === i + 1 || !huecos[primera + hasta]) && !abre(hasta) && !esAviso(lineas[hasta])) hasta += 1;
        if (ELIGE.test(titulo) && hasta - i > 2) {
          actual.grupos.push({ titulo, opciones: lineas.slice(i + 1, hasta), duda: null });
          i = hasta - 1;
          continue;
        }
        if (actual.titulo === null && actual.platillos.length + actual.grupos.length + actual.extras.length === 0) propuesta.pop();
        actual = vacia(titulo);
        propuesta.push(actual);
        continue;
      }
      const renglon = seccion.renglones[i];
      const grupo = renglon.precio === null ? grupoDe(linea) : null;
      const extra = renglon.precio === null ? extraDe(linea) : null;
      if (grupo !== null) actual.grupos.push(grupo);
      else if (extra !== null) actual.extras.push(extra);
      else {
        const platillo = platilloDe(renglon);
        const deExtras = platillo.duda === null && EXTRAS.test(sinAdorno(actual.titulo ?? ''));
        actual.platillos.push(deExtras ? { ...platillo, duda: 'pareceExtra' } : platillo);
      }
    }
  }
  return propuesta;
}

/** How many lines wait for her to look at them. */
export function porRevisar(propuesta: readonly CategoriaPropuesta[]): number {
  return propuesta.reduce((suma, categoria) => suma + [...categoria.platillos, ...categoria.grupos].filter((uno) => uno.duda !== null).length, 0);
}
