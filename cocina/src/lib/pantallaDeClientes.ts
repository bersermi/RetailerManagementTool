// ============================================================================
// THE WINDOW THAT FACES THE CUSTOMERS — a computer's (`./pantallaDeClientes.web`, card
// wera-mx/pendientes#55). A phone has no second window: there it is never offered.
// ============================================================================

export interface PantallaAbierta {
  /** Opens it, or brings it to the front. */
  readonly abrir: () => void;
  /** Is it open now? */
  readonly abierta: boolean;
  /** Is it showing the code? */
  readonly conCodigo: boolean;
  readonly mostrarCodigo: (si: boolean) => void;
}

/** From the kitchen's window; `null` where there is none. */
export function usePantallaDeClientes(): PantallaAbierta | null {
  return null;
}

/** From the customers' own window: is the code up, and put it up or away. */
export function useCodigoEnPantalla(): readonly [boolean, (si: boolean) => void] {
  return [false, () => {}];
}

/** Is this window the customers'? */
export const ES_DE_CLIENTES: boolean = false;
