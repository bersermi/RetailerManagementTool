import { readFileSync } from 'node:fs';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { Dish, Kitchen, Offer, Punto, Summary } from '@/api/cocinas';
import { EMPTY_PAGE } from '@/api/pagina';
import {
  conOfertas,
  HASTA_METROS,
  ORDENES,
  ORDEN_INICIAL,
  PATRON_MINIMO,
  ahorroDe,
  cercanas,
  cuandoDe,
  cuandoPublica,
  diasAtras,
  diasTexto,
  distanciasDe,
  mismasDistancias,
  patronDe,
  precioTexto,
  publicoTexto,
  quedanTexto,
  tarjetasDe,
  ventanaTexto,
} from '@/lib/lista';
import { ES } from '@/strings';

// ============================================================================
// THE LIST OF WHAT IS CLOSE TO HER. Plan task `10.5-iv-a-i`.
//
// ⚠️ THE OWNER'S WORDS ARE ASSERTED WORD FOR WORD, NOT READ BACK FROM `ES`: his
// ruling of 2026-11-01, late, wrote the quiet kitchen's line — *Suele publicar entre
// semana, hacia las 17:00*, otherwise *Publicó ayer* or *Publicó el martes* — and his of
// 2026-11-05 made it *Suele tener ofertas …* (`10.5-v-a`); a sentence compared with
// itself would pass whatever it said.
//
// ⚠️ EVERY DAY HERE IS A LOCAL DAY: the zone is pinned to Mexico City's, as Wera
// Cocina's window tests pin it, and the first case asserts the pin took; every local
// moment is made inside its `it`, after the pin. Run `TZ=UTC npx vitest run` for CI's side.
// ============================================================================

const ZONE = 'America/Mexico_City';
let before: string | undefined;
beforeAll(() => {
  before = process.env.TZ;
  process.env.TZ = ZONE;
});
afterAll(() => {
  if (before === undefined) delete process.env.TZ;
  else process.env.TZ = before;
});

/** A local moment in Mexico City — month counted from 1. */
const local = (y: number, mo: number, d: number, h = 12, mi = 0) => new Date(y, mo - 1, d, h, mi);

const AQUI: Punto = { latitude: 19.4326, longitude: -99.1332 };
/** About 1.1 km north of `AQUI`, and about 2.2 km. */
const NORTE_1: Punto = { latitude: 19.4426, longitude: -99.1332 };
const NORTE_2: Punto = { latitude: 19.4526, longitude: -99.1332 };

function plato(lineNo: number, over: Partial<Dish> = {}): Dish {
  return {
    lineNo,
    name: `Plato ${lineNo}`,
    description: null,
    tags: [],
    priceCentavos: 6000,
    count: 2,
    surprise: false,
    usualCentavos: null,
    photo: null,
    llevar: true,
    aqui: false,
    ...over,
  };
}

function oferta(id: string, start: Date, end: Date, dishes: Dish[]): Offer {
  return { id, start, end, dishes, desechableCentavos: null, promocion: null };
}

const SIN_RESUMEN: Summary = { weekdays: [0, 0, 0, 0, 0, 0, 0], usualHour: null, lastDay: null, repeats: [] };

function cocina(id: string, name: string, point: Punto | null, offers: Offer[], summary: Summary = SIN_RESUMEN): Kitchen {
  return {
    id,
    name,
    giro: 'giro-fonda',
    address: { street: 'Sabino', number: '12', colonia: 'Santa María la Ribera', city: 'Cuauhtémoc', postalCode: '06400' },
    directions: null,
    point: point === null ? null : { ...point, source: 'pin' },
    page: EMPTY_PAGE,
    offers,
    summary,
    pagos: ['efectivo'],
    comeres: ['llevar'],
    minScore: null,
    estrellas: null,
    servicios: [],
    tarjeta: null,
    promociones: [],
  };
}

describe('the zone is pinned', () => {
  it('to Mexico City’s, six hours behind UTC in November', () => {
    expect(local(2026, 11, 5, 17).getTimezoneOffset()).toBe(360);
  });
});

describe('the cards — one per dish on offer, one per quiet kitchen', () => {
  it('a kitchen on offer is a card per dish, in her order; a quiet one is one card', () => {
    const ahora = local(2026, 11, 5, 16);
    const fonda = cocina('k-1', 'Fonda Doña Mari', NORTE_1, [
      oferta('o-1', local(2026, 11, 5, 17, 30), local(2026, 11, 5, 18, 15), [plato(1), plato(2, { surprise: true })]),
    ]);
    const quieta = cocina('k-2', 'Cocina Lupita', NORTE_2, []);
    const cards = tarjetasDe([quieta, fonda], AQUI, new Map(), ahora);
    expect(cards.map((c) => [c.kind, c.key])).toEqual([
      ['platillo', 'platillo:o-1:1'],
      ['platillo', 'platillo:o-1:2'],
      ['cocina', 'cocina:k-2'],
    ]);
  });

  it('a window that ended while she looked turns its kitchen quiet, without asking the door', () => {
    const fonda = cocina('k-1', 'Fonda Doña Mari', NORTE_1, [
      oferta('o-1', local(2026, 11, 5, 17, 30), local(2026, 11, 5, 18, 15), [plato(1)]),
    ]);
    expect(tarjetasDe([fonda], AQUI, new Map(), local(2026, 11, 5, 18, 14))[0].kind).toBe('platillo');
    expect(tarjetasDe([fonda], AQUI, new Map(), local(2026, 11, 5, 18, 15))[0].kind).toBe('cocina');
  });
});

describe('Más cerca — nearest first, every kitchen the door sends (the list’s order until `10.5-iv-a-iv`)', () => {
  it('by the distance from her, the door’s point else what her phone found', () => {
    const ahora = local(2026, 11, 5, 12);
    const lejos = cocina('k-lejos', 'A Lejos', NORTE_2, []);
    const cerca = cocina('k-cerca', 'Z Cerca', NORTE_1, []);
    const buscada = cocina('k-buscada', 'M Buscada', null, []);
    const cards = tarjetasDe([lejos, buscada, cerca], AQUI, new Map([['k-buscada', AQUI]]), ahora, 'cerca');
    expect(cards.map((c) => c.cocina.id)).toEqual(['k-buscada', 'k-cerca', 'k-lejos']);
    expect(cards[0].metros).toBe(0);
    expect(cards[1].metros).toBeGreaterThan(1050);
    expect(cards[1].metros).toBeLessThan(1150);
  });

  it('a kitchen whose place is not known yet goes last — never left out', () => {
    const ahora = local(2026, 11, 5, 12);
    const cards = tarjetasDe(
      [cocina('k-sin', 'A Sin punto', null, []), cocina('k-con', 'Z Con punto', NORTE_2, [])],
      AQUI,
      new Map(),
      ahora,
      'cerca',
    );
    expect(cards.map((c) => [c.cocina.id, c.metros === null])).toEqual([
      ['k-con', false],
      ['k-sin', true],
    ]);
  });

  it('kitchens at one distance by name, accents and case aside; a kitchen’s own cards in her order', () => {
    const ahora = local(2026, 11, 5, 12);
    const tarde = oferta('o-tarde', local(2026, 11, 5, 18), local(2026, 11, 5, 19), [plato(1)]);
    const temprano = oferta('o-temprano', local(2026, 11, 5, 13), local(2026, 11, 5, 14), [plato(1), plato(2)]);
    const cards = tarjetasDe(
      [cocina('k-b', 'Bárbara', NORTE_1, [tarde, temprano]), cocina('k-a', 'alma', NORTE_1, [])],
      AQUI,
      new Map(),
      ahora,
      'cerca',
    );
    expect(cards.map((c) => c.key)).toEqual(['cocina:k-a', 'platillo:o-temprano:1', 'platillo:o-temprano:2', 'platillo:o-tarde:1']);
  });
});

// ⚠️ `10.5-iv-b-iii` — HIS RULING D7 OF 2026-11-19, EVENING: *"let's proceed with the 3km"*
// (not 1.5 km with *Ver más lejos*), from wherever the list measures: her location, her
// postal code, or the map's centre after *Buscar en esta zona*. Google's reply of 2026-11-12
// names it allowed on her phone: *"a radial distance filter (such as showing locations
// within 1.5 km or 3 km)"*.
const A_2_9_KM: Punto = { latitude: 19.4586, longitude: -99.1332 };
const A_3_1_KM: Punto = { latitude: 19.4606, longitude: -99.1332 };

describe('⚠️ the list stops at 3 km — his ruling D7 of 2026-11-19 (`10.5-iv-b-iii`)', () => {
  it('the kitchens within 3 km of where it measures; a distance not known is not within it — every card still made', () => {
    const ahora = local(2026, 11, 5, 12);
    const cards = tarjetasDe(
      [cocina('k-31', 'A Lejos', A_3_1_KM, []), cocina('k-sin', 'B Sin punto', null, []), cocina('k-29', 'C Cerca', A_2_9_KM, [])],
      AQUI,
      new Map(),
      ahora,
      'cerca',
    );
    expect(cards.map((c) => c.cocina.id)).toEqual(['k-29', 'k-31', 'k-sin']);
    expect(cards[0].metros).toBeGreaterThan(2_850);
    expect(cards[0].metros).toBeLessThan(HASTA_METROS);
    expect(cards[1].metros).toBeGreaterThan(HASTA_METROS);
    expect(cards[1].metros).toBeLessThan(3_150);
    expect(cercanas(cards).map((c) => c.cocina.id)).toEqual(['k-29']);
    expect(HASTA_METROS).toBe(3_000);
  });

  it('3 km itself is within; a dish is cut as its kitchen is, in the order she picked', () => {
    const ahora = local(2026, 11, 5, 12);
    const fonda = cocina('k-29', 'Fonda', A_2_9_KM, [oferta('o-1', local(2026, 11, 5, 11), local(2026, 11, 5, 15), [plato(1), plato(2)])]);
    const lejos = cocina('k-31', 'Lejos', A_3_1_KM, [oferta('o-2', local(2026, 11, 5, 11), local(2026, 11, 5, 15), [plato(1)])]);
    const cards = tarjetasDe([lejos, fonda], AQUI, new Map(), ahora);
    expect(cercanas(cards).map((c) => c.key)).toEqual(['platillo:o-1:1', 'platillo:o-1:2']);
    const justo = { ...cards[0], metros: HASTA_METROS };
    expect(cercanas([justo])).toEqual([justo]);
    expect(cercanas([{ ...justo, metros: HASTA_METROS + 1 }])).toEqual([]);
  });

  it('measured from wherever the list measures — from the map’s centre, the far kitchen is the near one', () => {
    const ahora = local(2026, 11, 5, 12);
    const cocinas = [cocina('k-aqui', 'Aquí', AQUI, []), cocina('k-31', 'Lejos', A_3_1_KM, [])];
    expect(cercanas(tarjetasDe(cocinas, AQUI, new Map(), ahora)).map((c) => c.cocina.id)).toEqual(['k-aqui']);
    expect(cercanas(tarjetasDe(cocinas, A_3_1_KM, new Map(), ahora)).map((c) => c.cocina.id)).toEqual(['k-31']);
  });

  it('nothing within 3 km says so, in his words, naming the 3 km — and the door sending none keeps its own sentence', () => {
    expect(ES.mapa.nadaAqui).toBe('Todavía no hay cocinas a menos de 3 km de aquí. Mueve el mapa para buscar en otra zona.');
    expect(ES.mapa.nadaAqui).toContain(` ${HASTA_METROS / 1_000} km `);
    expect(ES.cerca.vacio).toBe('Todavía ninguna cocina tiene algo publicado. Vuelve más tarde.');
    const lista = readFileSync(new URL('../src/app/(vecino)/(tabs)/index.tsx', import.meta.url), 'utf8');
    expect(lista).toMatch(/<Aviso texto=\{tarjetas\.length === 0 \? ES\.cerca\.vacio : soloOfertas && cercanas\(tarjetas\)\.length !== 0 \? ES\.cerca\.soloOfertas\.vacio : ES\.mapa\.nadaAqui\} dibujo=\"mapa\" \/>/);
    // The list draws `partir`'s cards — those within 3 km, and the ones she tapped on the map.
    expect(lista).toMatch(/const \{ enElMapa, resto \} = useMemo\(\(\) => partir\(aLaVista, elegidas\), \[aLaVista, elegidas\]\);/);
    expect(lista).toMatch(/data=\{resto\}/);
  });
});

// ----------------------------------------------------------------------------
// ⚠️ THE OWNER'S ANSWERS OF 2026-11-05 (`10.5-iv-a-iv`, asked on `10.5-iv-a-iii`'s
// page): the list opens on *Ahora*; *Ordenar* offers it, *Más cerca* and *Más
// barato*, and nothing else. The 13:30 case is the page's first moment, its
// kitchens at the page's distances.
// ----------------------------------------------------------------------------

/** A point `metros` north of `AQUI` — a degree of latitude is about 111,195 m. */
const alNorte = (metros: number): Punto => ({ latitude: AQUI.latitude + metros / 111_195, longitude: AQUI.longitude });

/** The page's Thursday at 13:30: two faded kitchens nearest, Lupita's lunch open now, two dishes for later. */
function lasTrece() {
  const dia = (h: number, mi = 0) => local(2026, 11, 5, h, mi);
  return [
    cocina('k-mari', 'Fonda Doña Mari', alNorte(300), []),
    cocina('k-espiga', 'Panadería La Espiga', alNorte(400), []),
    cocina('k-guero', 'Taquería El Güero', alNorte(650), [oferta('o-guero', dia(16), dia(18, 30), [plato(1, { priceCentavos: 4000 })])]),
    cocina('k-lupita', 'Fonda Lupita', alNorte(900), [
      oferta('o-lupita', dia(13), dia(15), [plato(1, { priceCentavos: 5500 }), plato(2, { priceCentavos: 4500 })]),
    ]),
    cocina('k-chela', 'Cocina Chela', alNorte(2400), [oferta('o-chela', dia(18), dia(19, 30), [plato(1, { priceCentavos: 7000, surprise: true })])]),
  ];
}

describe('the orders she can pick — his answers 1 to 3 of 2026-11-05', () => {
  it('Ahora, Más cerca and Más barato, in that order; the list opens on Ahora', () => {
    expect([...ORDENES]).toEqual(['ahora', 'cerca', 'barato']);
    expect(ORDEN_INICIAL).toBe('ahora');
  });

  it('their words, word for word', () => {
    expect(ES.cerca.ordenar).toBe('Ordenar');
    expect(ES.cerca.orden).toEqual({ ahora: 'Ahora', cerca: 'Más cerca', barato: 'Más barato' });
    expect(ES.cerca.ordenarPor(ES.cerca.orden.barato)).toBe('Ordenar: Más barato');
  });
});

describe('Ahora — what she can pick up now, then later today, then another day, then the quiet kitchens', () => {
  it('at 13:30, Lupita’s lunch first and the faded kitchens last, where nearest first had them on top', () => {
    const ahora = local(2026, 11, 5, 13, 30);
    const ids = (orden?: 'ahora' | 'cerca') => tarjetasDe(lasTrece(), AQUI, new Map(), ahora, orden).map((c) => c.key);
    expect(ids()).toEqual([
      'platillo:o-lupita:1',
      'platillo:o-lupita:2',
      'platillo:o-guero:1',
      'platillo:o-chela:1',
      'cocina:k-mari',
      'cocina:k-espiga',
    ]);
    expect(ids('cerca')).toEqual([
      'cocina:k-mari',
      'cocina:k-espiga',
      'platillo:o-guero:1',
      'platillo:o-lupita:1',
      'platillo:o-lupita:2',
      'platillo:o-chela:1',
    ]);
  });

  it('a card says when it can be picked up: now, later today, another day, or nothing on offer', () => {
    const ahora = local(2026, 11, 5, 22);
    const manana = oferta('o-manana', local(2026, 11, 6, 11), local(2026, 11, 6, 12, 30), [plato(1)]);
    const cards = tarjetasDe(
      [cocina('k-quieta', 'Cocina cerca', alNorte(500), []), cocina('k-guera', 'Mariscos La Güera', alNorte(1100), [manana])],
      AQUI,
      new Map(),
      ahora,
    );
    expect(cards.map((c) => [c.key, cuandoDe(c, ahora)])).toEqual([
      ['platillo:o-manana:1', 2],
      ['cocina:k-quieta', 3],
    ]);
    const lasTres = local(2026, 11, 5, 13, 30);
    expect(tarjetasDe(lasTrece(), AQUI, new Map(), lasTres).map((c) => cuandoDe(c, lasTres))).toEqual([0, 0, 1, 1, 3, 3]);
  });

  it('a window that opens while she looks moves its card up, without asking the door', () => {
    const lejos = cocina('k-lejos', 'Cocina lejos', alNorte(2000), [
      oferta('o-lejos', local(2026, 11, 5, 17), local(2026, 11, 5, 19), [plato(1)]),
    ]);
    const mari = cocina('k-mari', 'Fonda Doña Mari', alNorte(300), [
      oferta('o-mari', local(2026, 11, 5, 17, 30), local(2026, 11, 5, 18, 15), [plato(1)]),
    ]);
    const a = (h: number, mi: number) => tarjetasDe([mari, lejos], AQUI, new Map(), local(2026, 11, 5, h, mi)).map((c) => c.key);
    expect(a(17, 29)).toEqual(['platillo:o-lejos:1', 'platillo:o-mari:1']);
    expect(a(17, 30)).toEqual(['platillo:o-mari:1', 'platillo:o-lejos:1']);
  });
});

describe('Más barato — the cheapest dish first, near or far; the quiet kitchens after', () => {
  it('by price, nearest first between equal prices, and the faded kitchens last, nearest first', () => {
    const ahora = local(2026, 11, 5, 13, 30);
    const cocinas = [
      ...lasTrece(),
      cocina('k-igual', 'Cocina igual', alNorte(1500), [
        oferta('o-igual', local(2026, 11, 5, 14), local(2026, 11, 5, 15), [plato(1, { priceCentavos: 4500 })]),
      ]),
    ];
    expect(tarjetasDe(cocinas, AQUI, new Map(), ahora, 'barato').map((c) => c.key)).toEqual([
      'platillo:o-guero:1',
      'platillo:o-lupita:2',
      'platillo:o-igual:1',
      'platillo:o-lupita:1',
      'platillo:o-chela:1',
      'cocina:k-mari',
      'cocina:k-espiga',
    ]);
  });
});

describe('Solo cocinas con ofertas (card wera-mx/pendientes#87)', () => {
  // Made inside each `it`, after the zone's pin (the head of this file).
  const todas = () => {
    const desde = local(2026, 11, 5, 13);
    const hasta = local(2026, 11, 5, 16);
    const con = cocina('con', 'Con', NORTE_2, [oferta('o1', desde, hasta, [plato(1)])]);
    const luego = cocina('luego', 'Luego', NORTE_2, [oferta('o2', local(2026, 11, 5, 18), local(2026, 11, 5, 19), [plato(1, { count: 1 })])]);
    const quieta = cocina('quieta', 'Quieta', NORTE_2, []);
    const sinPlatillos = cocina('sin', 'Sin', NORTE_2, [oferta('o3', desde, hasta, [])]);
    const agotada = cocina('agotada', 'Agotada', NORTE_2, [oferta('o4', desde, hasta, [plato(1, { count: 0 })])]);
    return [con, luego, quieta, sinPlatillos, agotada];
  };

  it('keeps the kitchens with a dish to reserve, now or later', () => {
    expect(conOfertas(todas(), local(2026, 11, 5, 14)).map((k) => k.id)).toEqual(['con', 'luego']);
  });

  it('lets one go when its window ends', () => {
    expect(conOfertas(todas(), local(2026, 11, 5, 17)).map((k) => k.id)).toEqual(['luego']);
    expect(conOfertas(todas(), local(2026, 11, 5, 20))).toEqual([]);
  });

  it('is off when the list opens, and hides on the map and in the list alike', () => {
    const pantalla = readFileSync(new URL('../src/app/(vecino)/(tabs)/index.tsx', import.meta.url), 'utf8');
    expect(pantalla).toContain('const [soloOfertas, setSoloOfertas] = useState(false);');
    expect(pantalla).toContain('pinesDe(mostradas, buscados, ahora)');
    expect(pantalla).toContain('return tarjetas.filter((tarjeta) => ids.has(tarjeta.cocina.id));');
    expect(pantalla).toContain('partir(aLaVista, elegidas)');
    // Her pages keep every kitchen's distance, hidden or not.
    expect(pantalla).toContain('distanciasDe(tarjetas)');
  });

  it('says why the list is empty, and how to see them all', () => {
    expect(ES.cerca.soloOfertas.vacio).toContain(`«${ES.cerca.soloOfertas.boton}»`);
    expect(ES.cerca.soloOfertas.vacio).toContain(` ${HASTA_METROS / 1_000} km `);
  });
});

describe('the list screen orders by her pick', () => {
  const pantalla = readFileSync(new URL('../src/app/(vecino)/(tabs)/index.tsx', import.meta.url), 'utf8');
  it('opens on the initial order, hands her pick to the cards, and draws Ordenar', () => {
    expect(pantalla).toContain('useState<Orden>(ORDEN_INICIAL)');
    // ⚠️ `10.5-iv-b-iii`: measured from `mide` — a zone of the map she searched, else her pick.
    expect(pantalla).toMatch(/tarjetasDe\(cocinas\.data, mide, buscados, ahora, orden\)/);
    expect(pantalla).toContain('<Ordenar orden={orden} onOrden={setOrden} ');
    // ⚠️ `10.5-v-b`: a button at the head of the list, its orders in a sheet (`test/pestanas.test.ts`).
  });
});

describe('what a dish’s card says', () => {
  it('the price, the vale struck through and the saving — the drawing’s $60, $120, −50%', () => {
    expect(precioTexto(plato(1, { priceCentavos: 6000, usualCentavos: 12000 }))).toEqual({ precio: '$60', vale: '$120', ahorro: '−50%' });
    expect(precioTexto(plato(1, { priceCentavos: 6550, usualCentavos: null }))).toEqual({ precio: '$65.50', vale: null, ahorro: null });
  });

  it('a saving as a whole percent of the vale; none under one percent, none without a vale above the price', () => {
    expect(ahorroDe(4500, 9000)).toBe(50);
    expect(ahorroDe(5900, 6000)).toBe(2);
    expect(ahorroDe(9996, 10000)).toBeNull();
    expect(ahorroDe(6000, 6000)).toBeNull();
    expect(ahorroDe(6000, null)).toBeNull();
  });

  it('Quedan 2, Último — and nothing for a fraction', () => {
    expect(quedanTexto(plato(1, { count: 2 }))).toBe('Quedan 2');
    expect(quedanTexto(plato(1, { count: 1 }))).toBe('Último');
    expect(quedanTexto(plato(1, { count: null }))).toBeNull();
  });

  it('the window in Wera Cocina’s words', () => {
    const ahora = local(2026, 11, 5, 16);
    expect(ventanaTexto(oferta('o', local(2026, 11, 5, 17, 30), local(2026, 11, 5, 18, 15), []), ahora)).toBe('Hoy · 17:30 a 18:15');
    expect(ventanaTexto(oferta('o', local(2026, 11, 6, 13), local(2026, 11, 6, 14), []), ahora)).toBe('Mañana · 13:00 a 14:00');
  });
});

describe('what a quiet kitchen’s card says — his words of 2026-11-01, late', () => {
  const resumen = (weekdays: number[], usualHour: number | null, lastDay: string | null): Summary => ({
    weekdays,
    usualHour,
    lastDay,
    repeats: [],
  });

  it('three publications in four weeks make a pattern', () => {
    expect(PATRON_MINIMO).toBe(3);
    const ahora = local(2026, 11, 5, 12);
    expect(cuandoPublica(resumen([1, 1, 1, 1, 1, 0, 0], 17, '2026-11-04'), ahora)).toBe('Suele tener ofertas entre semana, hacia las 17:00');
    expect(cuandoPublica(resumen([0, 1, 0, 1, 0, 0, 0], 17, '2026-11-03'), ahora)).toBe('Publicó el martes');
  });

  it('otherwise, when she last published: Publicó hoy, ayer, el martes, el 26 de octubre', () => {
    const jueves = local(2026, 11, 5, 9);
    expect(publicoTexto('2026-11-05', jueves)).toBe('Publicó hoy');
    expect(publicoTexto('2026-11-04', jueves)).toBe('Publicó ayer');
    expect(publicoTexto('2026-11-03', jueves)).toBe('Publicó el martes');
    expect(publicoTexto('2026-10-30', jueves)).toBe('Publicó el viernes');
    expect(publicoTexto('2026-10-29', jueves)).toBe('Publicó el 29 de octubre');
    expect(publicoTexto('2026-10-26', jueves)).toBe('Publicó el 26 de octubre');
  });

  it('a day after today — a withdrawn publication for tomorrow — is today’s; a day it cannot read, nothing', () => {
    expect(publicoTexto('2026-11-06', local(2026, 11, 5))).toBe('Publicó hoy');
    expect(publicoTexto('ayer', local(2026, 11, 5))).toBeNull();
  });

  it('her days in words', () => {
    expect(diasTexto([1, 1, 1, 1, 1, 1, 1])).toBe('todos los días');
    expect(diasTexto([1, 1, 1, 1, 1, 1, 0])).toBe('todos los días');
    expect(diasTexto([1, 1, 1, 1, 1, 0, 0])).toBe('entre semana');
    expect(diasTexto([1, 1, 1, 1, 0, 0, 0])).toBe('entre semana');
    expect(diasTexto([0, 0, 0, 0, 0, 2, 1])).toBe('los fines de semana');
    expect(diasTexto([0, 0, 0, 0, 0, 3, 0])).toBe('los sábados');
    expect(diasTexto([3, 0, 0, 0, 0, 0, 0])).toBe('los lunes');
    expect(diasTexto([1, 0, 0, 2, 0, 0, 0])).toBe('los lunes y jueves');
    expect(diasTexto([1, 0, 1, 0, 1, 0, 0])).toBe('los lunes, miércoles y viernes');
    expect(diasTexto([1, 1, 1, 0, 0, 1, 0])).toBe('los lunes, martes, miércoles y sábados');
    expect(diasTexto([1, 1, 1, 1, 0, 1, 0])).toBe('casi todos los días');
    expect(diasTexto([0, 0, 0, 0, 0, 0, 0])).toBeNull();
  });

  it('the hour as she says it — la 1:00, las 17:00', () => {
    expect(ES.cerca.hacia(1)).toBe('hacia la 1:00');
    expect(ES.cerca.hacia(13)).toBe('hacia las 13:00');
    expect(cuandoPublica(resumen([0, 0, 0, 0, 0, 2, 1], 13, '2026-11-01'), local(2026, 11, 5))).toBe(
      'Suele tener ofertas los fines de semana, hacia las 13:00',
    );
  });

  it('nothing at all only when the door sent nothing to say', () => {
    expect(cuandoPublica(resumen([0, 0, 0, 0, 0, 0, 0], null, null), local(2026, 11, 5))).toBeNull();
  });

  // `10.5-iv-a-ii`: her page says the pattern alone, and counts the days itself.
  it('the pattern on its own — the card’s first choice, and her page’s line', () => {
    expect(patronDe(resumen([1, 1, 1, 1, 1, 0, 0], 17, '2026-11-04'))).toBe('Suele tener ofertas entre semana, hacia las 17:00');
    expect(patronDe(resumen([0, 1, 0, 1, 0, 0, 0], 17, '2026-11-03'))).toBeNull();
    expect(patronDe(resumen([1, 1, 1, 0, 0, 0, 0], null, '2026-11-03'))).toBeNull();
  });

  it('days back from her last day: 0 today, 1 yesterday, −1 a day still to come, nothing unreadable', () => {
    const jueves = local(2026, 11, 5, 23, 30);
    expect(diasAtras('2026-11-05', jueves)).toBe(0);
    expect(diasAtras('2026-11-04', jueves)).toBe(1);
    expect(diasAtras('2026-11-06', jueves)).toBe(-1);
    expect(diasAtras('2026-10-29', jueves)).toBe(7);
    expect(diasAtras('5 de noviembre', jueves)).toBeNull();
  });
});

describe('what the list hands her two pages — each kitchen’s distance (`10.5-iv-a-ii`)', () => {
  it('one number per kitchen, as its cards were measured; none for a kitchen whose place is not known', () => {
    const ahora = local(2026, 11, 5, 16);
    const fonda = cocina('k-1', 'Fonda Doña Mari', NORTE_1, [
      oferta('o-1', local(2026, 11, 5, 17, 30), local(2026, 11, 5, 18, 15), [plato(1), plato(2)]),
    ]);
    const quieta = cocina('k-2', 'Cocina Lupita', NORTE_2, []);
    const sinPunto = cocina('k-3', 'Taquería', null, []);
    const cards = tarjetasDe([fonda, quieta, sinPunto], AQUI, new Map(), ahora);
    const distancias = distanciasDe(cards);
    expect([...distancias.keys()].sort()).toEqual(['k-1', 'k-2']);
    expect(distancias.get('k-1')).toBe(cards.find((c) => c.cocina.id === 'k-1')?.metros);
    expect(distancias.get('k-2')).toBe(cards.find((c) => c.cocina.id === 'k-2')?.metros);
    expect(distanciasDe([]).size).toBe(0);
  });

  it('the same distances are the same answer — so a page is not drawn again for nothing', () => {
    expect(mismasDistancias(new Map([['k-1', 350]]), new Map([['k-1', 350]]))).toBe(true);
    expect(mismasDistancias(new Map([['k-1', 350]]), new Map([['k-1', 351]]))).toBe(false);
    expect(mismasDistancias(new Map([['k-1', 350]]), new Map([['k-2', 350]]))).toBe(false);
    expect(mismasDistancias(new Map([['k-1', 350]]), new Map([['k-1', 350], ['k-2', 1]]))).toBe(false);
    expect(mismasDistancias(new Map(), new Map())).toBe(true);
  });
});
