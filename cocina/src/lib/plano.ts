// ============================================================================
// DRAWING HER TABLES: the plan as she changes it, before it is saved. Card 196 of the board. Pure:
// `test/plano.test.ts` reads it, and `@/ui/EditorDelPlano` draws it.
//
// ⚠️ A PLAN IS SQUARES, FIVE ACROSS, THE SAME ON EVERY SCREEN: a table drawn on a computer is where she
// left it on the phone. It is where things are, never a drawing to scale.
// ⚠️ SHE SAYS HOW MANY SHE HAS AND THEY ARE THERE, numbered: eight tables are a few taps. Everything
// else (a name, how many sit, where it stands) is there for whoever wants it.
// ============================================================================

import { ES } from '@/strings';

export interface Mesa {
  readonly id: string;
  readonly nombre: string;
  /** How many sit at it, or not said. */
  readonly lugares: number | null;
  readonly x: number | null;
  readonly y: number | null;
}

export interface Zona {
  readonly id: string;
  readonly nombre: string;
  readonly mesas: readonly Mesa[];
}

export interface Plano {
  readonly lugarId: string;
  /** The one she had before her when she began to change it. */
  readonly version: string | null;
  readonly zonas: readonly Zona[];
}

export const COLUMNAS = 5;
export const LUGARES_DE_ENTRADA = 4;
export const LUGARES_HASTA = 40;
/** At once: more are added by tapping a square. */
export const MESAS_DE_UNA_VEZ = 40;
/** `0133`'s limits. */
export const ZONAS_HASTA = 20;
export const MESAS_HASTA = 200;
export const NOMBRE_DE_MESA_HASTA = 20;
export const NOMBRE_DE_ZONA_HASTA = 30;
const CUADRO_HASTA = 99;

export const cuadroDe = (m: Mesa) => `${m.x},${m.y}`;

/** How many squares across: five, or as many as a plan drawn elsewhere needs. */
export function columnasDelPlano(zona: Zona): number {
  return Math.max(COLUMNAS, ...zona.mesas.map((m) => (m.x ?? 0) + 1));
}

export function filasDelPlano(zona: Zona): number {
  return Math.max(0, ...zona.mesas.map((m) => (m.y ?? 0) + 1));
}

function primerCuadro(ocupados: ReadonlySet<string>): { x: number; y: number } {
  for (let y = 0; y <= CUADRO_HASTA; y += 1) for (let x = 0; x < COLUMNAS; x += 1) if (!ocupados.has(`${x},${y}`)) return { x, y };
  return { x: 0, y: CUADRO_HASTA };
}

/** Each one on a square of its own: one with none, or over another, takes the first free. */
export function acomodar(mesas: readonly Mesa[]): Mesa[] {
  const ocupados = new Set<string>();
  const enSuLugar = mesas.map((m) => {
    if (m.x === null || m.y === null || ocupados.has(cuadroDe(m))) return null;
    ocupados.add(cuadroDe(m));
    return m;
  });
  return mesas.map((m, i) => {
    const suya = enSuLugar[i];
    if (suya !== null) return suya;
    const puesta = { ...m, ...primerCuadro(ocupados) };
    ocupados.add(cuadroDe(puesta));
    return puesta;
  });
}

export const cuantasMesas = (plano: Plano) => plano.zonas.reduce((n, z) => n + z.mesas.length, 0);

/** *Mesa 4*; a name of her own is said as she wrote it. */
export function mesaDicha(nombre: string): string {
  return /^\d+$/.test(nombre.trim()) ? ES.plano.mesa(nombre.trim()) : nombre.trim();
}

/** The next number: ⚠️ counted over every area, so *la 4* is one table in the whole place. */
function siguiente(plano: Plano): number {
  return Math.max(0, ...plano.zonas.flatMap((z) => z.mesas).map((m) => (/^\d{1,4}$/.test(m.nombre.trim()) ? Number(m.nombre) : 0))) + 1;
}

const conZona = (plano: Plano, id: string, hacer: (z: Zona) => Zona): Plano => ({ ...plano, zonas: plano.zonas.map((z) => (z.id === id ? hacer(z) : z)) });

/** As many as she says, numbered from the next one. */
export function ponerMesas(plano: Plano, zonaId: string, cuantas: number, newId: () => string): Plano {
  const desde = siguiente(plano);
  const caben = Math.max(0, Math.min(cuantas, MESAS_HASTA - cuantasMesas(plano)));
  const nuevas = Array.from({ length: caben }, (_, i): Mesa => ({ id: newId(), nombre: String(desde + i), lugares: LUGARES_DE_ENTRADA, x: null, y: null }));
  return conZona(plano, zonaId, (z) => ({ ...z, mesas: acomodar([...z.mesas, ...nuevas]) }));
}

/** One, on the square she tapped. */
export function ponerMesaEn(plano: Plano, zonaId: string, x: number, y: number, id: string): Plano {
  if (MESAS_HASTA <= cuantasMesas(plano)) return plano;
  return conZona(plano, zonaId, (z) => ({ ...z, mesas: [...z.mesas, { id, nombre: String(siguiente(plano)), lugares: LUGARES_DE_ENTRADA, x, y }] }));
}

/** To another square, of her area or of another; the one standing there takes hers, or the first free. */
export function moverMesa(plano: Plano, mesaId: string, zonaId: string, x: number, y: number): Plano {
  const mia = plano.zonas.flatMap((z) => z.mesas).find((m) => m.id === mesaId);
  if (mia === undefined) return plano;
  return {
    ...plano,
    zonas: plano.zonas.map((z) => {
      if (z.id !== zonaId) return z.mesas.includes(mia) ? { ...z, mesas: z.mesas.filter((m) => m !== mia) } : z;
      const deAqui = z.mesas.includes(mia);
      const otras = z.mesas.map((m) => (m.x === x && m.y === y ? { ...m, x: deAqui ? mia.x : null, y: deAqui ? mia.y : null } : m));
      const puesta = { ...mia, x, y };
      return { ...z, mesas: acomodar(deAqui ? otras.map((m) => (m.id === mesaId ? puesta : m)) : [...otras, puesta]) };
    }),
  };
}

export function cambiarMesa(plano: Plano, mesaId: string, parte: Partial<Pick<Mesa, 'nombre' | 'lugares'>>): Plano {
  return { ...plano, zonas: plano.zonas.map((z) => ({ ...z, mesas: z.mesas.map((m) => (m.id === mesaId ? { ...m, ...parte } : m)) })) };
}

export function quitarMesa(plano: Plano, mesaId: string): Plano {
  return { ...plano, zonas: plano.zonas.map((z) => ({ ...z, mesas: z.mesas.filter((m) => m.id !== mesaId) })) };
}

const mismo = (nombre: string) => nombre.trim().replace(/\s+/g, ' ').toLocaleLowerCase('es');

/** The first of the usual names she has not used. */
export function agregarZona(plano: Plano, id: string): Plano {
  const usados = plano.zonas.map((z) => mismo(z.nombre));
  const nombre = ES.plano.zonas.find((z) => !usados.includes(mismo(z))) ?? ES.plano.zonaN(plano.zonas.length + 1);
  return { ...plano, zonas: [...plano.zonas, { id, nombre, mesas: [] }] };
}

export function cambiarZona(plano: Plano, id: string, nombre: string): Plano {
  return conZona(plano, id, (z) => ({ ...z, nombre }));
}

export function quitarZona(plano: Plano, id: string): Plano {
  return { ...plano, zonas: plano.zonas.filter((z) => z.id !== id) };
}

/** An area to begin with, so nobody is asked about areas before her first table. */
export function conUnaZona(plano: Plano, id: string): Plano {
  return plano.zonas.length === 0 ? agregarZona(plano, id) : plano;
}

/** Whether leaving now would lose something: an area with nothing in it is not something. */
export function cambioPlano(antes: Plano, ahora: Plano): boolean {
  const dicho = (p: Plano) => JSON.stringify(p.zonas.filter((z) => antes.zonas.some((a) => a.id === z.id) || 0 < z.mesas.length));
  return dicho(antes) !== dicho(ahora);
}

/** What would be refused, said before it is sent; `null` when nothing would. */
export function revisarPlano(plano: Plano): string | null {
  const t = ES.plano;
  const zonas = plano.zonas.map((z) => mismo(z.nombre));
  if (zonas.includes('')) return t.faltaZona;
  const otra = plano.zonas.find((z, i) => zonas.indexOf(mismo(z.nombre)) !== i);
  if (otra !== undefined) return t.zonaRepetida(otra.nombre.trim());
  for (const z of plano.zonas) {
    const nombres = z.mesas.map((m) => mismo(m.nombre));
    if (nombres.includes('')) return t.faltaNombre;
    const repetida = z.mesas.find((m, i) => nombres.indexOf(mismo(m.nombre)) !== i);
    if (repetida !== undefined) return t.repetida(mesaDicha(repetida.nombre));
  }
  return null;
}
