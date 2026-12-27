// ============================================================================
// THE FILE HER LIST IS IN: a phone has no such button (`abrirLista.web.ts` is the computer's half).
// ============================================================================

export type ListaAbierta = { readonly texto: string } | 'cancelado' | 'ilegible';

export async function abrirLista(): Promise<ListaAbierta> {
  return 'cancelado';
}
