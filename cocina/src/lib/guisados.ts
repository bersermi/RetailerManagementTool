import { parseCount, type LineDraft, type Listing } from '@/api/listing';
import { TOPES, type ChoiceBody, type Elecciones } from '@/api/guisados';
import type { Grupo, Platillos } from '@/api/platillos';
import { ES } from '@/strings';

// ============================================================================
// WHICH GUISADO, ON HER OFFER, PURE. Card 133 of the board: a dish of her offer may carry one list of
// her menu, and the neighbour chooses from it when she reserves. `test/guisados.test.ts` pins it.
//
// ⚠️ NOTHING IS ASKED UNTIL SHE TOUCHES IT: a dish starts with no list, and publishes as it always has.
// ⚠️ WHAT COSTS MORE, OR HAS RUN OUT TODAY, STARTS UNTICKED, though it be all of them: the offer has one price, and a
// careless tap must not give it away.
// ============================================================================

export interface OpcionDeOferta {
  /** The option of her menu; `null` when it is no longer there. */
  readonly id: string | null;
  readonly nombre: string;
  readonly va: boolean;
  /** How many of it, as she types it; empty: the ones there are of the dish. */
  readonly cuantos: string;
  readonly aviso: 'extra' | 'noHay' | null;
}

export interface Elige {
  /** The list of her menu, or `null` for one repeated whose list is gone. */
  readonly lista: string | null;
  readonly pregunta: string;
  readonly opciones: readonly OpcionDeOferta[];
}

/** The lists a neighbour can choose from: hers, with something in them. */
export function listasParaElegir(menu: Platillos | undefined, elecciones: Elecciones | undefined): readonly Grupo[] {
  if (menu === undefined || !menu.seOfrecen || elecciones === undefined || !elecciones.seOfrece) return [];
  return menu.grupos.filter((g) => g.opciones.length > 0);
}

const avisoDe = (o: Grupo['opciones'][number], hoy: string): OpcionDeOferta['aviso'] => (o.noHay === hoy ? 'noHay' : o.extra > 0 ? 'extra' : null);

/** One list on a dish. */
export function eligeDe(lista: Grupo, hoy: string): Elige {
  const opciones = lista.opciones.map((o) => {
    const aviso = avisoDe(o, hoy);
    return { id: o.id, nombre: o.nombre, va: aviso === null, cuantos: '', aviso };
  });
  return { lista: lista.id, pregunta: lista.nombre, opciones };
}

export function conOpcion(e: Elige, en: number, cambio: Partial<Pick<OpcionDeOferta, 'va' | 'cuantos'>>): Elige {
  return { ...e, opciones: e.opciones.map((o, i) => (i === en ? { ...o, ...cambio } : o)) };
}

/** More of one than plates she offers: said beside it, never in her way. */
export function sonMasQue(line: LineDraft, o: OpcionDeOferta): number | null {
  const platos = parseCount(line.count) ?? 0;
  return o.va && platos >= 1 && (parseCount(o.cuantos) ?? 0) > platos ? platos : null;
}

/** What a neighbour is told she will choose from one of her offers, or `null`: nothing asked, or nothing left. */
export function eligenTexto(elecciones: Elecciones | undefined, ofertaId: string, linea: number): string | null {
  const hay = elecciones?.ofertas.find((o) => o.ofertaId === ofertaId && o.linea === linea)?.opciones.filter((o) => o.quedan > 0) ?? [];
  return hay.length === 0 ? null : ES.guisados.eligen(hay.map((o) => o.nombre));
}

/** What is wrong with it, or `null`. */
export function revisarElige(line: LineDraft): string | null {
  const e = line.surprise ? null : (line.elige ?? null);
  if (e === null) return null;
  const van = e.opciones.filter((o) => o.va);
  if (van.length === 0) return ES.guisados.falta.alguno;
  const malo = van.find((o) => o.cuantos.trim() !== '' && !((parseCount(o.cuantos) ?? 0) >= 1));
  return malo === undefined ? null : ES.guisados.falta.cuantos(malo.nombre);
}

/** What is sent, from lines `revisarElige` let through. Empty: the call is today's. */
export function choicesDe(lines: readonly LineDraft[]): ChoiceBody[] {
  return lines.flatMap((line, i) => {
    const e = line.surprise ? null : (line.elige ?? null);
    if (e === null) return [];
    const options = e.opciones
      .filter((o) => o.va)
      .slice(0, TOPES.opciones)
      .map((o) => ({ name: o.nombre, quantity: o.cuantos.trim() === '' ? null : parseCount(o.cuantos), menu_option_id: o.id }));
    return options.length === 0 ? [] : [{ line_no: i + 1, asks: e.pregunta, options }];
  });
}

/**
 * *Repetir*: each dish asks what it asked, with the counts she gave. ⚠️ What has run out today, on her menu, is left
 * unticked; a list or an option she took off her menu is still offered by its name. Not offered now: nothing is asked.
 */
export function conLoRepetido(lines: readonly LineDraft[], listing: Listing, elecciones: Elecciones | undefined, menu: Platillos | undefined): LineDraft[] {
  if (elecciones === undefined || !elecciones.seOfrece || menu === undefined || !menu.seOfrecen) return [...lines];
  return lines.map((line, i) => {
    // The lines in her order are numbered from one, as they are sent.
    const antes = elecciones.ofertas.find((o) => o.ofertaId === listing.id && o.linea === i + 1);
    if (antes === undefined || line.surprise) return line;
    const lista = menu.grupos.find((g) => g.opciones.some((o) => antes.opciones.some((a) => a.opcion === o.id)));
    const suyas = antes.opciones.map((a) => {
      const enMenu = lista?.opciones.find((o) => o.id === a.opcion);
      const aviso = enMenu === undefined ? null : avisoDe(enMenu, menu.hoy);
      return { id: a.opcion, nombre: a.nombre, va: aviso !== 'noHay', cuantos: a.cuantos === null ? '' : String(a.cuantos), aviso };
    });
    const otras = (lista?.opciones ?? [])
      .filter((o) => !antes.opciones.some((a) => a.opcion === o.id || a.nombre === o.nombre))
      .map((o) => ({ id: o.id, nombre: o.nombre, va: false, cuantos: '', aviso: avisoDe(o, menu.hoy) }));
    return { ...line, elige: { lista: lista?.id ?? null, pregunta: antes.pregunta, opciones: [...suyas, ...otras] } };
  });
}
