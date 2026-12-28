import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import type { Pin } from '@/api/place';
import { claveDe } from '@/lib/google';
import { CLAVE_DEL_NAVEGADOR, pedirMaps, siGoogleSeNiega, type MapaDeGoogle } from '@/lib/googleEnNavegador.web';
import { acercamientoPara, regionFromBounds, type Bounds, type Region } from '@/lib/mapa';
import { ES } from '@/strings';
import { PALETTE, SIZE } from '@/theme/palette';
import { Text } from '@/ui/Texto';

// ============================================================================
// GOOGLE'S MAP IN A BROWSER, UNDER THE NAMES `react-native-maps` USES (card
// wera-mx/pendientes#58), so every rule of `@/ui/MapaPunto` — whose the middle is, when it is
// her pin — is the phone's own code and never a second copy. Only what those two screens
// use is here.
//
// ⚠️ A MAP ZOOMS IN HALVES HERE (`isFractionalZoomEnabled`): with whole steps a region of 100 m
// would come back twice as wide, and the middle would never be close enough to be her pin.
//
// ⚠️ TWO QUICK CLICKS ARE ONE: the first brings that point to the middle, so the second would
// land somewhere she did not mean. The wheel and the buttons bring the map closer.
//
// ⚠️ NO MAP — no key, no signal, a key Google refuses — COVERS THE PLACE WITH A SENTENCE, over
// the pin and the card: nothing else on the screen changes, and `onPin` hears nothing.
// ============================================================================

export const PROVIDER_GOOGLE = 'google';

export interface MapPressEvent {
  readonly nativeEvent: { readonly coordinate: Pin };
}

export const HAY_MAPA: boolean = claveDe(CLAVE_DEL_NAVEGADOR) !== null;

interface ElMapa {
  readonly getMapBoundaries: () => Promise<Bounds>;
  readonly animateToRegion: (region: Region, ms?: number) => void;
}
type MapView = ElMapa;

/** Two clicks closer than this are a double click, in ms. */
const DOBLE_CLIC_MS = 400;

export default function MapView({
  ref,
  style,
  region,
  initialRegion,
  customMapStyle,
  scrollEnabled = true,
  onMapReady,
  onRegionChangeComplete,
  onPanDrag,
  onPress,
}: {
  ref?: Ref<ElMapa>;
  style?: StyleProp<ViewStyle>;
  region?: Region;
  initialRegion?: Region;
  customMapStyle?: readonly object[];
  /** `false`: a still picture, which takes no touch. */
  scrollEnabled?: boolean;
  onMapReady?: () => void;
  onRegionChangeComplete?: (region: Region, detalles: { isGesture: boolean }) => void;
  onPanDrag?: () => void;
  onPress?: (event: MapPressEvent) => void;
  // What only a phone's map takes.
  provider?: string;
  mapType?: string;
  liteMode?: boolean;
  zoomEnabled?: boolean;
  onDoublePress?: () => void;
  showsUserLocation?: boolean;
  rotateEnabled?: boolean;
  pitchEnabled?: boolean;
  toolbarEnabled?: boolean;
}) {
  const caja = useRef<View>(null);
  const mapa = useRef<MapaDeGoogle | null>(null);
  const [falla, setFalla] = useState(false);
  const oidos = useRef({ onMapReady, onRegionChangeComplete, onPanDrag, onPress });
  oidos.current = { onMapReady, onRegionChangeComplete, onPanDrag, onPress };
  const abre = useRef(region ?? initialRegion);

  function camara(a: Region) {
    const el = caja.current as unknown as HTMLElement;
    return { center: { lat: a.latitude, lng: a.longitude }, zoom: acercamientoPara(a, el.clientWidth, el.clientHeight) };
  }

  function limites(): Bounds | null {
    const b = mapa.current?.getBounds()?.toJSON();
    return b === undefined
      ? null
      : { southWest: { latitude: b.south, longitude: b.west }, northEast: { latitude: b.north, longitude: b.east } };
  }

  useImperativeHandle(ref, () => ({
    getMapBoundaries: async () => {
      const b = limites();
      if (b === null) throw new Error('sin mapa');
      return b;
    },
    animateToRegion: (a) => {
      const va = camara(a);
      const zoom = mapa.current?.getZoom();
      if (zoom !== undefined && Math.abs(zoom - va.zoom) < 0.05) mapa.current?.panTo(va.center);
      else mapa.current?.moveCamera(va);
    },
  }));

  useEffect(() => {
    let vivo = true;
    const fallar = () => vivo && setFalla(true);
    const olvidar = siGoogleSeNiega(fallar);
    pedirMaps()
      .then((maps) => {
        if (!vivo || abre.current === undefined) return;
        const suyo = new maps.Map(caja.current as unknown as HTMLElement, {
          ...camara(abre.current),
          styles: customMapStyle,
          isFractionalZoomEnabled: true,
          disableDefaultUI: true,
          zoomControl: scrollEnabled,
          gestureHandling: scrollEnabled ? 'greedy' : 'none',
          keyboardShortcuts: scrollEnabled,
          disableDoubleClickZoom: true,
          clickableIcons: false,
        });
        mapa.current = suyo;
        let ultimo = 0;
        suyo.addListener('dragstart', () => oidos.current.onPanDrag?.());
        suyo.addListener('click', (e) => {
          const p = e.latLng?.toJSON();
          const ahora = Date.now();
          const doble = ahora - ultimo < DOBLE_CLIC_MS;
          ultimo = ahora;
          if (p !== undefined && !doble) oidos.current.onPress?.({ nativeEvent: { coordinate: { latitude: p.lat, longitude: p.lng } } });
        });
        let listo = false;
        suyo.addListener('idle', () => {
          if (!listo) oidos.current.onMapReady?.();
          listo = true;
          const b = limites();
          const c = suyo.getCenter()?.toJSON();
          if (b === null || c === undefined) return;
          // The middle is asked of the map: halfway between two corners is a few centimetres off it.
          oidos.current.onRegionChangeComplete?.({ ...regionFromBounds(b), latitude: c.lat, longitude: c.lng }, { isGesture: false });
        });
      })
      .catch(fallar);
    return () => {
      vivo = false;
      olvidar();
    };
    // Once, when it mounts: what changes later goes through `region` or the ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The still picture follows its point.
  const donde = region === undefined ? null : `${region.latitude},${region.longitude},${region.latitudeDelta}`;
  useEffect(() => {
    if (region !== undefined) mapa.current?.moveCamera(camara(region));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [donde]);

  return (
    <>
      <View ref={caja} style={[style, { backgroundColor: PALETTE.banda }]} />
      {falla && (
        <View
          style={[StyleSheet.absoluteFill, { zIndex: 1, alignItems: 'center', justifyContent: 'center', padding: SIZE.space * 2, backgroundColor: PALETTE.banda }]}
        >
          <Text style={{ fontSize: SIZE.bodySize, color: PALETTE.tintaApagada, textAlign: 'center' }}>{ES.mapa.sinMapa}</Text>
        </View>
      )}
    </>
  );
}
