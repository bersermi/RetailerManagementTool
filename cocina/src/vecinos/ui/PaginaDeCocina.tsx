import { Icono } from '@/ui/Icono';
import { useState, type ReactNode } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Dish, Kitchen, Offer } from '@/vecinos/cocinas';
import { ratioOf } from '@/api/fotos';
import { colorOf, defaultsFor } from '@/api/pagina';
import { bandasDe, calificacionDe, calleDe, comoLlegarUrl, hoyDe, pagosDe, queYDondeDe, repetidosDe, verEnMapsUrl } from '@/vecinos/paginas';
import { VECINOS as ES } from '@/strings';
import { HUES } from '@/theme/colores';
import { TITULO, letraEncabezado } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { letraFrase } from '@/theme/frase';
import { ESQUINA } from '@/theme/density';
import { Atras } from '@/vecinos/ui/Atras';
import { BandaPromocion } from '@/ui/BandaPromocion';
import { Circulo } from '@/vecinos/ui/Circulo';
import { CreditoDeGoogle } from '@/vecinos/ui/CreditoDeGoogle';
import { Dibujo } from '@/ui/Dibujo';
import { Enlace } from '@/vecinos/ui/Enlace';
import { Foto } from '@/vecinos/ui/Foto';
import { RenglonPlatillo } from '@/vecinos/ui/RenglonPlatillo';

// ============================================================================
// A KITCHEN'S OWN PAGE, AS IT IS DRAWN — *Ver como la ven*.
// ⚠️ ITACATE'S `itacate/src/ui/PaginaDeCocina.tsx`, COPIED — plan task `10.5-v-c-ii`:
// *Así la ven* and *Ver como la ven* are Itacate's two pages inside Wera Cocina, one
// and the same screen, so this file is Itacate's below its imports, and
// `test/vecinos.test.ts` holds it there code for code. A change is made in Itacate's
// file and copied here in the same PR, or that test is red. Only its imports differ:
// Itacate's parts and words live under `@/vecinos/` and `VECINOS` here.
// ============================================================================

/** Her circle's size, half of it over the cover's edge, as in Wera Cocina's preview. */
const CIRCULO = 60;

const MARGEN = SIZE.space * 1.5;

/**
 * `11.7-ii` (direction A, `11.5-ii`'s decision (c)): what is read sits on a sheet — her day's dishes and
 * what she usually offers, each list a white sheet on the counter, a `linea` between its rows.
 */
const HOJA = { marginTop: SIZE.rowGap, paddingHorizontal: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie } as const;

export function PaginaDeCocina({
  cocina,
  giroNombre,
  distancia,
  ahora,
  onPlatillo,
  onRefrescar,
  atras = true,
  seguir = null,
  tarjeta = null,
  reportar = null,
  masCerca,
}: {
  cocina: Kitchen;
  /** Her trade's name, `kitchen_giros()`'s, or `null` while it is not known. */
  giroNombre: string | null;
  /** How far she is, in words — *350 m* — or `null` when it is not known. */
  distancia: string | null;
  ahora: Date;
  onPlatillo: (oferta: Offer, platillo: Dish) => void;
  /** A pull to read again — none, no pull. */
  onRefrescar?: () => Promise<unknown>;
  /** The way back over her cover — none where a bar above the page closes it. */
  atras?: boolean;
  /**
   * `10.9d-ii`: *Seguir* and its bell, after how she takes payment — the route's to hand it (Itacate's
   * `@/ui/Seguir`, which reads her follows), so this page still reads nothing; none in Wera Cocina's
   * *Ver como la ven*: a preview, with nothing to follow.
   */
  seguir?: ReactNode;
  /**
   * `10.9e-iii`: her loyalty card there, or the kitchen's invitation (G41, G12), after *Hoy* — the route's to hand
   * it (Itacate's `@/ui/SeccionTarjeta`, which reads her cards), so this page still reads nothing; none in Wera
   * Cocina's *Ver como la ven*: the card's own screen shows her how neighbours see it.
   */
  tarjeta?: ReactNode;
  /**
   * His yes of 2026-12-02 (point 4): *Reportar esta cocina* at the page's foot — the route's to hand the link
   * (Itacate's `@/lib/tu`'s `reportarUrl`, a chat on WhatsApp with the kitchen's name typed); none in Wera
   * Cocina's *Ver como la ven*, a preview, and none on a build without the support number.
   */
  reportar?: string | null;
  /**
   * `10.9p-iv`: *Ver más ofertas cerca* at the page's foot — the route's to hand, for who came in by this kitchen's poster;
   * none in Wera Cocina's *Ver como la ven*.
   */
  masCerca?: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [jalando, setJalando] = useState(false);
  // `10.9g-iii`: *y 2 más* tapped, and the bands whose *Condiciones* are open.
  const [todas, setTodas] = useState(false);
  const [abiertas, setAbiertas] = useState<readonly string[]>([]);
  const alternar = (key: string) => setAbiertas((antes) => (antes.includes(key) ? antes.filter((k) => k !== key) : [...antes, key]));

  async function refrescar() {
    if (onRefrescar === undefined) return;
    setJalando(true);
    try {
      await onRefrescar();
    } finally {
      setJalando(false);
    }
  }

  const color = colorOf(cocina.page, cocina.giro);
  const queYDonde = queYDondeDe(giroNombre, cocina.address);
  const mapas = verEnMapsUrl(cocina.page);
  const calle = calleDe(cocina.address);
  const llegar = comoLlegarUrl(cocina);
  const hoy = hoyDe(cocina, ahora);
  const repetidos = repetidosDe(cocina.summary);
  const calificacion = calificacionDe(cocina);
  const pagos = pagosDe(cocina);
  const bandas = bandasDe(cocina);
  const titulo = { ...letraEncabezado(SIZE), color: PALETTE.tinta } as const;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: PALETTE.fondo }}
      contentContainerStyle={{ paddingTop: insets.top, paddingBottom: insets.bottom + SIZE.space * 3 }}
      refreshControl={
        onRefrescar === undefined ? undefined : <RefreshControl refreshing={jalando} onRefresh={() => void refrescar()} />
      }
    >
      <View style={{ width: '100%', aspectRatio: ratioOf('portada'), overflow: 'hidden', backgroundColor: HUES[color] }}>
        <Dibujo dibujo={defaultsFor(cocina.giro).dibujo} color={color} modo="portada" />
        <Foto path={cocina.page.cover} cocinaId={cocina.id} size="grande" />
        {atras && <Atras />}
      </View>

      <View style={{ paddingHorizontal: MARGEN, gap: SIZE.rowGap }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: SIZE.space }}>
          <View style={{ marginTop: -CIRCULO / 2 }}>
            <Circulo cocina={cocina} size={CIRCULO} />
          </View>
          <View style={{ flex: 1, paddingTop: SIZE.rowGap, gap: 2 }}>
            <Text accessibilityRole="header" style={{ fontSize: SIZE.titleSize - 2, ...TITULO, color: PALETTE.tinta }}>
              {cocina.name}
            </Text>
            {queYDonde !== null && <Text style={{ fontSize: SIZE.smallSize, color: PALETTE.tintaApagada }}>{queYDonde}</Text>}
            {distancia !== null && (
              <Text style={{ fontSize: SIZE.smallSize, fontWeight: '600', color: PALETTE.tinta }}>{distancia}</Text>
            )}
            {distancia !== null && <CreditoDeGoogle />}
            {calificacion.kind === 'estrellas' ? (
              <View accessible accessibilityLabel={calificacion.ayuda} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Icono name="star" size={SIZE.bodySize} color={PALETTE.estrella} />
                <Text style={{ fontSize: SIZE.smallSize, fontWeight: '700', color: PALETTE.tinta }}>{calificacion.promedio}</Text>
                <Text style={{ fontSize: SIZE.smallSize, color: PALETTE.tintaApagada }}>{calificacion.cuantas}</Text>
              </View>
            ) : (
              <Text style={{ fontSize: SIZE.smallSize, color: PALETTE.tintaApagada }}>{calificacion.texto}</Text>
            )}
            {calificacion.kind === 'estrellas' && calificacion.etiquetas.length > 0 && (
              <Text style={{ fontSize: SIZE.smallSize, color: PALETTE.tintaApagada }}>{calificacion.etiquetas.join(' · ')}</Text>
            )}
          </View>
        </View>
        {cocina.page.sentence !== null && (
          <Text style={{ ...letraFrase(), color: PALETTE.tinta }}>{cocina.page.sentence}</Text>
        )}
        {mapas !== null && <Enlace texto={ES.pagina.verEnMaps} ayuda={ES.pagina.verEnMapsAyuda} url={mapas} color={HUES[color]} />}
        <View style={{ gap: SIZE.rowGap / 2, paddingTop: SIZE.rowGap / 2 }}>
          <Text style={{ fontSize: SIZE.smallSize, fontWeight: '700', color: PALETTE.tintaApagada }}>{ES.pagina.comoPagas}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap }}>
            {pagos.map(({ pago, texto }) => (
              <View
                key={pago}
                style={{
                  paddingHorizontal: SIZE.space,
                  paddingVertical: SIZE.rowGap / 2,
                  borderRadius: ESQUINA.chip,
                  borderWidth: 1,
                  borderColor: PALETTE.linea,
                  backgroundColor: PALETTE.superficie,
                }}
              >
                <Text style={{ fontSize: SIZE.smallSize, fontWeight: '600', color: PALETTE.tinta }}>{texto}</Text>
              </View>
            ))}
          </View>
        </View>
        {seguir}
      </View>

      {bandas.length > 0 && (
        <View style={{ marginTop: SIZE.space * 1.5, paddingHorizontal: MARGEN, gap: SIZE.rowGap }}>
          <Text accessibilityRole="header" style={titulo}>
            {ES.pagina.promocion}
          </Text>
          {(todas ? bandas : bandas.slice(0, 1)).map((banda) => (
            <View key={banda.key} style={{ gap: SIZE.rowGap / 2 }}>
              <BandaPromocion
                icono={banda.icono}
                marca={banda.marca}
                hasta={banda.hasta}
                loQue={banda.loQue}
                mas={banda.mas}
                condiciones={abiertas.includes(banda.key) ? ES.pagina.ocultarCondiciones : ES.pagina.condiciones}
                onCondiciones={() => alternar(banda.key)}
              />
              {abiertas.includes(banda.key) && (
                <Text style={{ paddingHorizontal: SIZE.space, fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada }}>
                  {banda.condiciones}
                </Text>
              )}
            </View>
          ))}
          {!todas && bandas.length > 1 && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={ES.pagina.yMasAyuda(bandas.length - 1)}
              onPress={() => setTodas(true)}
              hitSlop={SIZE.rowGap}
              style={{ alignSelf: 'flex-start' }}
            >
              <Text style={{ fontSize: SIZE.smallSize, fontWeight: '700', color: PALETTE.marca }}>{ES.pagina.yMas(bandas.length - 1)}</Text>
            </Pressable>
          )}
        </View>
      )}

      {(calle !== null || cocina.directions !== null || llegar !== null) && (
        <View
          style={{
            marginTop: SIZE.space,
            marginHorizontal: MARGEN,
            paddingTop: SIZE.space,
            borderTopWidth: 1,
            borderTopColor: PALETTE.linea,
          }}
        >
          {calle !== null && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: SIZE.rowGap / 2 }}>
              <Icono name="map-marker-outline" size={SIZE.iconSize - 4} color={PALETTE.tintaApagada} />
              <Text style={{ flexShrink: 1, fontSize: SIZE.bodySize, color: PALETTE.tinta }}>{calle}</Text>
            </View>
          )}
          {cocina.directions !== null && (
            <Text style={{ fontSize: SIZE.smallSize, lineHeight: 20, color: PALETTE.tintaApagada, marginTop: 2 }}>
              {cocina.directions}
            </Text>
          )}
          {llegar !== null && <Enlace texto={ES.pagina.comoLlegar} ayuda={ES.pagina.comoLlegarAyuda} url={llegar} />}
        </View>
      )}

      <View style={{ marginTop: SIZE.space * 1.5, paddingHorizontal: MARGEN }}>
        {hoy.kind === 'oferta' ? (
          <>
            <Text accessibilityRole="header" style={titulo}>
              {ES.pagina.hoy}
            </Text>
            <View style={HOJA}>
              {hoy.ofertas
                .flatMap((oferta) => oferta.dishes.map((platillo) => ({ oferta, platillo })))
                .map(({ oferta, platillo }, i) => (
                  <RenglonPlatillo
                    key={`${oferta.id}:${platillo.lineNo}`}
                    cocina={cocina}
                    oferta={oferta}
                    platillo={platillo}
                    ahora={ahora}
                    onPress={() => onPlatillo(oferta, platillo)}
                    primero={i === 0}
                  />
                ))}
            </View>
          </>
        ) : (
          <View
            style={{
              gap: 2,
              padding: SIZE.space,
              borderRadius: ESQUINA.hoja,
              backgroundColor: PALETTE.superficie,
            }}
          >
            <Text style={{ fontSize: SIZE.bodySize, fontWeight: '700', color: PALETTE.tinta }}>{hoy.titulo}</Text>
            {hoy.linea !== null && <Text style={{ fontSize: SIZE.smallSize, color: PALETTE.tintaApagada }}>{hoy.linea}</Text>}
          </View>
        )}
      </View>

      {tarjeta !== null && <View style={{ marginTop: SIZE.space * 2, paddingHorizontal: MARGEN }}>{tarjeta}</View>}

      {repetidos.length > 0 && (
        <View style={{ marginTop: SIZE.space * 2, paddingHorizontal: MARGEN }}>
          <Text accessibilityRole="header" style={titulo}>
            {ES.pagina.loQueSuele}
          </Text>
          <View style={HOJA}>
            {repetidos.map((repetido, i) => (
              <View
                key={repetido.key}
                style={{ paddingVertical: SIZE.space - 2, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: PALETTE.linea, gap: 2 }}
              >
                <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.tinta }}>{repetido.nombre}</Text>
                <Text style={{ fontSize: SIZE.smallSize, color: PALETTE.tintaApagada }}>{repetido.detalle}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {masCerca !== undefined && (
        <View style={{ marginTop: SIZE.space * 2, paddingHorizontal: MARGEN }}>
          <Pressable accessibilityRole="button" onPress={masCerca} hitSlop={SIZE.rowGap} style={{ alignSelf: 'flex-start' }}>
            <Text style={{ fontSize: SIZE.bodySize, fontWeight: '700', color: PALETTE.accion }}>{ES.pagina.masCerca}</Text>
          </Pressable>
        </View>
      )}

      {reportar != null && (
        <View style={{ marginTop: SIZE.space * 2, paddingHorizontal: MARGEN }}>
          <Enlace texto={ES.pagina.reportar} ayuda={ES.pagina.reportarAyuda} url={reportar} color={PALETTE.tintaApagada} />
        </View>
      )}
    </ScrollView>
  );
}
