import { useState, type ReactNode } from 'react';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';

import { parsePesos } from '@/api/listing';
import { LIMITES } from '@/api/platillos';
import {
  cuantasSeEligen,
  siCuesta,
  tamanoDe,
  type Borrador,
  type Falta,
  type GrupoLeido,
  type PlatilloListo,
  type RenglonLeido,
} from '@/lib/traerMenu';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { PALETTE, SIZE } from '@/theme/palette';
import { useLetraGrande } from '@/theme/useLetraGrande';
import { Campo } from '@/ui/Campo';
import { Casilla } from '@/ui/Casilla';
import { precioDeMenu } from '@/vecinos/menu';

// ============================================================================
// THE PIECES OF *TU MENÚ ESCRITO*. Card 128. A CARD PER DOUBT, which never moves while she answers: her
// answer is the button left pressed, so any of them is taken back by pressing another. A ROW PER DISH, as it
// will be saved, opened by a tap to correct it. The rules are `@/lib/traerMenu`'s.
// ============================================================================

const W = ES.traerMenu;
const quieto = { fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada } as const;

/** What she typed as she will read it: `$45`, or her own words while it is no amount. */
export function precioLeido(precio: string): string {
  const centavos = parsePesos(precio);
  return centavos === null ? precio : precioDeMenu(centavos);
}

function tamanosEnPalabras({ tamanos }: PlatilloListo): string {
  return tamanos.map((t) => `${t.nombre} ${precioLeido(t.precio)}`).join(' · ');
}

function Hoja({ children }: { children: ReactNode }) {
  return <View style={{ backgroundColor: PALETTE.superficie, borderRadius: ESQUINA.hoja, padding: SIZE.space, gap: SIZE.space }}>{children}</View>;
}

function Opcion({ label, elegida, onPress, editable }: { label: string; elegida: boolean; onPress: () => void; editable: boolean }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked: elegida, disabled: !editable }}
      aria-checked={elegida}
      disabled={!editable}
      onPress={onPress}
      style={{
        minHeight: SIZE.tapTarget,
        justifyContent: 'center',
        paddingHorizontal: SIZE.space,
        paddingVertical: SIZE.rowGap / 2,
        borderRadius: ESQUINA.boton,
        borderWidth: elegida ? 2 : 1,
        borderColor: elegida ? PALETTE.accion : PALETTE.linea,
        backgroundColor: elegida ? PALETTE.accionSuave : PALETTE.superficie,
        opacity: editable ? 1 : 0.6,
      }}
    >
      <Text style={{ fontSize: SIZE.bodySize, fontWeight: elegida ? '700' : '600', color: elegida ? PALETTE.accion : PALETTE.tinta }}>{label}</Text>
    </Pressable>
  );
}

function Opciones({ children }: { children: ReactNode }) {
  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap }}>
      {children}
    </View>
  );
}

function Marca({ children, lista }: { children: string; lista: boolean }) {
  return (
    <View style={{ alignSelf: 'flex-start', paddingHorizontal: SIZE.rowGap, paddingVertical: 2, borderRadius: ESQUINA.chip, backgroundColor: lista ? PALETTE.accionSuave : PALETTE.marcaSuave }}>
      <Text style={{ fontSize: SIZE.smallSize, fontWeight: '700', color: lista ? PALETTE.accion : PALETTE.marca }}>{children}</Text>
    </View>
  );
}

/** Beside each other while both fit; with the largest letters, one under the other. */
function NombreYPrecio({ children }: { children: readonly [ReactNode, ReactNode] }) {
  const letra = Math.max(1, useWindowDimensions().fontScale);
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.space }}>
      <View style={{ flexGrow: 3, flexShrink: 1, flexBasis: 160 * letra }}>{children[0]}</View>
      <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 90 * letra }}>{children[1]}</View>
    </View>
  );
}

type Cambio = Partial<Omit<RenglonLeido, 'clave' | 'seccion'>>;

/** One line the reader was not sure of. */
export function DudaDeRenglon({
  borrador,
  uno,
  platillo,
  responde,
  editable,
  padId,
  onCambio,
  onBorrador,
}: {
  borrador: Borrador;
  uno: RenglonLeido;
  /** The dish it is now, if it is one: with sizes joined to it, it asks for no price. */
  platillo: PlatilloListo | null;
  /** Is it answered? */
  responde: boolean;
  editable: boolean;
  padId: string;
  onCambio: (parte: Cambio) => void;
  onBorrador: (borrador: Borrador) => void;
}) {
  const grande = useLetraGrande();
  const duda = uno.duda === 'pareceTamano' || uno.duda === 'pareceExtra' || uno.duda === 'precioNoClaro' || uno.duda === 'pareceAviso' ? uno.duda : 'sinPrecio';
  const de = tamanoDe(borrador, uno.clave);
  // A line with no price of its own is answered by writing one.
  const [faltaba] = useState(uno.duda === 'sinPrecio' || uno.duda === 'precioNoClaro' || uno.precio === '');
  // *Pambazo 45* is a yes or a no before it is a form.
  const dijoSi = uno.pregunta !== null && uno.estado === 'listo' && uno.precio === uno.pregunta.precio;
  const [otro, setOtro] = useState(uno.pregunta === null || (uno.precio !== '' && !dijoSi));
  const conTamanos = platillo !== null && platillo.tamanos.length > 0;
  const pide = faltaba && otro && uno.estado !== 'fuera' && !conTamanos;
  return (
    <Hoja>
      <Marca lista={responde}>{W.pregunta[duda]}</Marca>
      {!pide && (
        <View style={{ flexDirection: grande ? 'column' : 'row', gap: grande ? 0 : SIZE.space }}>
          <Text style={{ flex: grande ? undefined : 1, fontSize: SIZE.bodySize, fontWeight: '700', color: PALETTE.tinta }}>{uno.nombre}</Text>
          {uno.precio !== '' && !conTamanos && <Text style={{ fontSize: SIZE.bodySize, fontWeight: '700', color: PALETTE.tinta }}>{precioLeido(uno.precio)}</Text>}
        </View>
      )}
      {conTamanos && <Text style={{ fontSize: SIZE.bodySize, color: PALETTE.tinta }}>{tamanosEnPalabras(platillo)}</Text>}
      {pide && (
        <NombreYPrecio>
          <Campo label={W.nombre} value={uno.nombre} onChangeText={(nombre) => onCambio({ nombre })} autoCapitalize="sentences" editable={editable} />
          <Campo
            label={W.precio}
            value={uno.precio}
            onChangeText={(precio) => onCambio({ precio, estado: precio.trim() === '' ? 'pendiente' : 'listo' })}
            placeholder={W.precioEjemplo}
            keyboardType="decimal-pad"
            inputAccessoryViewID={padId}
            editable={editable}
          />
        </NombreYPrecio>
      )}
      <Opciones>
        {uno.pregunta !== null && (
          <>
            <Opcion
              label={W.siCuesta(precioLeido(uno.pregunta.precio))}
              elegida={dijoSi}
              onPress={() => {
                setOtro(false);
                onBorrador(siCuesta(borrador, uno.clave));
              }}
              editable={editable}
            />
            <Opcion
              label={W.otroPrecio}
              elegida={otro && uno.estado !== 'fuera'}
              onPress={() => {
                setOtro(true);
                onCambio({ nombre: uno.pregunta?.nombre ?? uno.nombre, precio: '', estado: 'pendiente' });
              }}
              editable={editable}
            />
          </>
        )}
        {uno.duda === 'pareceTamano' && de !== null && <Opcion label={W.esTamanoDe(de)} elegida={uno.estado === 'tamano'} onPress={() => onCambio({ estado: 'tamano' })} editable={editable} />}
        {uno.duda === 'pareceExtra' && <Opcion label={W.seAgrega} elegida={uno.estado === 'extra'} onPress={() => onCambio({ estado: 'extra' })} editable={editable} />}
        {!faltaba && <Opcion label={W.siEs} elegida={uno.estado === 'listo'} onPress={() => onCambio({ estado: 'listo' })} editable={editable} />}
        <Opcion
          label={W.noGuardar}
          elegida={uno.estado === 'fuera'}
          onPress={() => onCambio({ estado: uno.estado !== 'fuera' ? 'fuera' : faltaba && uno.precio !== '' ? 'listo' : 'pendiente' })}
          editable={editable}
        />
      </Opciones>
    </Hoja>
  );
}

/** Which dishes: those of its own part of the menu first, the rest a tap away. */
function EnCuales({
  platillos,
  seccion,
  para,
  onPara,
  editable,
}: {
  platillos: readonly PlatilloListo[];
  seccion: number;
  para: readonly string[];
  onPara: (para: readonly string[]) => void;
  editable: boolean;
}) {
  const suyos = platillos.filter((p) => p.seccion === seccion || para.includes(p.clave));
  const [todos, setTodos] = useState(false);
  const lista = todos || suyos.length === 0 ? platillos : suyos;
  const completos = lista.length > 0 && lista.every((p) => para.includes(p.clave));
  return (
    <View>
      <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.tinta }}>{W.enCuales}</Text>
      {lista.length > 2 && (
        <Casilla label={W.todos} ticked={completos} onToggle={() => onPara(completos ? [] : lista.map((p) => p.clave))} disabled={!editable}>
          <Text style={{ flex: 1, fontSize: SIZE.bodySize, fontWeight: '700', color: PALETTE.tinta }}>{W.todos}</Text>
        </Casilla>
      )}
      {lista.map((p) => (
        <Casilla
          key={p.clave}
          label={p.nombre}
          ticked={para.includes(p.clave)}
          onToggle={() => onPara(para.includes(p.clave) ? para.filter((c) => c !== p.clave) : [...para, p.clave])}
          disabled={!editable}
        >
          <Text style={{ flex: 1, fontSize: SIZE.bodySize, color: PALETTE.tinta }}>{p.nombre}</Text>
        </Casilla>
      ))}
      {lista.length < platillos.length && (
        <Pressable accessibilityRole="button" onPress={() => setTodos(true)} style={{ minHeight: SIZE.tapTarget, justifyContent: 'center' }}>
          <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.accion }}>{W.verTodos}</Text>
        </Pressable>
      )}
    </View>
  );
}

/** A list of hers: chosen from, or brought whole. */
export function DudaDeGrupo({
  uno,
  responde,
  platillos,
  editable,
  onCambio,
}: {
  uno: GrupoLeido;
  responde: boolean;
  platillos: readonly PlatilloListo[];
  editable: boolean;
  onCambio: (parte: Partial<Pick<GrupoLeido, 'para' | 'modo'>>) => void;
}) {
  const { minimo, maximo } = cuantasSeEligen(uno.titulo);
  return (
    <Hoja>
      <Marca lista={responde}>{W.seElige}</Marca>
      <View style={{ gap: SIZE.rowGap / 2 }}>
        <Text style={{ fontSize: SIZE.bodySize, fontWeight: '700', color: PALETTE.tinta }}>{uno.titulo}</Text>
        <Text style={quieto}>{uno.opciones.join(' · ')}</Text>
      </View>
      <Opciones>
        <Opcion label={W.eligen(minimo, maximo)} elegida={uno.modo === 'elige'} onPress={() => onCambio({ modo: 'elige' })} editable={editable} />
        <Opcion label={W.loTrae} elegida={uno.modo === 'trae'} onPress={() => onCambio({ modo: 'trae' })} editable={editable} />
        <Opcion label={W.noGuardar} elegida={uno.modo === 'fuera'} onPress={() => onCambio({ modo: 'fuera' })} editable={editable} />
      </Opciones>
      {(uno.modo === 'elige' || uno.modo === 'trae') && (
        <EnCuales platillos={platillos} seccion={uno.seccion} para={uno.para} onPara={(para) => onCambio({ para })} editable={editable} />
      )}
    </Hoja>
  );
}

/** What adds to a dish, in one part of her menu. */
export function DudaDeExtras({
  seccion,
  extras,
  para,
  responde,
  platillos,
  editable,
  onPara,
}: {
  seccion: number;
  extras: readonly RenglonLeido[];
  para: readonly string[];
  responde: boolean;
  platillos: readonly PlatilloListo[];
  editable: boolean;
  onPara: (para: readonly string[]) => void;
}) {
  return (
    <Hoja>
      <Marca lista={responde}>{W.extras}</Marca>
      <Text style={{ fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta }}>{extras.map((e) => `${e.nombre} ${precioLeido(e.precio)}`).join(' · ')}</Text>
      <EnCuales platillos={platillos} seccion={seccion} para={para} onPara={onPara} editable={editable} />
    </Hoja>
  );
}

function faltaEnPalabras(falta: Falta): string {
  switch (falta) {
    case 'nombreLargo':
      return W.falta.nombreLargo(LIMITES.nombre);
    case 'descripcionLarga':
      return W.falta.descripcionLarga(LIMITES.descripcion);
    case 'tamanoLargo':
      return W.falta.tamanoLargo(LIMITES.tamano);
    case 'muchosTamanos':
      return W.falta.muchosTamanos(LIMITES.tamanosPorPlatillo);
    default:
      return W.falta[falta];
  }
}

/** A dish as it will be saved; a tap opens it. */
export function FilaDePlatillo({
  platillo,
  uno,
  yaEsta,
  editable,
  padId,
  onCambio,
}: {
  platillo: PlatilloListo;
  /** The line it came from; `null` when nothing of it is corrected here. */
  uno: RenglonLeido | null;
  yaEsta: boolean;
  editable: boolean;
  padId: string;
  onCambio: (parte: Cambio) => void;
}) {
  const grande = useLetraGrande();
  const [abierta, setAbierta] = useState(false);
  const { nombre, descripcion, precio, tamanos, falta } = platillo;
  const conTamanos = tamanos.length > 0;
  const pie = yaEsta ? W.yaEsta : falta !== null ? faltaEnPalabras(falta) : null;
  if (abierta && uno !== null && !yaEsta) {
    const deTamano = (i: number, parte: { nombre?: string; precio?: string }) => onCambio({ tamanos: uno.tamanos.map((t, j) => (i === j ? { ...t, ...parte } : t)) });
    return (
      <Hoja>
        <Campo label={W.nombre} value={uno.nombre} onChangeText={(texto) => onCambio({ nombre: texto })} autoCapitalize="sentences" editable={editable} />
        <Campo label={W.trae} value={uno.descripcion} onChangeText={(texto) => onCambio({ descripcion: texto })} autoCapitalize="sentences" editable={editable} />
        {conTamanos ? (
          uno.tamanos.map((t, i) => (
            <Campo key={i} label={W.precioDe(t.nombre)} value={t.precio} onChangeText={(texto) => deTamano(i, { precio: texto })} keyboardType="decimal-pad" inputAccessoryViewID={padId} editable={editable} />
          ))
        ) : (
          <Campo label={W.precio} value={uno.precio} onChangeText={(texto) => onCambio({ precio: texto })} placeholder={W.precioEjemplo} keyboardType="decimal-pad" inputAccessoryViewID={padId} editable={editable} />
        )}
        {falta !== null && <Text style={{ fontSize: SIZE.smallSize, fontWeight: '600', color: PALETTE.error }}>{faltaEnPalabras(falta)}</Text>}
        <Opciones>
          <Opcion label={W.listo} elegida onPress={() => setAbierta(false)} editable={editable} />
          <Opcion
            label={W.noGuardar}
            elegida={false}
            onPress={() => {
              setAbierta(false);
              onCambio({ estado: 'fuera' });
            }}
            editable={editable}
          />
        </Opciones>
      </Hoja>
    );
  }
  return (
    <View style={{ backgroundColor: PALETTE.superficie, borderRadius: ESQUINA.hoja, paddingHorizontal: SIZE.space }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={uno !== null && !yaEsta ? W.cambiar(nombre) : nombre}
        accessibilityState={{ disabled: uno === null || yaEsta || !editable }}
        disabled={uno === null || yaEsta || !editable}
        onPress={() => setAbierta(true)}
        style={{ minHeight: SIZE.tapTarget, justifyContent: 'center', paddingVertical: SIZE.rowGap, gap: 2, opacity: yaEsta ? 0.7 : 1 }}
      >
        <View style={{ flexDirection: grande ? 'column' : 'row', gap: grande ? 0 : SIZE.space }}>
          <Text style={{ flex: grande ? undefined : 1, fontSize: SIZE.bodySize, fontWeight: '700', color: PALETTE.tinta }}>{nombre}</Text>
          {!conTamanos && <Text style={{ fontSize: SIZE.bodySize, fontWeight: '700', color: PALETTE.tinta }}>{precioLeido(precio)}</Text>}
        </View>
        {conTamanos && <Text style={{ fontSize: SIZE.bodySize, color: PALETTE.tinta }}>{tamanosEnPalabras(platillo)}</Text>}
        {descripcion !== '' && <Text style={quieto}>{descripcion}</Text>}
        {pie !== null && <Text style={{ fontSize: SIZE.smallSize, fontWeight: '600', color: yaEsta ? PALETTE.accion : PALETTE.marca }}>{pie}</Text>}
      </Pressable>
      {uno !== null && !yaEsta && uno.opciones.length > 1 && (
        <Casilla label={W.eligeUno(uno.opciones.join(', '))} ticked={uno.seElige} onToggle={() => onCambio({ seElige: !uno.seElige })} disabled={!editable}>
          <Text style={{ flex: 1, fontSize: SIZE.smallSize, color: PALETTE.tinta }}>{W.eligeUno(uno.opciones.join(' · '))}</Text>
        </Casilla>
      )}
    </View>
  );
}
