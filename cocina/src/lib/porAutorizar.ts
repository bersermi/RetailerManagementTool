import { permisoDe, temaDe, type Envio } from '@/api/cola';
import type { Permiso } from '@/api/poderes';
import { formatMXN } from '@/format/mxn';
import { ES } from '@/strings';

// ============================================================================
// WHAT WAITS FOR THE PIN OF WHOEVER RUNS THE KITCHEN, PURE. Card 153 of the board, on `0121`; the queue keeps it
// (`@/api/cola`) and `@/ui/PorAutorizar` asks. `test/porAutorizar.test.ts` pins it.
//
// ⚠️ ONE PIN FOR WHAT GOES TOGETHER: an order cancelled and its money given back, or a refund of two payments, are asked at
// once, with every id and the whole amount. Never what is of two orders, nor of two kinds. ⚠️ The database refuses them one by
// one: with the first, those still on their way are asked for too, or she would put her PIN for half and be asked again.
// ============================================================================

/** Up to this long after her tap, the PIN is asked for on its own: whoever is to put it is there. Later, she asks for it. */
export const PIDE_SOLO_MS = 60_000;

export interface PorPedir {
  readonly clave: string;
  /** The order or the till it is about. */
  readonly de: string;
  readonly envios: readonly Envio[];
  readonly permiso: Permiso;
  /** When she last tapped. */
  readonly en: Date;
}

export function porPedir(envios: readonly Envio[]): readonly PorPedir[] {
  const juntos = new Map<string, PorPedir>();
  for (const e of envios) {
    const permiso = permisoDe(e);
    if (permiso === null) continue;
    const de = temaDe(e);
    const cual = `${de}:${permiso.que}`;
    const antes = juntos.get(cual);
    const monto = (antes?.permiso.monto ?? 0) + (permiso.monto ?? 0);
    juntos.set(cual, {
      clave: `${antes?.clave ?? ''}/${e.tipo}:${e.reserva}:${e.version}`,
      de,
      envios: [...(antes?.envios ?? []), e],
      permiso: { que: permiso.que, de: [...(antes?.permiso.de ?? []), ...permiso.de], ...(monto === 0 ? null : { monto }) },
      en: new Date(e.en),
    });
  }
  return [...juntos.values()].filter((p) => p.envios.some((e) => e.pidePin === true));
}

/** The one sheet of the whole app: whether it is open, and what has been asked for since the app opened. */
export interface HojaDePin {
  readonly abierta: boolean;
  readonly pedidas: ReadonlySet<string>;
}

/**
 * What the sheet opens for on its own. ⚠️ ONE AT A TIME IN THE WHOLE APP: a phone keeps the screen under this one alive, and it
 * would ask again, behind, for what is being allowed here (the walk of 2026-12-27: money already given back, asked for once more).
 */
export function laQuePide(lista: readonly PorPedir[], hoja: HojaDePin, ahora: Date): PorPedir | undefined {
  return hoja.abierta ? undefined : lista.find((p) => !hoja.pedidas.has(p.clave) && ahora.getTime() - p.en.getTime() < PIDE_SOLO_MS);
}

/** *Falta el PIN de quien lleva la cocina para descontar $10 del pedido 12.* `folio`: `null` on the order's own screen. */
export function faltaPinTexto(p: PorPedir, folio: string | null): string {
  const t = ES.permiso;
  const total = formatMXN(p.permiso.monto ?? 0);
  const que = new Set(
    p.envios.map((e) => {
      if (e.tipo === 'cancela') return t.paraCancelar(t.elPedido(folio));
      if (e.tipo === 'cambia') return t.paraQuitar(t.delPedido(folio));
      if (e.tipo === 'devuelve') return t.paraDevolver(total, t.delPedido(folio));
      if (e.tipo === 'mueve') return e.movimiento.que === 'entrada' ? t.paraMeter(formatMXN(e.movimiento.monto)) : t.paraSacar(formatMXN(e.movimiento.monto));
      return t.paraDescontar(total, t.delPedido(folio));
    }),
  );
  return t.falta([...que].join(t.y));
}
