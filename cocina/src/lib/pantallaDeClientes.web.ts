import { useCallback, useEffect, useRef, useState } from 'react';

import type { PantallaAbierta } from '@/lib/pantallaDeClientes';
import { PARA_CLIENTES } from '@/theme/ventanaAncha';

// ============================================================================
// THE TWO WINDOWS OF THE COUNTER (card wera-mx/pendientes#55): the kitchen's, and the one turned to
// its customers. They speak on this browser's own channel and nothing of it leaves the computer:
// *hola* and *aquí* say the second is open, *código* puts the QR up or away.
// ⚠️ THE CUSTOMERS' WINDOW NEVER HOLDS THE QUEUE (`@/lib/useDetenida`): it reads and draws, and
// what the kitchen records is recorded in her own window alone.
// ⚠️ THE CODE GOES AWAY BY ITSELF: a stamp given takes it down, and two minutes do.
// ============================================================================

const CANAL = 'wera-cocina.clientes';
const VENTANA = 'wera-cocina-clientes';
/** How long the code stays up with nobody scanning it. */
export const CODIGO_MS = 120_000;
/** How often the kitchen's window asks whether the other is still open. */
const PREGUNTA_MS = 3_000;

type Mensaje = { readonly tipo: 'hola' } | { readonly tipo: 'aqui'; readonly codigo: boolean } | { readonly tipo: 'adios' } | { readonly tipo: 'codigo'; readonly si: boolean };

export const ES_DE_CLIENTES: boolean = window.location.pathname === PARA_CLIENTES;

function useCanal(alRecibir: (mensaje: Mensaje) => void): (mensaje: Mensaje) => void {
  const canal = useRef<BroadcastChannel | null>(null);
  const ultima = useRef(alRecibir);
  useEffect(() => {
    ultima.current = alRecibir;
  });
  useEffect(() => {
    const abierto = new BroadcastChannel(CANAL);
    abierto.onmessage = (event: MessageEvent<Mensaje>) => ultima.current(event.data);
    canal.current = abierto;
    return () => {
      canal.current = null;
      abierto.close();
    };
  }, []);
  return useCallback((mensaje) => canal.current?.postMessage(mensaje), []);
}

export function usePantallaDeClientes(): PantallaAbierta | null {
  const [abierta, setAbierta] = useState(false);
  const [conCodigo, setConCodigo] = useState(false);
  const contesto = useRef(true);
  const decir = useCanal((mensaje) => {
    if (mensaje.tipo === 'aqui') {
      contesto.current = true;
      setAbierta(true);
      setConCodigo(mensaje.codigo);
    } else if (mensaje.tipo === 'adios') setAbierta(false);
  });
  useEffect(() => {
    const preguntar = () => {
      // Closed with no goodbye: it did not answer the last one.
      if (!contesto.current) setAbierta(false);
      contesto.current = false;
      decir({ tipo: 'hola' });
    };
    preguntar();
    const cada = setInterval(preguntar, PREGUNTA_MS);
    return () => clearInterval(cada);
  }, [decir]);
  return {
    abierta,
    conCodigo,
    abrir: () => window.open(PARA_CLIENTES, VENTANA, 'popup,width=1100,height=700')?.focus(),
    mostrarCodigo: (si) => {
      setConCodigo(si);
      decir({ tipo: 'codigo', si });
    },
  };
}

export function useCodigoEnPantalla(): readonly [boolean, (si: boolean) => void] {
  const [codigo, setCodigo] = useState(false);
  const decir = useCanal((mensaje) => {
    if (mensaje.tipo === 'hola') decir({ tipo: 'aqui', codigo });
    else if (mensaje.tipo === 'codigo') setCodigo(mensaje.si);
  });
  useEffect(() => {
    decir({ tipo: 'aqui', codigo });
    if (!codigo) return undefined;
    const quitar = setTimeout(() => setCodigo(false), CODIGO_MS);
    return () => clearTimeout(quitar);
  }, [codigo, decir]);
  useEffect(() => {
    const cerrar = () => decir({ tipo: 'adios' });
    window.addEventListener('pagehide', cerrar);
    return () => window.removeEventListener('pagehide', cerrar);
  }, [decir]);
  return [codigo, setCodigo];
}
