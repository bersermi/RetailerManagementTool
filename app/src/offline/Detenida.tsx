// ============================================================================
// A TAB WITH NO INTERNET STOPS, and a computer that cannot keep a sale says so. Drawn by
// `@/navigation/Marco.web` over the screen, never on a phone (the owner's ruling of 2026-12-25:
// with no internet the web stops; the installed one keeps and syncs).
//
// ⚠️ THE SCREEN STAYS WHERE IT IS UNDER THIS, so what she was typing is there when the
// internet comes back, and this goes by itself. `useDetenida` says when; `Marco.web` makes
// what is underneath inert, so neither the mouse nor the keyboard reaches it.
// ============================================================================

import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { onDrain, queued } from '@/lib/connectivityMonitor';
import { EN_PESTANA } from '@/lib/navegador';
import { alFallar, noGuarda, porEnviar } from '@/lib/outboxDb.web';
import { useOnline } from '@/offline/useOnline';
import { ES } from '@/strings';
import { useDensity } from '@/theme/DensityProvider';
import { ESQUINA } from '@/theme/density';
import { letraTitulo } from '@/theme/letra';
import { PALETTE } from '@/theme/palette';
import { HOJA_ANCHO } from '@/theme/ventana';
import { BotonLleno } from '@/ui/BotonLleno';
import { Texto as Text } from '@/ui/Texto';
import { Velo } from '@/ui/Velo';

/** Why nothing may be recorded now, or `null`. */
export type Detencion = 'sin-internet' | 'no-guarda' | null;

export function useDetenida(): Detencion {
  const online = useOnline();
  // ⚠️ THE BROWSER ONLY KNOWS ITS CABLE: a router with no internet behind it reads as online,
  // and what tells the truth is a write that did not get through.
  const [atorada, setAtorada] = useState(false);
  const [llena, setLlena] = useState(noGuarda);
  useEffect(() => onDrain(({ stop }) => stop !== 'busy' && setAtorada(stop === 'failed')), []);
  useEffect(() => alFallar(() => setLlena(true)), []);
  if (EN_PESTANA) return online === false || atorada ? 'sin-internet' : null;
  return llena ? 'no-guarda' : null;
}

export function Detenida({ por }: { por: Exclude<Detencion, null> }) {
  const { scale } = useDensity();
  const palabras = por === 'no-guarda' ? ES.computadora.noGuarda : ES.computadora.sinInternet;
  const faltan = porEnviar();
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}>
      <Velo />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: scale.space }}>
        <View
          accessibilityRole="alert"
          style={{
            width: '100%',
            maxWidth: HOJA_ANCHO,
            gap: scale.space,
            padding: scale.space * 1.5,
            borderRadius: ESQUINA.hoja,
            backgroundColor: PALETTE.superficie,
          }}
        >
          <Text style={{ ...letraTitulo(scale), color: PALETTE.tinta }}>{palabras.titulo}</Text>
          <Text style={{ fontSize: scale.bodySize, color: PALETTE.tinta }}>{palabras.texto}</Text>
          {faltan === 0 ? null : (
            <Text style={{ fontSize: scale.bodySize, fontWeight: '600', color: PALETTE.tinta }}>
              {ES.computadora.porEnviar(faltan)}
            </Text>
          )}
          <BotonLleno label={ES.computadora.reintentar} onPress={queued} />
        </View>
      </View>
    </View>
  );
}
