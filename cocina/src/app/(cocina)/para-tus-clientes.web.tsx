import { useEffect, useRef, useState } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';

import { useApartados, useKitchen, useListings, useLlaveSellar, usePage, useServicios, useTarjeta } from '@/api/hooks';
import type { Kitchen } from '@/api/kitchen';
import { listingState } from '@/api/listing';
import { EMPTY_PAGE, colorOf } from '@/api/pagina';
import { formatMXN } from '@/format/mxn';
import { claveDePlato, tomadosDe } from '@/lib/apartados';
import { deHoy as ofertasDeHoy } from '@/lib/hoy';
import { useCodigoEnPantalla } from '@/lib/pantallaDeClientes';
import { deHoy, enFrase, lineaDe, seLee, tarjetaViva } from '@/lib/tarjeta';
import { useTeclas } from '@/lib/teclas';
import { useAhora } from '@/lib/useAhora';
import { ES } from '@/strings';
import { HUES } from '@/theme/colores';
import { TITULO } from '@/theme/letra';
import { SIZE } from '@/theme/palette';
import { CodigoParaSellar } from '@/ui/CodigoParaSellar';
import { TarjetaDeLealtad } from '@/ui/TarjetaDeLealtad';
import { Text } from '@/ui/Texto';

// ============================================================================
// WHAT HER CUSTOMERS SEE (card wera-mx/pendientes#55; the page the owner approved on 2026-12-25):
// a window of its own, turned to them. At rest, what there is today with its price, and her card.
// When she gives a stamp, the code to scan — put up from *Sellar* (`@/ui/PantallaDeClientes`), or
// here with the space bar or a click — and it goes away once somebody has scanned it.
// ⚠️ IT READS AND NEVER WRITES, and it holds no queue (`@/lib/useDetenida`).
// ⚠️ NOBODY'S NAME IS EVER DRAWN HERE: a stamp is *Listo, ya tienes tu sello*, never whose.
// ============================================================================

const CLARO = '#FFFFFF';
const LISTO_MS = 6_000;

export default function ParaTusClientes() {
  const kitchen = useKitchen();
  return kitchen === null ? null : <Pantalla kitchen={kitchen} />;
}

function Pantalla({ kitchen }: { kitchen: Kitchen }) {
  const { width, height } = useWindowDimensions();
  const ahora = useAhora(30_000);
  const page = usePage(kitchen.id).data ?? EMPTY_PAGE;
  const listings = useListings(kitchen.id).data ?? [];
  const reservas = useApartados(kitchen.id).data?.reservas;
  const [conCodigo, setConCodigo] = useCodigoEnPantalla();
  const leida = useTarjeta(kitchen.id, { activa: seLee(useServicios(kitchen.id).data), vivo: conCodigo });
  const card = deHoy(leida.data, leida.data === undefined ? null : leida.dataUpdatedAt, ahora);
  const llave = useLlaveSellar(kitchen.id);
  const viva = tarjetaViva(card, ahora);
  const terms = card?.terms ?? null;
  const [listo, setListo] = useState(false);

  // A stamp given while the code was up: it goes, and says so.
  const ultima = card?.today[0];
  const clave = ultima === undefined ? null : lineaDe(ultima).clave;
  const antes = useRef(clave);
  useEffect(() => {
    if (conCodigo && antes.current !== clave && clave !== null) {
      setConCodigo(false);
      setListo(true);
    }
    antes.current = clave;
  }, [clave, conCodigo, setConCodigo]);
  useEffect(() => {
    if (!listo) return undefined;
    const quitar = setTimeout(() => setListo(false), LISTO_MS);
    return () => clearTimeout(quitar);
  }, [listo]);

  const cambiar = () => {
    if (viva) setConCodigo(!conCodigo);
  };
  useTeclas((key) => {
    if (key !== ' ') return false;
    cambiar();
    return true;
  });

  const tomados = reservas === undefined ? null : tomadosDe(reservas);
  const platillos = ofertasDeHoy(listings, ahora)
    .filter((oferta) => listingState(oferta, ahora) === 'oferta')
    .flatMap((oferta) => oferta.lines.map((line, i) => ({ clave: claveDePlato(oferta.id, i + 1), line })))
    .filter(({ clave: una, line }) => (tomados?.get(una) ?? 0) < line.count);

  const grande = Math.max(34, Math.min(64, width / 20));
  const T = ES.clientes;
  const deLado = height < width;
  const nombre = <Text style={{ fontSize: SIZE.titleSize, fontWeight: '700', color: CLARO }}>{kitchen.displayName}</Text>;
  const titulo = { fontSize: grande, lineHeight: grande * 1.12, ...TITULO, color: CLARO } as const;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={conCodigo ? T.quitar : T.mostrar}
      disabled={!viva}
      onPress={cambiar}
      style={{
        flex: 1,
        flexDirection: deLado ? 'row' : 'column',
        alignItems: 'center',
        gap: SIZE.space * 4,
        padding: SIZE.space * 4,
        backgroundColor: HUES[colorOf(page, kitchen.giroPrincipal)],
      }}
    >
      {conCodigo && terms !== null ? (
        <>
          <View style={{ flex: 1, gap: SIZE.space * 1.5 }}>
            {nombre}
            <Text style={titulo}>{T.escanealo}</Text>
            <Text style={{ fontSize: SIZE.titleSize, lineHeight: 30, color: CLARO }}>{ES.cartel.junta(terms.stamps, enFrase(terms.reward))}</Text>
          </View>
          <CodigoParaSellar llave={llave} lado={Math.min(420, Math.round(height * 0.55))} />
        </>
      ) : (
        <>
          <View style={{ flex: 1, alignSelf: 'stretch', justifyContent: 'center', gap: SIZE.space * 1.5 }}>
            {nombre}
            <Text style={titulo}>{listo ? T.yaTienes : platillos.length === 0 ? T.nada : T.hoyHay}</Text>
            {!listo &&
              platillos.slice(0, 6).map(({ clave: una, line }) => (
                <View key={una} style={{ flexDirection: 'row', alignItems: 'baseline', gap: SIZE.space, paddingBottom: SIZE.space, borderBottomWidth: 1, borderBottomColor: 'rgba(255, 255, 255, 0.35)' }}>
                  <Text style={{ flex: 1, fontSize: grande / 2, fontWeight: '600', color: CLARO }}>{line.name}</Text>
                  <Text style={{ fontSize: grande / 2, fontWeight: '800', color: CLARO }}>{formatMXN(line.priceCentavos)}</Text>
                </View>
              ))}
          </View>
          {viva && terms !== null ? (
            <View style={{ width: Math.min(460, width * 0.36), gap: SIZE.space }}>
              <View style={{ borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.45)' }}>
                <TarjetaDeLealtad
                  cocinaId={kitchen.id}
                  nombre={kitchen.displayName}
                  color={colorOf(page, kitchen.giroPrincipal)}
                  logo={page.logo}
                  sellos={0}
                  de={terms.stamps}
                  premio={terms.reward}
                  dias={terms.expiry_days ?? 0}
                  desdePrimero={terms.from_first}
                  condicion={terms.conditions}
                />
              </View>
              <Text style={{ fontSize: SIZE.titleSize, fontWeight: '700', textAlign: 'center', color: CLARO }}>{T.pideTuSello}</Text>
            </View>
          ) : null}
        </>
      )}
    </Pressable>
  );
}
