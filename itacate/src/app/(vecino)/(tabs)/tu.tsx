import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Image, Linking, StyleSheet, Text, View } from 'react-native';

import { ETIQUETAS } from '@/api/apartados';
import { usePosicion } from '@/api/hooks';
import { useAuth } from '@/auth/AuthProvider';
import { AVISO_URL } from '@/auth/aviso';
import { sinDatos } from '@/auth/sinCuenta';
import { porcentajeDe } from '@/lib/apartar';
import { usePermisoDeAvisos } from '@/lib/AvisosDelTelefono';
import { useDondeBuscar } from '@/lib/DondeBuscarProvider';
import { SUPPORT_WHATSAPP } from '@/lib/supportWhatsapp';
import { algoNoCuadraUrl, ayudaUrl, cuentaDe } from '@/lib/tu';
import { ES } from '@/strings';
import { TITULO } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { ESQUINA } from '@/theme/density';
import { BandaGuardar } from '@/ui/BandaGuardar';
import { Cabeza } from '@/ui/Cabeza';
import { Fila } from '@/ui/Fila';
import { Formulario } from '@/ui/Formulario';
import { Grupo } from '@/ui/Grupo';
import { HojaGuardar } from '@/ui/HojaGuardar';
import { Llega } from '@/ui/Llega';
import { Salidas } from '@/ui/Salidas';

// ============================================================================
// *TÚ* — WHAT SHE SETS ONCE. Plan task `10.5-v-b`, the owner's ruling of 2026-11-05,
// drawn on the family-shell page: her account, *Dónde buscar*, the aviso, help by
// WhatsApp, her way out, and *Itacate, de Wera*. It replaced *Tu cuenta*
// (`10.5-iv-a-i`), a screen pushed from the list's band; the tab is now the way there,
// one tap from anywhere (Apple's 5.1.1(v): deleting an account easy to find).
//
// ⚠️ STATE FIRST (ADR-035 §2.8): who is signed in and how, a row with nothing to tap,
// then the doors. ⚠️ HER WAY OUT IS UNCHANGED (`@/ui/Salidas`, Wera Cocina's block):
// a sole owner types each business's name, so the screen is a `Formulario` that keeps
// the box above the keyboard. *Ayuda por WhatsApp* is drawn only on a build that
// carries the owner's number, as *¿Olvidaste tu contraseña?* is.
//
// ⚠️ SINCE `10.5b-iii-a`, HER SCORE COMES FIRST once she has given her yes (the final
// design of 2026-11-10): *Tu calificación como vecina*, *👍 92%* from her third thumb or
// *Nueva en Itacate* before it, each of the five labels' count, never which kitchen or
// when, and *¿Algo no cuadra? Escríbenos* — her way to a person (LFPDPPP Art. 26), on a
// build that carries the owner's number. ⚠️ SINCE `10.9e-iii` *LO QUE CADA COCINA VE DE TI* (G42), after
// *Dónde buscar*, as the drawing orders it. NO CHECK CAN SEE THIS SCREEN (§2.11): the phone
// is its instrument.
// ⚠️ SINCE `10.9p-ii-a`, WITH NOTHING SAVED, *GUARDA TU CUENTA* in her account's place: quiet, one row, nothing
// that interrupts. Since `10.9p-ii-b` it opens the sheet that saves it (`@/ui/HojaGuardar`).
// ============================================================================

/** The cow, Wera's mark, in its rust — `app/src/marca/vaca-oxido.png`, byte for byte. */
const VACA = require('@/marca/vaca-oxido.png') as number;

export default function Tu() {
  const { session } = useAuth();
  const cuenta = cuentaDe(session?.user);
  const { codigo } = useDondeBuscar();
  const numero = SUPPORT_WHATSAPP;
  const posicion = usePosicion().data;
  const pct = posicion === undefined ? null : porcentajeDe(posicion.calificacion);
  const { permiso } = usePermisoDeAvisos();
  const [guardando, setGuardando] = useState(false);

  return (
    <Formulario style={styles.pantalla} contentContainerStyle={styles.contenido}>
      <Cabeza titulo={ES.tu.titulo}>
        <Text style={styles.detalle}>{ES.tu.detalle}</Text>
      </Cabeza>
      <BandaGuardar />
      <View style={styles.cuerpo}>
        {posicion !== undefined && posicion.siDesde !== null && (
          <Llega i={0} style={styles.calificacion}>
            <View style={styles.tarjeta}>
              <Text style={styles.detalle}>{ES.tu.calificacion}</Text>
              <Text style={styles.porcentaje}>{pct === null ? ES.tu.nueva : ES.tu.porcentaje(pct)}</Text>
              <Text style={styles.detalle}>
                {pct === null || posicion.calificacion === null ? ES.tu.nuevaDetalle : ES.tu.deCalificaciones(posicion.calificacion.total)}
              </Text>
            </View>
            {pct !== null && (
              <View style={styles.tarjeta}>
                {ETIQUETAS.map((etiqueta) => (
                  <View key={etiqueta} style={styles.etiqueta}>
                    <Text style={styles.etiquetaNombre}>{ES.tu.etiqueta[etiqueta]}</Text>
                    <Text style={styles.etiquetaCuenta}>{posicion.etiquetas[etiqueta]}</Text>
                  </View>
                ))}
              </View>
            )}
            <Text style={styles.nota}>{ES.tu.nunca}</Text>
            {numero !== null && (
              <Grupo>
                <Fila
                  icono="whatsapp"
                  titulo={ES.tu.algoNoCuadra}
                  onPress={() => {
                    Linking.openURL(algoNoCuadraUrl(numero, session?.user.email)).catch(() => {});
                  }}
                />
              </Grupo>
            )}
          </Llega>
        )}
        <Llega i={0}>
          <Grupo>
            {cuenta.titulo !== null && <Fila icono="account-outline" titulo={cuenta.titulo} detalle={cuenta.detalle} />}
            {sinDatos(session?.user) && (
              <Fila icono="account-outline" titulo={ES.tu.guarda} detalle={ES.tu.guardaDetalle} onPress={() => setGuardando(true)} />
            )}
            <Fila
              icono="map-marker-outline"
              titulo={ES.tu.dondeBuscar}
              detalle={codigo === null ? ES.tu.miUbicacion : ES.tu.codigoPostal(codigo.cp)}
              onPress={() => router.push('/donde')}
            />
            <Fila
              icono="eye-outline"
              titulo={ES.loQueVen.fila}
              detalle={ES.loQueVen.filaDetalle}
              onPress={() => router.push('/lo-que-ven')}
            />
            <Fila
              icono="bell-outline"
              titulo={ES.notificaciones.fila}
              detalle={permiso?.concedido === false ? ES.notificaciones.filaApagadas : null}
              onPress={() => router.push('/notificaciones')}
            />
            <Fila
              icono="shield-lock-outline"
              titulo={ES.tu.aviso}
              onPress={() => {
                WebBrowser.openBrowserAsync(AVISO_URL).catch(() => {});
              }}
            />
            {numero !== null && (
              <Fila
                icono="whatsapp"
                titulo={ES.tu.ayuda}
                onPress={() => {
                  Linking.openURL(ayudaUrl(numero, session?.user.email)).catch(() => {});
                }}
              />
            )}
          </Grupo>
        </Llega>
        <Llega i={1}>
          <Salidas />
        </Llega>
        <Llega i={2} style={styles.pie}>
          <View style={styles.firma}>
            <Image source={VACA} style={styles.vaca} accessibilityIgnoresInvertColors />
            <Text style={styles.deWera}>{ES.tu.deWera}</Text>
          </View>
        </Llega>
      </View>
      <HojaGuardar
        visible={guardando}
        detalle={ES.guardar.detalle}
        tras="tu"
        onCerrar={() => setGuardando(false)}
        onGuardada={() => {
          setGuardando(false);
          router.push({ pathname: '/guardar', params: { modo: 'listo' } });
        }}
      />
    </Formulario>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: PALETTE.fondo },
  contenido: { flexGrow: 1 },
  detalle: { fontSize: SIZE.smallSize, color: PALETTE.tintaApagada },
  calificacion: { gap: SIZE.space },
  tarjeta: {
    gap: SIZE.rowGap / 2,
    padding: SIZE.space,
    borderRadius: ESQUINA.hoja,
    backgroundColor: PALETTE.superficie,
  },
  porcentaje: { fontSize: 30, ...TITULO, color: PALETTE.tinta },
  etiqueta: { flexDirection: 'row', justifyContent: 'space-between', gap: SIZE.rowGap, paddingVertical: 2 },
  etiquetaNombre: { fontSize: SIZE.smallSize, color: PALETTE.tinta },
  etiquetaCuenta: { fontSize: SIZE.smallSize, fontWeight: '700', color: PALETTE.tinta },
  nota: { fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada },
  cuerpo: { padding: SIZE.space * 1.5, paddingBottom: SIZE.space * 3, gap: SIZE.space * 1.5 },
  pie: { alignItems: 'center', gap: SIZE.rowGap, paddingTop: SIZE.rowGap },
  firma: { flexDirection: 'row', alignItems: 'center', gap: SIZE.rowGap },
  vaca: { width: 24, height: 24 },
  deWera: { fontSize: SIZE.smallSize - 1, fontWeight: '600', color: PALETTE.tintaApagada },
});
