import { useEffect } from 'react';

import type { EstadoMostrador } from '@/api/computadoras';
import { useKitchen, useMiMostrador } from '@/api/hooks';
import { useAuth } from '@/auth/AuthProvider';
import { adoptarCola } from '@/lib/cola';
import { queued } from '@/lib/connectivityMonitor';

/**
 * The kitchen's own device (`0139`): how it stands, or `null` on a person's own; and what its earlier openings left
 * unsent goes under this one. ⚠️ `conCola`: only once this window holds the queue and has read it: written sooner, it
 * would erase it.
 */
export function useMostrador(conCola: boolean): { readonly estado: EstadoMostrador | null } | null {
  const { session } = useAuth();
  const cocina = useKitchen()?.id ?? null;
  const { estado } = useMiMostrador();
  const usuario = session?.user.is_anonymous === true ? session.user.id : null;
  useEffect(() => {
    if (!conCola || usuario === null || cocina === null) return;
    adoptarCola(usuario, cocina);
    queued();
  }, [conCola, usuario, cocina]);
  return usuario === null ? null : { estado };
}
