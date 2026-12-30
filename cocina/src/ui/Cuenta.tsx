import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { APPS_DE_REPARTO, totalDeRenglon } from '@/api/pedidos';
import { diaConMes } from '@/format/dia';
import { formatMXN } from '@/format/mxn';
import { pideTexto } from '@/lib/pedidos';
import { SIN_DECIR, type Domicilio } from '@/lib/domicilio';
import { DIAS_ADELANTE, TIPOS_DE_VENTA, aCuantosDias, diasParaElegir, elDiaALas, esDeLejos, type Carro, type ComoVa, type Cuentas } from '@/lib/vender';
import { CUARTOS, HORAS, clockOf } from '@/lib/ventana';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { PALETTE, SIZE } from '@/theme/palette';
import { useLetraGrande } from '@/theme/useLetraGrande';
import { BotonLleno } from '@/ui/BotonLleno';
import { Campo } from '@/ui/Campo';
import { Cifra } from '@/ui/Cifra';
import { Cuantos } from '@/ui/ElegirPlatillo';
import { EnvioDelPedido } from '@/ui/EnvioDelPedido';
import { Ficha } from '@/ui/Ficha';
import { FilaDeRueda } from '@/ui/FilaDeRueda';
import { HojaRueda } from '@/ui/HojaRueda';
import { Enlace, type Marco } from '@/ui/Paso';
import { Rueda, Ruedas } from '@/ui/Rueda';
import { Text } from '@/ui/Texto';

// ============================================================================
// THE ACCOUNT: what goes in the order, how it goes, and its two ends, charged now or left to charge. Cards 140 and 141 of
// the board. ⚠️ BY TELEPHONE, ORDERING IT IS THE BUTTON THAT STANDS OUT: who calls pays when they come.
// ⚠️ BY A DELIVERY'S APP THERE IS NOTHING TO CHARGE: the app took the money, and noting it is its one button (card E2-12).
// `HojaHora` is the screen's last child, never the account's (`@/ui/HojaRueda`).
// NO CHECK CAN SEE THIS (ADR-035 §2.11).
// ============================================================================

export function horaDe(paraLas: Date | null, ahora: Date): string {
  if (paraLas === null) return ES.vender.loAntesPosible;
  const dias = aCuantosDias(paraLas, ahora);
  return dias === 0 ? clockOf(paraLas) : dias === 1 ? ES.vender.manana(clockOf(paraLas)) : ES.vender.otroDia(diaConMes(paraLas), clockOf(paraLas));
}

export function Cuenta({
  carro,
  como,
  cuentas,
  ahora,
  onSumar,
  onCambiar,
  onComo,
  onHora,
  onVaciar,
  onCobrar,
  onAnotar,
  onDescuento,
  alPedido,
  enMesa = false,
  lleva = null,
  onAtras,
  marco,
}: {
  carro: Carro;
  como: ComoVa;
  /** What it comes to, its promotion and its discount taken. */
  cuentas: Cuentas;
  ahora: Date;
  onSumar: (id: string, cuantos: number) => void;
  onCambiar: (id: string) => void;
  onComo: (como: ComoVa) => void;
  onHora: () => void;
  onVaciar: () => void;
  onCobrar: () => void;
  onAnotar: () => void;
  /** To put one, or `null`: to take off the one there is. */
  onDescuento: (quita: boolean) => void;
  /** These go to an order already taken: how it goes was said then, and there is one way out, with its words. */
  alPedido: { readonly texto: string; readonly onPress: () => void } | null;
  /** For a table: they pay when they leave, so noting it is the button that stands out, and how it goes is known. */
  enMesa?: boolean;
  /** She delivers: how she charges for it, `undefined` while it is not read. `null`: she does not. */
  lleva?: { readonly tarifa: Domicilio | undefined } | null;
  onAtras: (() => void) | null;
  marco: Marco;
}) {
  const grande = useLetraGrande();
  const [faltaApp, setFaltaApp] = useState(false);
  const [veRaro, setVeRaro] = useState(false);
  const quieto = { fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada } as const;
  const { promo, descuento, envio, total: pagar } = cuentas;
  const rebaja = promo !== null || como.descuento !== null || envio !== null;
  const total = formatMXN(pagar);
  const comoVa = (
    <>
      {!enMesa && <View style={{ gap: SIZE.rowGap }}>
        <Text style={{ ...quieto, fontWeight: '600' }}>{ES.vender.como}</Text>
        <View accessibilityRole="radiogroup" accessibilityLabel={ES.vender.como} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap }}>
          {TIPOS_DE_VENTA.filter((t) => t !== 'domicilio' || lleva !== null || como.tipo === t).map((t) => (
            <Ficha key={t} texto={ES.vender.tipo[t]} on={como.tipo === t} disabled={false} onPress={() => onComo({ ...como, tipo: t })} />
          ))}
        </View>
      </View>}
      {envio !== null && <EnvioDelPedido tarifa={lleva?.tarifa} llevar={como.llevar ?? SIN_DECIR} envio={envio} platillos={cuentas.platillos} onLlevar={(llevar) => onComo({ ...como, llevar })} />}
      {esDeLejos(como.tipo) && <FilaDeRueda titulo={ES.vender.paraCuando} valor={horaDe(como.paraLas, ahora)} onPress={onHora} />}
      {como.tipo === 'app' && (
        <View style={{ gap: SIZE.rowGap }}>
          <View accessibilityRole="radiogroup" accessibilityLabel={ES.vender.cualApp} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap }}>
            {APPS_DE_REPARTO.map((app) => (
              <Ficha key={app} texto={ES.pedidos.canal[app]} on={como.app === app} disabled={false} onPress={() => onComo({ ...como, app })} />
            ))}
          </View>
          <Text style={quieto}>{ES.vender.appCobra}</Text>
        </View>
      )}
      <Campo label={como.tipo === 'app' ? ES.vender.nombreDeApp : ES.vender.nombre} placeholder={ES.vender.nombreEjemplo} value={como.nombre} maxLength={60} autoCapitalize="words" onChangeText={(nombre) => onComo({ ...como, nombre })} />
    </>
  );
  const cuerpo = (
    <View style={{ gap: SIZE.space * 1.5 }}>
      <View style={{ paddingHorizontal: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
        {carro.map((r, i) => {
          const pide = pideTexto(r);
          return (
            <View key={r.id} style={{ gap: SIZE.rowGap, paddingVertical: SIZE.space, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: PALETTE.linea }}>
              <Pressable
                accessibilityRole={r.platillo === null ? undefined : 'button'}
                accessibilityLabel={[r.platillo === null ? r.nombre : ES.vender.cambiarAyuda(r.nombre), pide, r.nota].filter((x) => x !== null).join('. ')}
                disabled={r.platillo === null}
                onPress={() => onCambiar(r.id)}
                style={({ pressed }) => ({ gap: 2, opacity: pressed ? 0.6 : 1 })}
              >
                <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.tinta }}>{r.nombre}</Text>
                {pide !== null && <Text style={quieto}>{pide}</Text>}
                {r.nota !== null && <Text style={{ ...quieto, color: PALETTE.tinta }}>{`«${r.nota}»`}</Text>}
              </Pressable>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: SIZE.rowGap }}>
                <Cuantos cantidad={r.cantidad} nombre={r.nombre} onMenos={() => onSumar(r.id, -1)} onMas={() => onSumar(r.id, 1)} onEscribir={(n) => onSumar(r.id, n - r.cantidad)} />
                <Text style={{ fontSize: SIZE.bodySize, fontWeight: '700', fontVariant: ['tabular-nums'], color: PALETTE.tinta }}>{formatMXN(totalDeRenglon(r))}</Text>
              </View>
            </View>
          );
        })}
        {rebaja && (
          <View style={{ gap: 4, paddingTop: SIZE.space, borderTopWidth: 1, borderTopColor: PALETTE.linea }}>
            {promo !== null && <Menos que={promo.promo.nombre} cuanto={promo.quita} />}
            {como.descuento !== null && <Menos que={ES.pedidos.descuentoLinea(como.descuento.porque)} cuanto={descuento} />}
            {envio !== null && <Mas que={ES.domicilio.enPedido.linea} cuanto={envio.costo} />}
          </View>
        )}
        <View
          accessible
          style={{
            paddingVertical: SIZE.space,
            borderTopWidth: rebaja ? 0 : 1,
            borderTopColor: PALETTE.linea,
            ...(grande ? null : { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }),
          }}
        >
          <Text style={{ fontSize: SIZE.bodySize, fontWeight: '700', color: PALETTE.tinta }}>{ES.vender.total}</Text>
          <Cifra texto={total} color={PALETTE.tinta} />
        </View>
      </View>
      {alPedido === null && cuentas.promos.length > 0 && (
        <View style={{ gap: SIZE.rowGap }}>
          <Text style={{ ...quieto, fontWeight: '600' }}>{ES.promos.cual}</Text>
          <View accessibilityRole="radiogroup" accessibilityLabel={ES.promos.cual} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap }}>
            {cuentas.promos.map((x) => (
              <Ficha key={x.promo.id} texto={ES.promos.conMonto(x.promo.nombre, formatMXN(x.quita))} on={promo?.promo.id === x.promo.id} disabled={false} onPress={() => onComo({ ...como, promo: x.promo.id })} />
            ))}
            <Ficha texto={ES.promos.ninguno} on={promo === null} disabled={false} onPress={() => onComo({ ...como, promo: null })} />
          </View>
        </View>
      )}
      {alPedido === null && comoVa}
      {alPedido === null && cuentas.sinPromo && (
        <Text accessibilityLiveRegion="polite" style={quieto}>
          {ES.promos.noEnApps}
        </Text>
      )}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: SIZE.space * 2 }}>
        {alPedido === null && <Enlace texto={como.descuento === null ? ES.pedidos.descuento : ES.pedidos.quitarDescuento} onPress={() => onDescuento(como.descuento !== null)} />}
        <Enlace apagado texto={ES.vender.vaciar} onPress={onVaciar} />
      </View>
    </View>
  );
  // ⚠️ An amount that is not one is never sent as *later*: she thinks she wrote it.
  const conEnvioBien = (hacer: () => void) => () => (envio?.raro === true ? setVeRaro(true) : hacer());
  const mal = veRaro && envio?.raro === true && (
    <Text key="mal" accessibilityLiveRegion="polite" style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.error }}>
      {ES.domicilio.falta.costoRaro}
    </Text>
  );
  const seAnota = enMesa || esDeLejos(como.tipo);
  const cobrar = <BotonLleno key="cobrar" variante={seAnota ? 'suave' : 'principal'} label={seAnota ? ES.vender.cobrarAhora : ES.vender.cobrar(total)} onPress={conEnvioBien(onCobrar)} />;
  const anotar = <BotonLleno key="anotar" variante={seAnota ? 'principal' : 'suave'} label={seAnota ? ES.vender.anotar : ES.vender.dejarPorCobrar} onPress={conEnvioBien(onAnotar)} />;
  if (alPedido !== null) {
    return marco({ titulo: ES.vender.loNuevo, cuerpo, pie: <BotonLleno variante="principal" label={alPedido.texto} onPress={alPedido.onPress} />, atras: onAtras });
  }
  if (como.tipo === 'app') {
    const pie = (
      <>
        {faltaApp && como.app === null && (
          <Text accessibilityLiveRegion="polite" style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.error }}>
            {ES.vender.faltaApp}
          </Text>
        )}
        <BotonLleno variante="principal" label={ES.vender.anotar} onPress={() => (como.app === null ? setFaltaApp(true) : onAnotar())} />
      </>
    );
    return marco({ titulo: ES.vender.cuenta, cuerpo, pie, atras: onAtras });
  }
  // A courtesy leaves nothing to charge.
  if (pagar === 0) return marco({ titulo: ES.vender.cuenta, cuerpo, pie: <>{mal}<BotonLleno variante="principal" label={ES.vender.anotar} onPress={conEnvioBien(onAnotar)} /></>, atras: onAtras });
  return marco({ titulo: ES.vender.cuenta, cuerpo, pie: seAnota ? [mal, anotar, cobrar] : [cobrar, anotar], atras: onAtras });
}

function Menos({ que, cuanto }: { que: string; cuanto: number }) {
  const letra = { fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tinta } as const;
  return (
    <View accessible style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: SIZE.space }}>
      <Text style={{ ...letra, flexShrink: 1 }}>{que}</Text>
      <Text style={{ ...letra, fontVariant: ['tabular-nums'] }}>{`−${formatMXN(cuanto)}`}</Text>
    </View>
  );
}

function Mas({ que, cuanto }: { que: string; cuanto: number | null }) {
  const letra = { fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tinta } as const;
  return (
    <View accessible style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: SIZE.space }}>
      <Text style={{ ...letra, flexShrink: 1 }}>{que}</Text>
      <Text style={{ ...letra, fontVariant: ['tabular-nums'] }}>{cuanto === null ? ES.domicilio.enPedido.porVer : formatMXN(cuanto)}</Text>
    </View>
  );
}

/** The day and the hour somebody will come for it. ⚠️ Today at an hour already past is tomorrow, and the line over the wheels says so. */
export function HojaHora({ paraLas, ahora: yaMismo, onCerrar, onListo }: { paraLas: Date | null; ahora: Date; onCerrar: () => void; onListo: (paraLas: Date | null) => void }) {
  // ⚠️ The days are counted from when it opened: one that turns while she chooses would move them all.
  const [ahora] = useState(yaMismo);
  const [dias, setDias] = useState(() => (paraLas === null ? 0 : Math.min(DIAS_ADELANTE, Math.max(0, aCuantosDias(paraLas, ahora)))));
  // It starts at the next quarter an hour from now.
  const [minuto, setMinuto] = useState(() => {
    const at = paraLas ?? new Date(ahora.getTime() + 60 * 60_000);
    return (Math.ceil((at.getHours() * 60 + at.getMinutes()) / 15) * 15) % (24 * 60);
  });
  const hora = Math.floor(minuto / 60);
  const queda = elDiaALas(dias, hora, minuto % 60, ahora);
  return (
    <HojaRueda
      titulo={ES.vender.paraCuando}
      onCerrar={onCerrar}
      onListo={() => onListo(queda)}
      vivo={{ linea: `${ES.vender.estaraListo}: ${horaDe(queda, ahora)}`, nota: null }}
      lineas={1}
      pie={{ texto: ES.vender.loAntesPosible, onPress: () => onListo(null) }}
    >
      <Ruedas
        titulos={[
          { texto: ES.vender.dia, ancho: 2.2 },
          { texto: ES.vender.hora, ancho: 1 },
          { texto: ES.vender.minutos, ancho: 1 },
        ]}
      >
        <Rueda etiqueta={ES.vender.dia} ancho={2.2} opciones={diasParaElegir(ahora).map((texto) => ({ texto }))} indice={dias} onCambio={setDias} />
        <Rueda etiqueta={ES.vender.hora} daLaVuelta opciones={HORAS.map((h) => ({ texto: String(h) }))} indice={hora} onCambio={(h) => setMinuto((m) => h * 60 + (m % 60))} />
        <Rueda
          etiqueta={ES.vender.minutos}
          opciones={CUARTOS.map((q) => ({ texto: String(q).padStart(2, '0') }))}
          indice={Math.floor((minuto % 60) / 15)}
          onCambio={(i) => setMinuto((m) => Math.floor(m / 60) * 60 + CUARTOS[i])}
        />
      </Ruedas>
    </HojaRueda>
  );
}
