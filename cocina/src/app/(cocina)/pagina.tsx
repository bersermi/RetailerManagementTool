import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Keyboard, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NINGUNA, newPicturePath, type Forma, type Foto } from '@/api/fotos';
import { useKitchen, useKitchenGiros, useMenu, usePage, usePlatillos, useSavePage } from '@/api/hooks';
import { giroLabel, type Kitchen } from '@/api/kitchen';
import { SENTENCE_MAX, checkPage, defaultsFor, draftOf, pageWith, type Page, type PageDraft } from '@/api/pagina';
import { masCercano, type Fondo, type Lugar } from '@/api/logo';
import { abrirLogo, colocarLogo, elegirFoto, fotoSoltada, logoSoltado, tomarFoto, type LogoAbierto } from '@/lib/foto';
import { newId } from '@/lib/ids';
import { useAhora } from '@/lib/useAhora';
import { ES } from '@/strings';
import { HUES } from '@/theme/colores';
import { ESQUINA } from '@/theme/density';
import { PALETTE, SIZE } from '@/theme/palette';
import { useAncha } from '@/theme/useAncha';
import { MEDIA_HOJA } from '@/theme/ventanaAncha';
import { Text } from '@/ui/Texto';
import { actualizadoTexto } from '@/vecinos/menu';
import { Banda } from '@/ui/Banda';
import { BotonLleno } from '@/ui/BotonLleno';
import { Campo } from '@/ui/Campo';
import { CampoFoto } from '@/ui/CampoFoto';
import { Colores } from '@/ui/Colores';
import { DosLados } from '@/ui/DosLados';
import { Dibujo } from '@/ui/Dibujo';
import { Fila } from '@/ui/Fila';
import { Formulario } from '@/ui/Formulario';
import { Grupo } from '@/ui/Grupo';
import { HojaLogo } from '@/ui/HojaLogo';
import { Iniciales } from '@/ui/Iniciales';
import { volverAMiCocina } from '@/ui/PantallaDeAjustes';
import { Portada } from '@/ui/Portada';

// ============================================================================
// *TU PÁGINA EN ITACATE*. Plan task `10.5-ii` — proposal B, the owner's ruling of
// 2026-11-01 (https://claude.ai/artifact/EaiMkYqn2skPXn7MiKeULu), on `0076`.
//
// ⚠️ THE DRAWING'S ONE SCREEN, IN ITS ORDER: *Así te ven tus vecinos* — the page's
// head, live as she changes each part (`@/ui/Portada`) — then *Foto de portada*
// (*Tomar foto*, *Elegir*), *Tu color* (six), *Una frase sobre tu cocina* with its
// count, and the hint about a home's front above *Guardar*. Two parts the drawing
// did not draw sit after the sentence: her logo (proposal B's *"her logo if she
// has one"*) and her Google Maps link (his Google ruling of the same night).
// EVERY PART IS OPTIONAL and every empty one shows its default, so she can leave.
//
// ⚠️ NOTHING IS SENT UNTIL *GUARDAR*, AND THEN ONLY WHAT CHANGED (`useSavePage`):
// the pictures she took go up first, then `set_kitchen_page` gets the changed
// fields. A picture's path is made when it is taken, so a retry after *Sin
// conexión* re-sends the same one. The form is opened once her page has been
// read, so it starts from what is saved.
//
// ⚠️ CARD 75: *TU MENÚ* IS A ROW HERE AND A SCREEN OF ITS OWN (`/menu`), saved apart from this form's
// *Guardar* — drawn while Wera offers menus, absent otherwise and while that is not known.
//
// ⚠️ THE CAMERA AND THE GALLERY ARE `@/lib/foto`'s, which cuts each picture to its
// shape — the cover 16:9, the logo square — and strips where it was taken.
// ============================================================================
export default function TuPagina() {
  const kitchen = useKitchen();
  const page = usePage(kitchen?.id ?? null);
  const giros = useKitchenGiros();

  if (kitchen === null || page.data === undefined) {
    return (
      <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
        <Banda titulo={ES.pagina.titulo} volver={{ label: ES.pagina.volver, onPress: () => volverAMiCocina() }} />
        <View style={{ padding: SIZE.space * 2, gap: SIZE.space }}>
          {page.isError ? (
            <>
              <Text style={{ fontSize: SIZE.bodySize, color: PALETTE.tinta }}>{ES.cocina.sinLeer}</Text>
              <BotonLleno label={ES.cocina.otraVez} busy={page.isFetching} onPress={() => void page.refetch()} />
            </>
          ) : (
            <ActivityIndicator color={PALETTE.accion} />
          )}
        </View>
      </View>
    );
  }
  return <Form kitchen={kitchen} saved={page.data} giroNombre={giroLabel(giros.data, kitchen.giroPrincipal)} />;
}

type Slot = 'cover' | 'logo';

function Form({ kitchen, saved, giroNombre }: { kitchen: Kitchen; saved: Page; giroNombre: string | null }) {
  const ancha = useAncha();
  const insets = useSafeAreaInsets();
  const { save, busy } = useSavePage(kitchen.id);
  const { menu, ofrecido } = useMenu(kitchen.id);
  const platillos = usePlatillos(kitchen.id).data;
  const ahora = useAhora(60_000);
  const [draft, setDraft] = useState<PageDraft>(() => draftOf(saved));
  const [problem, setProblem] = useState<string | null>(null);
  const [notas, setNotas] = useState<Record<Slot, string | null>>({ cover: null, logo: null });
  const [abierta, setAbierta] = useState(false);
  // Card wera-mx/pendientes#21: the picture she chose for her logo, and where she last left it.
  const [logo, setLogo] = useState<{ readonly abierto: LogoAbierto; readonly lugar: Lugar; readonly fondo: Fondo } | null>(null);
  const [acomodando, setAcomodando] = useState<LogoAbierto | null>(null);
  const still = busy || abierta;

  const defaults = defaultsFor(kitchen.giroPrincipal);
  const color = draft.color ?? defaults.color;
  const preview = pageWith(draft);

  function set(update: Partial<PageDraft>) {
    setDraft((now) => ({ ...now, ...update }));
  }

  async function foto(slot: Slot, forma: Forma, tomar: boolean) {
    if (still) return;
    setAbierta(true);
    try {
      const outcome = tomar ? await tomarFoto(forma) : await elegirFoto(forma);
      if (outcome.kind === 'tomada') {
        const nueva: Foto = { kind: 'nueva', path: newPicturePath(kitchen.id, newId()), archivos: outcome.archivos };
        set(slot === 'cover' ? { cover: nueva } : { logo: nueva });
        setNotas((now) => ({ ...now, [slot]: null }));
      } else if (outcome.kind !== 'cancelada') {
        setNotas((now) => ({ ...now, [slot]: outcome.kind === 'denegada' ? ES.foto.denegada : ES.foto.fallo }));
      }
    } finally {
      setAbierta(false);
    }
  }

  async function soltar(slot: Slot, uri: string) {
    if (still) return;
    setAbierta(true);
    let fallo = false;
    if (slot === 'logo') {
      const outcome = await logoSoltado(uri);
      if (outcome.kind === 'abierto') setAcomodando(outcome.logo);
      else fallo = true;
    } else {
      const outcome = await fotoSoltada(uri, 'portada');
      if (outcome.kind === 'tomada') set({ cover: { kind: 'nueva', path: newPicturePath(kitchen.id, newId()), archivos: outcome.archivos } });
      else fallo = true;
    }
    setNotas((now) => ({ ...now, [slot]: fallo ? ES.foto.fallo : null }));
    setAbierta(false);
  }

  async function elegirLogo(tomar: boolean) {
    if (still) return;
    setAbierta(true);
    try {
      const outcome = await abrirLogo(tomar);
      if (outcome.kind === 'abierto') {
        setNotas((now) => ({ ...now, logo: null }));
        setAcomodando(outcome.logo);
      } else if (outcome.kind !== 'cancelada') {
        setNotas((now) => ({ ...now, logo: outcome.kind === 'denegada' ? ES.foto.denegada : ES.foto.fallo }));
      }
    } finally {
      setAbierta(false);
    }
  }

  /** *Listo*: the square as she left it, a new picture each time. `false` and the sheet stays open. */
  async function ponerLogo(abierto: LogoAbierto, lugar: Lugar, fondo: Fondo): Promise<boolean> {
    const outcome = await colocarLogo(abierto, lugar, fondo);
    if (outcome.kind !== 'tomada') return false;
    set({ logo: { kind: 'nueva', path: newPicturePath(kitchen.id, newId()), archivos: outcome.archivos } });
    setLogo({ abierto, lugar, fondo });
    setAcomodando(null);
    return true;
  }

  /** Her page's colour. Her logo placed on it is made again: the stored square never keeps the one before. */
  async function ponerColor(nuevo: typeof color) {
    if (still) return;
    set({ color: nuevo });
    if (logo === null || logo.fondo.cual !== 'color' || nuevo === color) return;
    setAbierta(true);
    try {
      const puesto = await ponerLogo(logo.abierto, logo.lugar, { cual: 'color', hex: HUES[nuevo] });
      setNotas((now) => ({ ...now, logo: puesto ? null : ES.pagina.acomodar.fallo }));
      if (!puesto) set({ color });
    } finally {
      setAbierta(false);
    }
  }

  // The nearest of the six to her logo's own colour: said, never set for her.
  const suyo = draft.logo.kind === 'nueva' && logo !== null ? logo.abierto.muestra.color : null;
  const sugerido = suyo === null ? null : masCercano(suyo, HUES);

  async function guardar() {
    if (still) return;
    Keyboard.dismiss();
    const issue = checkPage(draft);
    if (issue !== null) return setProblem(ES.pagina.errores[issue]);
    const answer = await save({ kitchenId: kitchen.id, saved, draft });
    setProblem(answer);
    if (answer === null) volverAMiCocina();
  }

  const label = { fontSize: SIZE.smallSize, fontWeight: '600', color: PALETTE.tintaApagada } as const;
  const quiet = { fontSize: SIZE.smallSize, color: PALETTE.tintaApagada } as const;

  const vista = (
    <>
      <Text style={label}>{ES.pagina.asiTeVen}</Text>
      <Portada
        nombre={kitchen.displayName}
        giro={kitchen.giroPrincipal}
        giroNombre={giroNombre}
        color={color}
        frase={preview.sentence}
        enlace={preview.mapsLink}
        cover={draft.cover}
        logo={draft.logo}
      />
    </>
  );
  const suMenu =
    platillos?.seOfrecen === true ? (
      <Grupo>
        <Fila
          icono="book-open-variant"
          titulo={ES.tuMenu.titulo}
          detalle={platillos.platillos.length === 0 ? ES.platillos.sinPlatillos : ES.platillos.cuantos(platillos.platillos.length)}
          onPress={() => router.push('/platillos')}
        />
      </Grupo>
    ) : ofrecido && (
      <Grupo>
        <Fila
          icono="book-open-variant"
          titulo={ES.tuMenu.titulo}
          detalle={menu.data == null ? ES.tuMenu.sinMenu : actualizadoTexto(menu.data.dia, ahora)}
          onPress={() => router.push('/menu')}
        />
      </Grupo>
    );
  const portada = (
    <CampoFoto
      label={ES.pagina.portada}
      forma="portada"
      foto={draft.cover}
      defecto={<Dibujo dibujo={defaults.dibujo} color={color} modo="portada" />}
      nota={notas.cover}
      busy={still}
      onTomar={() => void foto('cover', 'portada', true)}
      onElegir={() => void foto('cover', 'portada', false)}
      onQuitar={() => set({ cover: NINGUNA })}
      onSoltar={(uri) => void soltar('cover', uri)}
    />
  );
  const colores = (
    <>
      <Text style={label}>{ES.pagina.color}</Text>
      <Colores chosen={color} onChoose={(chosen) => void ponerColor(chosen)} disabled={still} />
    </>
  );
  const frase = (
    <>
      {/* ⚠️ It wraps, so the whole sentence is in sight (one line scrolled sideways on
          the emulator); Return only closes the keyboard — the sentence is one line. */}
      <Campo
        label={ES.pagina.frase}
        value={draft.sentence}
        onChangeText={(sentence) => set({ sentence })}
        placeholder={ES.pagina.fraseEjemplo}
        maxLength={SENTENCE_MAX}
        autoCapitalize="sentences"
        multiline
        submitBehavior="blurAndSubmit"
        editable={!busy}
      />
      <Text style={[quiet, { textAlign: 'right', marginTop: -SIZE.rowGap }]}>
        {ES.pagina.cuenta(draft.sentence.length, SENTENCE_MAX)}
      </Text>
    </>
  );
  const suLogo = (
    <>
      <CampoFoto
        label={ES.pagina.logo}
        forma="logo"
        foto={draft.logo}
        defecto={<Iniciales nombre={kitchen.displayName} color={color} size={64} />}
        nota={notas.logo ?? (draft.logo.kind === 'ninguna' ? ES.pagina.sinLogo : null)}
        busy={still}
        onTomar={() => void elegirLogo(true)}
        onElegir={() => void elegirLogo(false)}
        onQuitar={() => {
          set({ logo: NINGUNA });
          setLogo(null);
        }}
        onSoltar={(uri) => void soltar('logo', uri)}
        onAcomodar={draft.logo.kind === 'nueva' && logo !== null ? () => setAcomodando(logo.abierto) : undefined}
      />
      {sugerido !== null && sugerido !== color && (
        <View style={{ gap: SIZE.rowGap / 2 }}>
          <Text style={quiet}>{ES.pagina.acomodar.vaCon(ES.pagina.colores[sugerido])}</Text>
          <BotonLleno label={ES.pagina.acomodar.usarColor} busy={still} onPress={() => void ponerColor(sugerido)} />
        </View>
      )}
    </>
  );
  const enlace = (
    <>
      <Campo
        label={ES.pagina.enlace}
        value={draft.mapsLink}
        onChangeText={(mapsLink) => set({ mapsLink })}
        placeholder={ES.pagina.enlaceEjemplo}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        editable={!busy}
      />
      <Text style={[quiet, { marginTop: -SIZE.rowGap / 2 }]}>{ES.pagina.enlaceComo}</Text>
    </>
  );
  const aviso = <Text style={[quiet, { marginTop: SIZE.rowGap }]}>{ES.pagina.aviso}</Text>;
  const fallo = problem !== null && (
    <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.error }}>{problem}</Text>
  );
  const guardarla = <BotonLleno variante="principal" label={ES.pagina.guardar} busy={busy} onPress={() => void guardar()} />;

  return (
    <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
      <Banda
        titulo={ES.pagina.titulo}
        antetitulo={kitchen.displayName}
        volver={{ label: ES.pagina.volver, onPress: () => !busy && volverAMiCocina() }}
        accion={guardarla}
      />
      {ancha ? (
        <DosLados
          izquierda={
            <>
              {fallo}
              <View style={{ gap: SIZE.space, padding: SIZE.space * 1.5, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
                {frase}
                {colores}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.space * 1.5 }}>
                  <View style={{ flexGrow: 1, flexBasis: MEDIA_HOJA + SIZE.space * 3 }}>{portada}</View>
                  <View style={{ flexGrow: 1, flexBasis: MEDIA_HOJA + SIZE.space * 3, gap: SIZE.rowGap }}>{suLogo}</View>
                </View>
                {enlace}
              </View>
              {suMenu}
            </>
          }
          derecha={
            <>
              {vista}
              <BotonLleno variante="discreto" icon="eye-outline" label={ES.vista.verComoLaVen} onPress={() => router.push('/como-la-ven')} />
              {aviso}
            </>
          }
        />
      ) : (
        <Formulario
          contentContainerStyle={{
            paddingHorizontal: SIZE.space * 2,
            paddingTop: SIZE.space * 2,
            paddingBottom: SIZE.space * 2 + insets.bottom,
            gap: SIZE.space,
          }}
        >
          {vista}
          {suMenu}
          {portada}
          {colores}
          {frase}
          {suLogo}
          {enlace}
          {aviso}
          {fallo}
          {guardarla}
        </Formulario>
      )}
      {acomodando !== null && (
        <HojaLogo
          logo={acomodando}
          tuColor={HUES[color]}
          lugar={logo?.abierto === acomodando ? logo.lugar : null}
          fondo={logo?.abierto === acomodando ? logo.fondo.cual : null}
          onListo={(lugar, fondo) => ponerLogo(acomodando, lugar, fondo)}
          onCerrar={() => setAcomodando(null)}
        />
      )}
    </View>
  );
}
