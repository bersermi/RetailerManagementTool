import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import type { Guardado } from '@/auth/sinCuenta';
import type { Tras } from '@/lib/guardar';
import { anotarIntento } from '@/lib/sinRed';
import { useSenal } from '@/lib/useSenal';
import { ES } from '@/strings';
import { PALETTE, SIZE } from '@/theme/palette';
import { BotonLleno } from '@/ui/BotonLleno';
import { Proveedores } from '@/ui/Proveedores';

// ============================================================================
// THE WAYS TO SAVE HER ACCOUNT — Google, Apple, her address, or the account she already has. Plan task
// `10.9p-ii-b` (wera-mx/pendientes#14), as the approved design draws them, wherever saving is offered.
//
// Google and Apple finish here, in one tap: the login is the same one, so what is on the screen behind
// stays. Her address and *Ya tengo cuenta* have a form, and open `/guardar` (`onSalir` first: a page pushed
// under an open sheet is never seen). ⚠️ WITH NO SIGNAL THERE IS NOTHING TO TAP: a sentence, and the
// buttons come back with it. ⚠️ CLOSING GOOGLE OR APPLE SAYS NOTHING: she closed it, she knows.
// ============================================================================
export function OpcionesDeGuardar({
  tras,
  onGuardada,
  onSalir,
}: {
  /** What she was doing, which is where `/guardar` takes her back to. */
  tras: Tras;
  onGuardada?: () => void;
  onSalir?: () => void;
}) {
  const { guardarConGoogle, guardarConApple } = useAuth();
  const senal = useSenal();
  const [busy, setBusy] = useState(false);
  const [problema, setProblema] = useState<string | null>(null);
  useEffect(() => {
    if (problema !== null) anotarIntento(problema);
  }, [problema]);

  async function guardar(como: () => Promise<Guardado>) {
    if (busy) return;
    setBusy(true);
    setProblema(null);
    try {
      const guardado = await como();
      if (guardado.kind === 'guardada') onGuardada?.();
      else if (guardado.kind === 'yaTiene') setProblema(ES.guardar.yaTiene);
      else if (guardado.kind === 'problema') setProblema(guardado.mensaje);
    } finally {
      setBusy(false);
    }
  }

  function abrir(modo: 'correo' | 'entrar') {
    if (busy) return;
    onSalir?.();
    router.push({ pathname: '/guardar', params: { modo, tras } });
  }

  if (senal === false) {
    return <Text style={{ fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tintaApagada }}>{ES.guardar.sinSenal}</Text>;
  }
  return (
    <View style={{ gap: SIZE.space }}>
      <Proveedores busy={busy} onGoogle={() => void guardar(guardarConGoogle)} onApple={() => void guardar(guardarConApple)} />
      {problema !== null && (
        <Text accessibilityLiveRegion="polite" style={{ fontSize: SIZE.bodySize, lineHeight: 22, fontWeight: '600', color: PALETTE.error }}>
          {problema}
        </Text>
      )}
      {/* Dimmed while a provider works, never its wheel: the wheel is for what she tapped. */}
      <View style={{ opacity: busy ? 0.6 : 1 }}>
        <BotonLleno label={ES.guardar.correo} onPress={() => abrir('correo')} />
      </View>
      <Pressable
        accessibilityRole="button"
        disabled={busy}
        onPress={() => abrir('entrar')}
        style={({ pressed }) => ({ minHeight: SIZE.tapTarget, alignItems: 'center', justifyContent: 'center', opacity: busy || pressed ? 0.6 : 1 })}
      >
        <Text style={{ fontSize: SIZE.bodySize, fontWeight: '700', color: PALETTE.accion }}>{ES.guardar.tengo}</Text>
      </Pressable>
    </View>
  );
}
