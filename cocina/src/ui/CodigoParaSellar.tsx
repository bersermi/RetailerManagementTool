import { ActivityIndicator, View } from 'react-native';

import type { useLlaveSellar } from '@/api/hooks';
import { codigoEn, comoSeLee, secretoDe, segundosQueQuedan, textoDelQR } from '@/lib/codigo';
import { cambiaEn } from '@/lib/tarjeta';
import { useAhora } from '@/lib/useAhora';
import { useSenal } from '@/lib/useSenal';
import { ES } from '@/strings';
import { TITULO } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { ESQUINA } from '@/theme/density';
import { BotonLleno } from '@/ui/BotonLleno';
import { CodigoQR } from '@/ui/CodigoQR';
import { Icono } from '@/ui/Icono';
import { Text } from '@/ui/Texto';

// ============================================================================
// THIS PHONE'S CODE — the QR a customer scans, its six digits and how long they last. *Sellar*'s
// since `10.9e-ii` (that screen says how it works, with no signal too); its own piece since card
// wera-mx/pendientes#55, when the window that faces the customers began to draw it.
// ============================================================================

const quiet = { fontSize: SIZE.smallSize, lineHeight: 18, color: PALETTE.tintaApagada } as const;

/** ⚠️ ASKED ONCE BY THE SCREEN and handed down: two askers would make two codes for one phone. */
type LlaveDeLaPantalla = ReturnType<typeof useLlaveSellar>;

export function CodigoParaSellar({ llave: { estado, reintentar }, lado }: { llave: LlaveDeLaPantalla; lado: number }) {
  const ahora = useAhora(1_000);
  const secreto = estado.tipo === 'lista' ? secretoDe(estado.llave.secreto) : null;
  const codigo = secreto === null ? null : codigoEn(secreto, ahora.getTime());
  const queda = segundosQueQuedan(ahora.getTime());
  return (
    <View
      style={{ alignItems: 'center', gap: SIZE.rowGap, padding: SIZE.space * 1.5, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}
    >
      {estado.tipo === 'lista' && codigo !== null ? (
        <>
          <CodigoQR texto={textoDelQR('c', estado.llave.key, codigo)} lado={lado} etiqueta={ES.sellar.etiquetaQR} />
          <Text
            accessibilityLabel={codigo.split('').join(' ')}
            style={{ fontSize: SIZE.titleSize + 8, ...TITULO, letterSpacing: 3, color: PALETTE.tinta, fontVariant: ['tabular-nums'] }}
          >
            {comoSeLee(codigo)}
          </Text>
          <View style={{ width: lado, maxWidth: '100%', height: 6, borderRadius: ESQUINA.marca, backgroundColor: PALETTE.accionSuave, overflow: 'hidden' }}>
            <View style={{ width: `${(queda / 60) * 100}%`, height: 6, backgroundColor: PALETTE.accion }} />
          </View>
          <Text style={quiet}>{ES.sellar.cambiaEn(cambiaEn(ahora.getTime()))}</Text>
        </>
      ) : estado.tipo === 'preparando' ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: SIZE.rowGap, minHeight: 120 }}>
          <ActivityIndicator color={PALETTE.accion} />
          <Text style={{ fontSize: SIZE.bodySize, color: PALETTE.tintaApagada }}>{ES.sellar.preparando}</Text>
        </View>
      ) : estado.tipo === 'sinSenal' ? (
        <View style={{ alignItems: 'center', gap: SIZE.rowGap, minHeight: 120, justifyContent: 'center' }}>
          <Icono name="wifi-off" size={28} color={PALETTE.tintaApagada} />
          <Text style={{ fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta, textAlign: 'center' }}>{ES.sellar.sinLlave}</Text>
        </View>
      ) : (
        <View style={{ gap: SIZE.rowGap, alignSelf: 'stretch' }}>
          <Text style={{ fontSize: SIZE.bodySize, color: PALETTE.tinta }}>{ES.sellar.sinLlaveFallo}</Text>
          {estado.tipo === 'fallo' && estado.problema !== '' && <Text style={quiet}>{estado.problema}</Text>}
          <BotonLleno label={ES.sellar.otraVez} onPress={reintentar} />
        </View>
      )}
    </View>
  );
}

/** Under it: a code the database no longer holds asks for a new one; and with no signal, that it still works. */
export function PieDelCodigo({ llave: { estado, renovar, renovando } }: { llave: LlaveDeLaPantalla }) {
  const senal = useSenal();
  return (
    <>
      {estado.tipo === 'lista' && senal !== false && (
        <Text accessibilityRole="button" onPress={renovando ? undefined : renovar} style={{ ...quiet, textAlign: 'center', textDecorationLine: 'underline' }}>
          {renovando ? ES.sellar.renovando : ES.sellar.renovar}
        </Text>
      )}
      {senal === false && estado.tipo === 'lista' && (
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: SIZE.rowGap }}>
          <Icono name="wifi-off" size={18} color={PALETTE.tintaApagada} style={{ marginTop: 1 }} />
          <Text style={{ ...quiet, flex: 1 }}>{ES.sellar.sinSenal}</Text>
        </View>
      )}
    </>
  );
}
