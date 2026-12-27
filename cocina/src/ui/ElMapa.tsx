import MapView from 'react-native-maps';

// Google's map, for `@/ui/MapaPunto` and `@/ui/MapaFijo`: a phone's here, a browser's in
// `ElMapa.web` (card wera-mx/pendientes#58), with the same names.
export { PROVIDER_GOOGLE, type MapPressEvent } from 'react-native-maps';

/** Whether there is a map to draw: always on a phone. */
export const HAY_MAPA: boolean = true;

export default MapView;
