import { Icono } from '@/ui/Icono';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState, type ReactNode } from 'react';
import { Image, Pressable, Share, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  useBusinessesThatGo,
  useCounterDoor,
  useCreateInvite,
  useDeleteMyAccount,
  useLocations,
  useMyDisplayName,
  useMyRole,
  usePendingRequests,
  useRoster,
  useSetMainGiro,
  useSetMemberRole,
  useSetPricesIncludeTax,
  useSetStoreAddress,
  useStoreAddress,
  useStoreAddresses,
  useSetMyDisplayName,
  useWorkspace,
} from '@/api/hooks';
import { GIROS, emblemaDe } from '@/api/emblema';
import { addressComplete, addressForm, addressLine, checkAddress, type AddressForm } from '@/api/collection';
import { confirmWords, deleteArgs, deletionFrom, namesReady, type Typed } from '@/api/account';
import { checkDisplayName, type NameIssueKey } from '@/api/displayName';
import {
  INVITABLE_ROLES,
  canInvite,
  groupedToken,
  inviteShareText,
  checkInvite,
  locationsRequired,
  resolveLocations,
  type InviteIssueKey,
  type InviteIssued,
  type LocationOption,
} from '@/api/invites';
import { groupedCode, shareText, type Role, type RosterEntry } from '@/api/members';
import { useAuth } from '@/auth/AuthProvider';
import { AVISO_URL } from '@/auth/aviso';
import { formatExpiry } from '@/format/date';
import { canRead } from '@/api/pilot';
import { PILOT_BUILD } from '@/lib/pilotFlag';
import { EN_NAVEGADOR } from '@/lib/navegador';
import { AbrirComputadora, Computadoras } from '@/mostrador/Computadoras';
import { Lecturas } from '@/pilot/Lecturas';
import { DIBUJOS } from '@/marca/dibujos';
import { useBackStaysHere } from '@/navigation/salida';
import { useOnline } from '@/offline/useOnline';
import { ES } from '@/strings';
import { DENSITIES, DENSITY_MODES, ESQUINA, LETRA_ENORME, LETRA_MAX, esLetraEnorme, letraHasta } from '@/theme/density';
import { useDensity } from '@/theme/DensityProvider';
import { PALETTE } from '@/theme/palette';
import { letraTitulo, TITULO } from '@/theme/letra';
import { Formulario } from '@/ui/Formulario';
import { Pregunta } from '@/ui/Pregunta';
import { BotonLleno } from '@/ui/BotonLleno';
import { Direccion } from '@/ui/Direccion';
import { NegociosQueSeBorran } from '@/ui/NegociosQueSeBorran';
import { Texto as Text } from '@/ui/Texto';

// ============================================================================
// AJUSTES — THE APP'S FIRST NON-TAB SURFACE, AND ITS FIRST COLOURED SCREEN.
// Plan task 5b-ii-a. ADR-035 §2.8: "Ajustes | Workspace settings | Sheet, not a
// screen."
//
// ⚠️ IT IS A SHEET BECAUSE §2.8 SAID SO AND BECAUSE OF WHAT A SHEET MEANS HERE:
// you come back to where you were. Every other route in this app is a tab or a
// door — `(tabs)` is where the work happens, `(auth)` and `(onboarding)` are
// one-way. This is the first thing a shopkeeper opens ON TOP of what she was
// doing, and `presentation: 'modal'` in `_layout.tsx` is the whole of that
// claim. ⚠️ THE ROUTE IS AT THE ROOT AND IN NO GROUP, so `groupOf()` calls it
// `null` and `redirectFor` leaves a member exactly where they are — measured
// against `guard.ts`, not assumed.
//
// ⚠️⚠️ `8g`, THE OWNER'S OPTION B OF 2026-10-19: THE SECTIONS BELOW ARE NOW
// PAGES BEHIND A MENU OF SQUARES (`Menu`), each opened inside this sheet — the
// shop, its team (the roster, the code and the invitation), your name, the text
// size and your account; *Cerrar sesión* is a square of its own. What each page
// does and who may see it is what the notes below say of its section.
//
// ⚠️⚠️ FIVE SECTIONS, AND TWO OF THEM ARE NOT ALWAYS THERE. ⚠️ IT SAID FOUR
// UNTIL `5b.8-iii-b` ADDED `Tu nombre`, and the count is restated rather than
// left standing for the reason `0035` restates `0034`'s column comment: a
// sentence that went from true to wrong one task later is this repository's
// most-recorded defect, and nothing here can hold it but a person reading. The shop, the join
// code, who is in the shop, and how big this phone's text is. The roster is
// manager-and-above — RULED BY THE OWNER 2026-09-18, *"manager-and-above is
// right"*. ⚠️ **The reason that was given for it stopped being true later the
// same day, and the fence did not move.** It was ruled because `workspace_member`
// is readable by any member (`0001:524`) while `workspace_invite` is
// manager-and-above (`0002:563`), so a staff caller would be handed a list of
// colleagues it could identify none of. `0034` put a name on the membership and
// `5b.8-ii` reads it, so that list is now perfectly legible — and the OTHER half
// of the asymmetry is what holds the fence up: this sheet also carries the
// invite button, and a roster a cashier can open is a roster with a control she
// may not use on it. The argument lives beside `canSeeRoster` in
// `@/api/members`, where the suite can read it.
//
// ⚠️⚠️ AND IT SHIPS NO MEMBERSHIP WRITE. Not "mostly reads" — none. That is the
// seam `5b-ii` was split on: `create_invite`, the location a staff invite must
// name, and `redeem_invite` are `5b-ii-b`'s, and they arrive at this sheet
// rather than inventing a surface of their own.
//
// ⚠️ THE FIRST CONSUMER OF `5b.6`'s PALETTE, WHICH MEANS EVERY COLOUR DECISION
// ON IT IS BEING MADE FOR THE FIRST TIME. `R11` proves no hex is typed here and
// CANNOT prove the result is legible — that eye is the owner's, which is área
// 13's own recorded limit. What this file does obey, and no check can see
// (`R9`): NO STATE IS ANNOUNCED BY COLOUR ALONE. The chosen density mode
// carries `accionSuave` AND a border AND the word; the roster's own row carries
// `Tú` AND nothing else, because being yourself is not a state, it is a name.
// ============================================================================

export default function Ajustes() {
  const { scale } = useDensity();
  const insets = useSafeAreaInsets();
  const workspace = useWorkspace();
  const roster = useRoster();
  // ⚠️ §5's panel (plan `5P-a`): a long press on the title, on a pilot build,
  // by the OWNER — rulings 42 and 45. For anybody else, and on every other
  // build, the title is exactly the word it was.
  const role = useMyRole();
  const [readings, setReadings] = useState(false);
  const canOpen = PILOT_BUILD !== null && canRead(role);
  // ⚠️ `8g`, THE OWNER'S OPTION B OF 2026-10-19: a menu of squares, and each
  // opens its own page INSIDE this sheet — `null` is the menu. A page is state
  // and not a route, so the sheet stays one modal: *Cerrar* still leaves it from
  // anywhere, and *Volver* (or Android's back button) returns to the menu.
  const [page, setPage] = useState<Apartado | null>(null);

  // ⚠️ `usePreventRemove` AND NOT A `BackHandler` since `8g`'s review: a handler
  // stayed armed while Números sat on top (*descarga tus movimientos*), and back
  // there did nothing visible. This intercepts only this sheet being closed — by
  // Android's back, the iPhone's swipe down, or *Cerrar* — and on a page it goes
  // back to the menu instead.
  // ⚠️ AND A PAGE HOLDING UNSAVED TYPING (*Tu nombre*, the shop's address) ASKS
  // FIRST — *¿Salir sin guardar?* — `8g`'s review, problem 7. The page says so
  // through `onDirty`.
  const [unsaved, setUnsaved] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const toMenu = () => {
    setLeaving(false);
    setUnsaved(false);
    setPage(null);
  };
  const backFromPage = () => (page === 'computadora' ? setPage('equipo') : unsaved ? setLeaving(true) : toMenu());
  // The counter's computer whose *Cerrar* was tapped (`0139`): closed only after the question.
  const [closing, setClosing] = useState<string | null>(null);
  const [notClosed, setNotClosed] = useState<string | null>(null);
  const counters = useCounterDoor();
  async function closeCounter(id: string) {
    setClosing(null);
    setNotClosed(await counters.close(id));
  }
  useBackStaysHere(page !== null, backFromPage);

  return (
    <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
      <Banda
        title={page === null ? ES.settings.title : ES.settings.menu[page]}
        onBack={page === null ? null : backFromPage}
        onLongPress={canOpen ? () => setReadings(true) : undefined}
      />
      {canOpen && <Lecturas open={readings} onClose={() => setReadings(false)} />}

      <Formulario
        // ⚠️ KEYED ON THE PAGE, so each one opens at its top, not where the
        // last one was scrolled to.
        key={page ?? 'menu'}
        contentContainerStyle={{
          padding: scale.space,
          gap: scale.space * 1.5,
          // The device's own bottom inset, so the last section is not under the
          // home indicator on the iPhones the pilot uses (C1.1).
          paddingBottom: scale.space * 2 + insets.bottom,
        }}
        keyboardShouldPersistTaps="handled"
      >
        {page === null && <Menu onOpen={setPage} />}

        {page === 'tienda' && workspace !== null && (
          <Section>
            <Text style={{ ...letraTitulo(scale), color: PALETTE.tinta }}>
              {workspace.displayName}
            </Text>
            {/* ⚠️ `8g`, the owner's ruling of 2026-10-21: no longer asked when
                the shop is made — every shop starts at *Sí, ya lo incluyen* —
                so this is where it is answered, and changed. The owner's. */}
            <Iva
              workspaceId={workspace.id}
              included={workspace.pricesIncludeTax}
              mayChange={role === 'owner'}
            />
            <GiroPrincipal
              workspaceId={workspace.id}
              current={workspace.giroPrincipal ?? null}
              mayChange={role === 'owner'}
            />
            <Domicilio mayChange={role === 'owner'} onDirty={setUnsaved} />
          </Section>
        )}

        {page === 'equipo' && (
          <>
            <Esperando />
            {roster.visible && (
              <Section title={ES.members.section}>
                {roster.loading ? (
                  <Text style={{ fontSize: scale.bodySize, color: PALETTE.tintaApagada }}>
                    {ES.members.loading}
                  </Text>
                ) : roster.entries.length <= 1 ? (
                  <>
                    {roster.entries.map((entry) => (
                      <Miembro key={entry.userId} entry={entry} mayChange={role === 'owner'} />
                    ))}
                    <Text style={{ fontSize: scale.bodySize, color: PALETTE.tintaApagada }}>
                      {ES.members.alone}
                    </Text>
                  </>
                ) : (
                  roster.entries.map((entry) => (
                    <Miembro key={entry.userId} entry={entry} mayChange={role === 'owner'} />
                  ))
                )}
              </Section>
            )}
            {roster.visible && (
              <Computadoras
                onAbrir={() => {
                  setNotClosed(null);
                  setPage('computadora');
                }}
                onCerrar={setClosing}
              />
            )}
            {notClosed === null ? null : (
              <Text style={{ fontSize: scale.bodySize, fontWeight: '600', color: PALETTE.error }}>{notClosed}</Text>
            )}
            {workspace !== null && (
              <Section title={ES.settings.codeSection}>
                {/* ⚠️ AT `moneySize`, WHICH IS THE TOKEN FOR "THE NUMBER THIS MODE
                    EXISTS FOR". A join code is read aloud over WhatsApp by someone
                    holding a phone at arm's length — the same job a total does, and
                    the only token in the scale sized for it. */}
                <Text
                  style={{
                    fontSize: scale.moneySize,
                    fontWeight: '700',
                    color: PALETTE.tinta,
                    letterSpacing: scale.space / 4,
                  }}
                >
                  {groupedCode(workspace.code)}
                </Text>
                <Text style={{ fontSize: scale.bodySize, color: PALETTE.tintaApagada }}>
                  {ES.settings.codeHint}
                </Text>
                <Compartir shopName={workspace.displayName} code={workspace.code} />
              </Section>
            )}
            {/* ⚠️ `8q`, the owner's ruling of 2026-10-21: everyone joins with the
                shop's code, and the role is chosen as she is let in — the email
                invitation (`Invitar`) is no longer offered here. */}
          </>
        )}

        {page === 'computadora' && <AbrirComputadora onAbierta={() => setPage('equipo')} />}

        {page === 'nombre' && <MiNombre onDirty={setUnsaved} />}

        {page === 'letra' && (
          <Section>
            <Text style={{ fontSize: scale.bodySize, color: PALETTE.tintaApagada }}>
              {EN_NAVEGADOR ? ES.computadora.densityHint : ES.settings.densityHint}
            </Text>
            <Letra />
          </Section>
        )}

        {page === 'cuenta' && <Cuenta />}
      </Formulario>
      <Pregunta
        shown={leaving}
        title={ES.leave.unsaved.title}
        body={ES.leave.unsaved.body}
        keep={ES.leave.unsaved.keep}
        go={ES.leave.unsaved.go}
        onKeep={() => setLeaving(false)}
        onGo={toMenu}
      />
      <Pregunta
        shown={closing !== null}
        title={ES.members.computadoras.pregunta.titulo}
        body={ES.members.computadoras.pregunta.texto}
        keep={ES.members.computadoras.pregunta.no}
        go={ES.members.computadoras.pregunta.si}
        onKeep={() => setClosing(null)}
        onGo={() => {
          if (closing !== null) void closeCounter(closing);
        }}
      />
    </View>
  );
}

/** The pages the menu opens. ⚠️ Each name is also its key in `ES.settings.menu`. */
type Apartado = 'tienda' | 'equipo' | 'computadora' | 'nombre' | 'letra' | 'cuenta';

/**
 * The header. ⚠️ THE ONE USE OF `banda` IN THIS APP, and the palette's own note
 * says why that matters: `banda` and `atencionSuave` are two channel steps
 * apart, so nothing needing attention may ever be placed inside this strip.
 * Nothing here does — it is a word and a way out. ⚠️ `8g`: on a page, the word
 * is the page's and the way out is *Volver*, to the menu.
 */
function Banda({
  title,
  onBack,
  onLongPress,
}: {
  title: string;
  onBack: (() => void) | null;
  onLongPress: (() => void) | undefined;
}) {
  const { scale } = useDensity();
  const insets = useSafeAreaInsets();
  // Past this, the way out leaves the title one letter: it goes above it, and the title takes the whole line.
  const letraEnorme = useWindowDimensions().fontScale > LETRA_ENORME;
  return (
    <View
      style={{
        backgroundColor: PALETTE.banda,
        paddingTop: insets.top + scale.space,
        paddingBottom: scale.space,
        paddingHorizontal: scale.space,
        flexDirection: letraEnorme ? 'column-reverse' : 'row',
        alignItems: letraEnorme ? 'stretch' : 'center',
        justifyContent: 'space-between',
        gap: scale.space,
      }}
    >
      <Text
        onLongPress={onBack === null ? onLongPress : undefined}
        numberOfLines={2}
        adjustsFontSizeToFit={letraEnorme}
        style={{ flex: letraEnorme ? undefined : 1, ...letraTitulo(scale), color: PALETTE.tinta }}
      >
        {title}
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => (onBack === null ? router.back() : onBack())}
        style={{
          minHeight: scale.tapTarget,
          minWidth: scale.tapTarget,
          justifyContent: 'center',
          alignItems: 'flex-end',
        }}
      >
        <Text style={{ fontSize: scale.bodySize, fontWeight: '600', color: PALETTE.accion }}>
          {onBack === null ? ES.settings.close : ES.settings.menu.back}
        </Text>
      </Pressable>
    </View>
  );
}

/**
 * A card on `superficie`, with a title above it when the page holds more than
 * one. The one shape this sheet repeats. ⚠️ `8g`: no title where it would only
 * repeat the page's own name in the band.
 */
function Section({ title, children }: { title?: string; children: ReactNode }) {
  const { scale } = useDensity();
  return (
    <View style={{ gap: scale.rowGap }}>
      {title === undefined ? null : (
        <Text style={{ fontSize: scale.bodySize, fontWeight: '600', color: PALETTE.tintaApagada }}>
          {title}
        </Text>
      )}
      <View
        style={{
          backgroundColor: PALETTE.superficie,
          borderRadius: ESQUINA.hoja,
          padding: scale.space,
          gap: scale.rowGap,
        }}
      >
        {children}
      </View>
    </View>
  );
}

/**
 * ⚠️ `8g`, OPTION B: THE MENU — the shop's card, then a square per page, two to
 * a row, as Inicio's *Más* is. Under each square's name, what it holds today,
 * so most visits end here without opening anything.
 *
 * ⚠️ WHO SEES WHICH SQUARE IS THE RULES THAT ALREADY HELD THE SECTIONS: *Tu
 * equipo* only where the roster may be seen (`canSeeRoster`, manager and up —
 * the owner's ruling of 2026-09-18); everything else for every member. Nothing
 * here widens or narrows who may see or do what.
 */
function Menu({ onOpen }: { onOpen: (page: Apartado) => void }) {
  const { scale, mode } = useDensity();
  const workspace = useWorkspace();
  const roster = useRoster();
  const myName = useMyDisplayName();
  const queue = usePendingRequests();
  const address = useStoreAddress();
  const { session, signOut } = useAuth();
  if (workspace === null) return null;
  // The counter's computer (`0139`) is nobody's: it keeps its letter and the tour. It is closed from a phone.
  const mostrador = session?.user.is_anonymous === true;

  const giro =
    workspace.giroPrincipal === null || workspace.giroPrincipal === undefined
      ? ES.settings.mainGiro.none
      : ES.giros[workspace.giroPrincipal] ?? workspace.giroPrincipal;
  const street =
    address === null || !addressComplete(address) ? null : `${address.street} ${address.number}`;
  const people = roster.loading
    ? ''
    : roster.entries.length <= 1
      ? ES.settings.menu.alone
      : ES.settings.menu.people(roster.entries.length);

  const all: readonly Cuadrado[] = [
    { key: 'tienda', icon: 'storefront-outline', value: ES.settings.menu.tiendaValue(giro, street) },
    ...(roster.visible
      ? [
          {
            key: 'equipo' as const,
            icon: 'account-group-outline' as const,
            value: people,
            badge: queue.visible && queue.count > 0 ? queue.count : 0,
          },
        ]
      : []),
    { key: 'nombre', icon: 'account-outline', value: myName ?? ES.myName.empty },
    { key: 'letra', icon: 'format-size', value: ES.density[mode] },
    { key: 'cuenta', icon: 'shield-account-outline', value: ES.settings.menu.cuentaValue },
    // ⚠️ `8g`, 2026-10-21: the tutorial, for whoever wants it again.
    { key: 'recorrido', icon: 'play-circle-outline', value: ES.settings.menu.recorridoValue },
    { key: 'salir', icon: 'logout', value: EN_NAVEGADOR ? ES.computadora.salirValue : ES.settings.menu.salirValue },
  ];
  const squares = mostrador ? all.filter((one) => one.key === 'letra' || one.key === 'recorrido') : all;
  const rows: (Cuadrado | null)[][] = [];
  for (let i = 0; i < squares.length; i += 2) {
    rows.push([squares[i] ?? null, squares[i + 1] ?? null]);
  }

  return (
    <>
      {mostrador ? null : <Identidad />}
      <View style={{ gap: scale.rowGap }}>
        {rows.map((row) => (
          <View key={row[0]?.key ?? ''} style={{ flexDirection: 'row', gap: scale.rowGap }}>
            {row.map((square, i) =>
              square === null ? (
                <View key={`hueco-${i}`} style={{ flex: 1 }} />
              ) : (
                <Cuadro
                  key={square.key}
                  square={square}
                  onPress={() =>
                    square.key === 'salir'
                      ? void signOut()
                      : square.key === 'recorrido'
                        ? router.push('/recorrido')
                        : onOpen(square.key)
                  }
                />
              ),
            )}
          </View>
        ))}
      </View>
    </>
  );
}

interface Cuadrado {
  readonly key: Apartado | 'salir' | 'recorrido';
  readonly icon:
    | 'storefront-outline'
    | 'account-group-outline'
    | 'account-outline'
    | 'format-size'
    | 'shield-account-outline'
    | 'play-circle-outline'
    | 'logout';
  readonly value: string;
  readonly badge?: number;
}

/**
 * One square. ⚠️ *Cerrar sesión* is a square too and does what it says on the
 * tap, as the old line did — it deletes nothing, so it is drawn in `tinta` and
 * not `error`; the account's deletion lives inside *Tu cuenta*, behind its own
 * questions.
 */
function Cuadro({ square, onPress }: { square: Cuadrado; onPress: () => void }) {
  const { scale } = useDensity();
  const letraEnorme = esLetraEnorme(scale, useWindowDimensions().fontScale);
  const title = ES.settings.menu[square.key];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[title, square.value].filter((part) => part !== '').join('. ')}
      onPress={onPress}
      style={{
        flex: 1,
        minHeight: scale.rowHeight * 1.9,
        gap: scale.rowGap / 2,
        padding: scale.space,
        borderRadius: ESQUINA.hoja,
        backgroundColor: PALETTE.superficie,
      }}
    >
      <Icono
        name={square.icon}
        size={scale.iconSize}
        color={square.key === 'salir' ? PALETTE.tintaApagada : PALETTE.accion}
      />
      <Text style={{ fontSize: scale.bodySize, fontWeight: '700', color: PALETTE.tinta }}>{title}</Text>
      <Text numberOfLines={letraEnorme ? 4 : 2} style={{ fontSize: scale.smallSize, color: PALETTE.tintaApagada }}>
        {square.value}
      </Text>
      {square.badge !== undefined && square.badge > 0 ? (
        <View
          style={{
            position: 'absolute',
            top: scale.rowGap,
            right: scale.rowGap,
            minWidth: scale.iconSize,
            height: scale.iconSize,
            paddingHorizontal: scale.rowGap / 2,
            borderRadius: ESQUINA.chip,
            backgroundColor: PALETTE.atencion,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ fontSize: scale.smallSize, fontWeight: '700', color: PALETTE.superficie }}>
            {square.badge}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/**
 * ⚠️ `8g`: THE SHOP ON TOP OF THE MENU — its name in the titles' face, who you
 * are in it, and its code with *Compartir*, for every member as the code always
 * was. The giro's drawing sits faint in the corner, as it does in the tabs'
 * band; a shop with no main giro shows none.
 */
function Identidad() {
  const { scale } = useDensity();
  const workspace = useWorkspace();
  const role = useMyRole();
  const myName = useMyDisplayName();
  if (workspace === null) return null;
  const emblema = emblemaDe(workspace.giroPrincipal);
  return (
    <View
      style={{
        overflow: 'hidden',
        gap: scale.rowGap / 2,
        padding: scale.space,
        borderRadius: ESQUINA.hoja,
        backgroundColor: PALETTE.superficie,
      }}
    >
      {emblema === null ? null : (
        <Image
          source={DIBUJOS[emblema]}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{
            position: 'absolute',
            right: -scale.space,
            top: -scale.rowGap,
            width: scale.selloSize,
            height: scale.selloSize,
            opacity: 0.14,
          }}
          resizeMode="contain"
        />
      )}
      <Text style={{ fontSize: scale.titleSize * 1.1, ...TITULO, color: PALETTE.tinta }}>
        {workspace.displayName}
      </Text>
      {myName !== null && role !== null ? (
        <Text style={{ fontSize: scale.bodySize, color: PALETTE.tintaApagada }}>
          {ES.settings.menu.you(myName, ES.members.roles[role])}
        </Text>
      ) : null}
      {/* ⚠️ THE LABEL ABOVE AND THE CODE ON ONE LINE: beside it, at *Letra
          grande*, the code broke in two (seen on the emulator, 2026-10-19). */}
      <Text style={{ marginTop: scale.rowGap / 2, fontSize: scale.smallSize, color: PALETTE.tintaApagada }}>
        {ES.settings.menu.code}
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: scale.rowGap }}>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          style={{ flex: 1, fontSize: scale.moneySize, fontWeight: '700', color: PALETTE.tinta, letterSpacing: scale.space / 4 }}
        >
          {groupedCode(workspace.code)}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={ES.settings.share}
          onPress={() => {
            void Share.share({ message: shareText(workspace.displayName, workspace.code) }).catch(() => {});
          }}
          style={{ minHeight: scale.tapTarget, flexDirection: 'row', alignItems: 'center', gap: scale.rowGap / 2 }}
        >
          <Icono name="share-variant" size={scale.iconSize * 0.85} color={PALETTE.accion} />
          <Text style={{ fontSize: scale.bodySize, fontWeight: '700', color: PALETTE.accion }}>
            {ES.settings.menu.shareCode}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

/**
 * ⚠️ `8g`: ON *TU EQUIPO*, FOR THE OWNER, WHO IS AT THE DOOR — the same queue as
 * the count on Inicio's *Solicitudes*, read by the same hook, and a tap opens
 * that screen. Absent when nobody waits, and for anybody but the owner (`visible`).
 */
function Esperando() {
  const { scale } = useDensity();
  const queue = usePendingRequests();
  if (!queue.visible || queue.count === 0) return null;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push('/solicitudes')}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: scale.rowGap,
        minHeight: scale.tapTarget,
        paddingHorizontal: scale.space,
        borderRadius: ESQUINA.boton,
        backgroundColor: PALETTE.atencionSuave,
      }}
    >
      <Icono name="account-clock-outline" size={scale.iconSize} color={PALETTE.atencion} />
      <Text style={{ flex: 1, fontSize: scale.bodySize, fontWeight: '700', color: PALETTE.atencion }}>
        {ES.settings.menu.waiting(queue.count)}
      </Text>
      <Text style={{ fontSize: scale.bodySize, fontWeight: '700', color: PALETTE.atencion }}>
        {`${ES.settings.menu.see} ›`}
      </Text>
    </Pressable>
  );
}

/**
 * One person in the shop.
 *
 * ⚠️ THE ROLE IS THE SUBTITLE UNLESS IT IS ALREADY THE TITLE. A member with
 * neither a name nor a recoverable email is named by what they are
 * (`identity.kind` is `role`), and repeating `Dueño` underneath `Dueño` is the
 * app filling space. See `@/api/members` for why that case still exists after
 * `0034`: the column is nullable, so an account whose metadata carried no name
 * is admitted and falls to the bottom rung.
 *
 * ⚠️ AND THE CONDITION IS `kind !== 'role'` RATHER THAN A LIST OF THE KINDS THAT
 * DO GET A SUBTITLE. `name` — the rung `5b.8-ii` added — needs the role
 * underneath it exactly as `email` and `self` do, and it got that by this line
 * NOT being rewritten. A fifth kind would be right by default here too, which is
 * the point of stating the exception rather than the rule.
 */
function Miembro({ entry, mayChange = false }: { entry: RosterEntry; mayChange?: boolean }) {
  const { scale } = useDensity();
  const workspace = useWorkspace();
  const locations = useLocations();
  const { change, busy } = useSetMemberRole();
  const [open, setOpen] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // ⚠️ `8q`, the owner's ruling of 2026-10-21: *"the owner can always change the
  // role of someone."* Empleado or Encargado, on anybody but herself and an owner.
  const changeable = mayChange && !entry.isSelf && entry.role !== 'owner' && workspace !== null;

  async function pick(next: 'staff' | 'manager') {
    if (busy || workspace === null) return;
    setProblem(null);
    if (next !== entry.role) {
      const failed = await change({
        workspaceId: workspace.id,
        who: { userId: entry.userId },
        role: next,
        storeIds: locations.options.map((option) => option.id),
      });
      if (failed !== null) {
        setProblem(failed);
        return;
      }
    }
    setOpen(false);
  }

  return (
    <View style={{ gap: scale.rowGap }}>
      <View style={{ minHeight: scale.rowHeight, flexDirection: 'row', alignItems: 'center', gap: scale.space }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: scale.bodySize, fontWeight: '600', color: PALETTE.tinta }}>
            {entry.identity.text}
          </Text>
          {entry.identity.kind !== 'role' && (
            <Text style={{ fontSize: scale.bodySize, color: PALETTE.tintaApagada }}>
              {ES.members.roles[entry.role]}
            </Text>
          )}
        </View>
        {changeable ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => setOpen((now) => !now)}
            style={{ minHeight: scale.tapTarget, justifyContent: 'center', paddingHorizontal: scale.rowGap }}
          >
            <Text style={{ fontSize: scale.bodySize, fontWeight: '600', color: PALETTE.accion }}>
              {open ? ES.settings.mainGiro.done : ES.settings.mainGiro.change}
            </Text>
          </Pressable>
        ) : null}
      </View>
      {open ? (
        <>
          <Opcion
            chosen={entry.role === 'staff'}
            title={ES.members.roles.staff}
            subtitle={ES.invite.roleHelp.staff}
            onPress={() => void pick('staff')}
          />
          <Opcion
            chosen={entry.role === 'manager'}
            title={ES.members.roles.manager}
            subtitle={ES.invite.roleHelp.manager}
            onPress={() => void pick('manager')}
          />
        </>
      ) : null}
      {problem !== null ? <Text style={{ fontSize: scale.bodySize, color: PALETTE.error }}>{problem}</Text> : null}
    </View>
  );
}

// ============================================================================
// FIXING YOUR OWN NAME. Plan task 5b.8-iii-b, and it is the SECOND membership
// write on this sheet — and the first one every member may make.
//
// ⚠️⚠️ IT IS NOT A PENCIL ON A ROSTER ROW, AND THAT IS THE WHOLE DESIGN. A
// control attached to a row in a list is a control that implies a SUBJECT, and
// the subject of the row above yours is somebody else. Fixing your own name and
// administering another person's are different acts with different fences, and
// `0035` made that structural — there is no argument in the RPC that could name
// anybody else. This section says whose name it is in its title and takes no
// subject at all.
//
// ⚠️⚠️ AND IT IS FENCED BY NOTHING — RULED BY THE OWNER, 2026-09-19:
// *"everybody is right, keep it."* THAT IS THE OPPOSITE OF THE TWO SECTIONS
// BELOW IT. The roster and the invite form are manager-and-above; this is for
// everybody, because the person whose Google account arrived as ONE WORD is most
// often the cashier — and she is the one member of the shop who can see neither
// of those two sections. A role fence here would leave the gap open for exactly
// the people it was opened on.
//
// ⚠️ IT WAS BUILT THIS WAY AND THEN ASKED ABOUT, WHICH IS WHY THE RULING EXISTS.
// `5b.8-iii-b`'s plan row already said the roster is manager-and-above *"while
// this is for everybody"* — but a row's phrasing is not a ruling, and this is the
// one line that decides who the whole task was for. It was flagged as a decision
// taken on the owner's behalf, it cost one predicate to reverse, and he ruled it
// the same day. ⚠️ A later session wanting to add a role fence here is reversing
// the owner, not tidying an assumption.
//
// ⚠️ THE STORED NAME IS RENDERED AND NEVER THE TEXT BOX'S CONTENTS. `0035`
// returns what it wrote, trimmed, and `saved` below holds THAT. The alternative
// — showing what was typed — diverges from the database by a space nobody can
// see and disagrees with the roster one section down.
//
// ⚠️ WHY BOTH `saved` AND THE QUERY. `useSetMyDisplayName` invalidates
// `MEMBERS_KEY`, so `useMyDisplayName` catches up on its own; `saved` is what
// fills the frames between the write landing and the refetch returning, so the
// section never shows the old name back to somebody who has just corrected it.
// The two cannot disagree for long, and when they do it is the DATABASE's answer
// on screen either way.
// ============================================================================

function MiNombre({ onDirty }: { onDirty: (dirty: boolean) => void }) {
  const { scale } = useDensity();
  const workspace = useWorkspace();
  const stored = useMyDisplayName();
  const { rename, busy } = useSetMyDisplayName();

  const [editing, setEditing] = useState(false);
  const [typed, setTyped] = useState('');
  const [issue, setIssue] = useState<NameIssueKey | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  // ⚠️ `8g`: a name being typed is typing the sheet must ask about before a back.
  useEffect(() => onDirty(editing && typed.trim() !== ''), [editing, typed, onDirty]);

  // ⚠️ THE SECTION IS ABSENT UNTIL THE SHOP IS KNOWN, not disabled. `0035` takes
  // a workspace id and there is nothing to send without one — and a box that
  // accepts typing and then refuses to save is worse than a section that
  // appears a moment later, which is `useRoster`'s own argument about `visible`.
  if (workspace === null) return null;

  const shown = saved ?? stored;

  async function submit() {
    if (workspace === null) return;
    const problem = checkDisplayName(typed);
    setIssue(problem);
    setFailure(null);
    if (problem !== null) return;

    const result = await rename(workspace.id, typed);
    if (result.stored === null) {
      setFailure(result.error);
      return;
    }
    setSaved(result.stored);
    setEditing(false);
    setTyped('');
  }

  return (
    <Section>
      {!editing && (
        <>
          {/* ⚠️ THE NAME AT `titleSize`, THE SHOP'S OWN TOKEN ONE SECTION UP.
              What this section is FOR is the name, and the hint underneath it is
              the explanation — the same weighting `Tu tienda` already makes. */}
          <Text
            style={{
              fontSize: shown === null ? scale.bodySize : scale.titleSize,
              fontWeight: '600',
              color: shown === null ? PALETTE.tintaApagada : PALETTE.tinta,
            }}
          >
            {shown ?? ES.myName.empty}
          </Text>
          <Text style={{ fontSize: scale.bodySize, color: PALETTE.tintaApagada }}>
            {ES.myName.hint}
          </Text>
          <Boton
            icon="pencil"
            label={ES.myName.edit}
            onPress={() => {
              // Prefilled with what is stored, because the common case is a
              // name that is nearly right — one word out of two — and retyping
              // a correct surname to fix a missing one is work we made for her.
              setTyped(shown ?? '');
              setIssue(null);
              setFailure(null);
              setEditing(true);
            }}
          />
        </>
      )}

      {editing && (
        <View style={{ gap: scale.rowGap }}>
          <Campo label={ES.myName.label}>
            <TextInput
              maxFontSizeMultiplier={letraHasta(scale)}
              value={typed}
              onChangeText={setTyped}
              placeholder={ES.myName.placeholder}
              placeholderTextColor={PALETTE.tintaApagada}
              // ⚠️ `words` AND NOT `none`. This is a person's name, and the two
              // fields it comes from at sign-up are capitalised the same way —
              // `5b.7`'s Nombre and Apellido. The address field one section down
              // is `none` for the opposite reason.
              autoCapitalize="words"
              returnKeyType="done"
              autoCorrect={false}
              editable={!busy}
              style={{
                fontSize: scale.bodySize,
                minHeight: scale.tapTarget,
                color: PALETTE.tinta,
                backgroundColor: PALETTE.fondo,
                borderWidth: 1,
                borderColor: PALETTE.linea,
                borderRadius: ESQUINA.campo,
                paddingHorizontal: scale.space,
              }}
            />
          </Campo>

          {/* ⚠️ ONE PLACE FOR BOTH KINDS OF REFUSAL — the box's own and the
              database's, which is `Invitar`'s rule on this sheet and for its
              reason: two slots is a screen that can show two contradictory
              reasons at once, and the stale one is always the one that stays. */}
          {(issue !== null || failure !== null) && (
            <Text style={{ fontSize: scale.bodySize, color: PALETTE.error }}>
              {issue !== null ? ES.myName.issues[issue] : failure}
            </Text>
          )}

          <Boton
            icon="check"
            label={busy ? ES.myName.working : ES.myName.save}
            busy={busy}
            onPress={() => void submit()}
          />
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={() => {
              setTyped('');
              setIssue(null);
              setFailure(null);
              setEditing(false);
            }}
            style={{ minHeight: scale.tapTarget, justifyContent: 'center', alignItems: 'center' }}
          >
            <Text style={{ fontSize: scale.bodySize, color: PALETTE.tintaApagada }}>
              {ES.myName.cancel}
            </Text>
          </Pressable>
        </View>
      )}
    </Section>
  );
}

/**
 * C11.7 — the share button, *"not a protagonist at all in our UI."*
 *
 * ⚠️ THE APP'S FIRST HAND-OFF TO ANOTHER APPLICATION, and it is the OS sheet
 * rather than a WhatsApp deep link. `whatsapp://send?text=` needs WhatsApp
 * installed to do anything at all and fails silently when it is not; the share
 * sheet offers WhatsApp first on both of the pilot's platforms and offers
 * something else when it is absent.
 *
 * ⚠️ A DISMISSAL SAYS NOTHING, the rule `AuthProvider` already follows for a
 * cancelled Google sign-in: the person closing the share sheet knows what they
 * did, and a Spanish sentence about it would be the app talking about itself.
 *
 * ⚠️ NO CHECK IN THIS REPOSITORY CAN SEE THAT WHATSAPP RECEIVES IT (`R9`).
 * §2.11 refuses suites over rendering, and the share sheet is the operating
 * system's. `shareText` — the sentence and the shop's name in it — is pinned in
 * `app/test/api-members.test.ts`; that it leaves the phone is the owner's.
 */
function Compartir({ shopName, code }: { shopName: string; code: string }) {
  return (
    <BotonLleno
      icon="share-variant"
      label={ES.settings.share}
      onPress={() => {
        void Share.share({ message: shareText(shopName, code) }).catch(() => {});
      }}
    />
  );
}

/**
 * C3.18's control, on the surface it was always meant for.
 *
 * ⚠️ THE CHOICE IS ANNOUNCED THREE WAYS AND NOT ONE — ground, border and a tick
 * beside the word. The palette's rule is that no state is ever carried by colour
 * alone, and this is the screen where it bites hardest: the person choosing
 * `Letra grande` is by definition the person who cannot read a subtle
 * difference. The tick is the half a monochrome screen still shows.
 */
function Letra() {
  const { mode, scale, setMode } = useDensity();
  const letraEnorme = esLetraEnorme(scale, useWindowDimensions().fontScale);
  return (
    // With the largest letters neither name fits in half the page: one goes under the other.
    <View style={{ flexDirection: letraEnorme ? 'column' : 'row', gap: scale.rowGap }}>
      {DENSITY_MODES.map((candidate) => {
        const chosen = candidate === mode;
        return (
          <Pressable
            key={candidate}
            accessibilityRole="button"
            accessibilityState={{ selected: chosen }}
            onPress={() => setMode(candidate)}
            style={{
              flex: letraEnorme ? undefined : 1,
              minHeight: scale.rowHeight * 1.5,
              alignItems: 'center',
              justifyContent: 'center',
              gap: scale.rowGap / 2,
              paddingVertical: scale.rowGap,
              borderRadius: ESQUINA.chip,
              borderWidth: chosen ? 2 : 1,
              borderColor: chosen ? PALETTE.accion : PALETTE.linea,
              backgroundColor: chosen ? PALETTE.accionSuave : PALETTE.superficie,
            }}
          >
            {/* ⚠️ EACH OPTION IS DRAWN AT ITS OWN MODE'S SIZE, not at the one in
                force — an *Aa* small and an *Aa* large. Choosing a text size from
                two that look alike is choosing blind. */}
            <Text maxFontSizeMultiplier={LETRA_MAX} style={{ fontSize: DENSITIES[candidate].bodySize * 1.5, fontWeight: '700', color: PALETTE.tinta }}>
              Aa
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: scale.rowGap / 2 }}>
              {chosen ? (
                <Icono name="check-circle" size={scale.iconSize * 0.8} color={PALETTE.accion} />
              ) : null}
              <Text style={{ fontSize: scale.bodySize, fontWeight: chosen ? '700' : '600', color: chosen ? PALETTE.accion : PALETTE.tintaApagada }}>
                {ES.density[candidate]}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * DELETING ONE'S OWN ACCOUNT. Plan task `5R-c`, the owner's rulings of
 * 2026-10-09, and `0053`'s `delete_my_account`.
 *
 * ⚠️ TWO WARNINGS, AND WHICH ONE IS `deletionFrom`'s ANSWER, NOT THIS FILE'S.
 * Anybody who is not the shop's only owner is told their login goes and their
 * name stays on what they recorded. The only owner is told the SHOP goes, shown
 * who loses access, offered the month's export first, and asked to type the
 * shop's name — which the server compares again (`TD007`), so this screen can
 * be wrong about the warning but cannot delete a shop nobody confirmed.
 *
 * ⚠️ NOTHING IS OFFERED UNTIL THE ROSTER IS IN. A sheet that offered the mild
 * warning while it did not yet know she was the only owner would be offering
 * the wrong one at exactly the moment it matters.
 *
 * ⚠️ `error` AND NOT A FILLED SLAB, `Salir`'s argument: it destroys, and it is
 * the last thing anybody came here to do.
 *
 * ⚠️⚠️ `10.4b-i` (`0073`): WHAT GOES IS EVERY BUSINESS SHE ALONE OWNS, NOT THIS
 * SHOP'S ROSTER. When that is this shop and nothing else, the screen below is
 * the one it always was, and so is the call. When it is more — her kitchen in
 * Wera Cocina too, or a kitchen while she co-owns this shop — every business is
 * named and each one's name typed (`NegociosQueSeBorran`), the owner's ruling of
 * 2026-10-29; who loses access and the export stay this shop's, shown when it
 * goes.
 *
 * ⚠️ `5R-d-iii`: THE SECTION ALSO HOLDS THE AVISO DE PRIVACIDAD, FIRST, AND THE
 * LINK DOES NOT WAIT FOR THE ROSTER. Reading the aviso decides nothing about
 * anybody's account, so it is drawn before the deletion knows which warning it
 * owes, and it stays while the deletion is open. *Ajustes → Tu cuenta* is the
 * path the published pages already give (`site/privacidad/`), so it stays true.
 */
function Cuenta() {
  const { scale } = useDensity();
  const workspace = useWorkspace();
  const roster = useRoster();
  const goes = useBusinessesThatGo();
  const { remove, busy } = useDeleteMyAccount();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState<Typed>({});
  const [failure, setFailure] = useState<string | null>(null);

  const deletion = deletionFrom({
    goes,
    openShopId: workspace?.id ?? null,
    roster: roster.entries,
    rosterLoading: roster.loading,
  });
  const known = workspace !== null && deletion.kind !== 'unknown';

  const takesShop = deletion.kind === 'deletesShop';
  const ready = namesReady(deletion, typed);

  function typeName(id: string, text: string) {
    setTyped((before) => ({ ...before, [id]: text }));
  }

  async function confirm() {
    setFailure(null);
    const problem = await remove(deleteArgs(deletion, typed));
    if (problem !== null) setFailure(problem);
  }

  function close() {
    setOpen(false);
    setTyped({});
    setFailure(null);
  }

  return (
    <Section>
      <Pressable
        accessibilityRole="link"
        onPress={() => void WebBrowser.openBrowserAsync(AVISO_URL).catch(() => {})}
        style={{ minHeight: scale.tapTarget, justifyContent: 'center' }}
      >
        <Text style={{ fontSize: scale.bodySize, fontWeight: '600', color: PALETTE.accion }}>
          {ES.auth.aviso}
        </Text>
      </Pressable>

      {known && !open && (
        <Pressable
          accessibilityRole="button"
          onPress={() => setOpen(true)}
          style={{ minHeight: scale.tapTarget, justifyContent: 'center' }}
        >
          <Text style={{ fontSize: scale.bodySize, fontWeight: '600', color: PALETTE.error }}>
            {ES.account.open}
          </Text>
        </Pressable>
      )}

      {known && open && (
        <View style={{ gap: scale.rowGap }}>
          {deletion.kind !== 'deletesBusinesses' && (
            <Text style={{ fontSize: scale.bodySize, color: PALETTE.tinta }}>
              {takesShop ? ES.account.shopWarning(workspace.displayName) : ES.account.leavesWarning}
            </Text>
          )}

          {deletion.kind === 'deletesBusinesses' && (
            <>
              {deletion.leavesHere && (
                <Text style={{ fontSize: scale.bodySize, color: PALETTE.tinta }}>{ES.account.leavesWarning}</Text>
              )}
              <NegociosQueSeBorran businesses={deletion.businesses} typed={typed} onType={typeName} editable={!busy}>
                {!deletion.leavesHere && (
                  <QuienPierde
                    heading={ES.account.losesAccessAt(workspace.displayName)}
                    people={deletion.losesAccess}
                  />
                )}
              </NegociosQueSeBorran>
            </>
          )}

          {deletion.kind === 'deletesShop' && (
            <>
              <QuienPierde heading={ES.account.losesAccess} people={deletion.losesAccess} />

              <Campo label={ES.account.typeShopName(workspace.displayName)}>
                <TextInput
                  maxFontSizeMultiplier={letraHasta(scale)}
                  value={typed[deletion.shop.id] ?? ''}
                  onChangeText={(text) => typeName(deletion.shop.id, text)}
                  autoCapitalize="none"
                  returnKeyType="done"
                  autoCorrect={false}
                  editable={!busy}
                  style={{
                    fontSize: scale.bodySize,
                    minHeight: scale.tapTarget,
                    color: PALETTE.tinta,
                    backgroundColor: PALETTE.fondo,
                    borderWidth: 1,
                    borderColor: PALETTE.linea,
                    borderRadius: ESQUINA.campo,
                    paddingHorizontal: scale.space,
                  }}
                />
              </Campo>
            </>
          )}

          {failure !== null && (
            <Text style={{ fontSize: scale.bodySize, color: PALETTE.error }}>{failure}</Text>
          )}

          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: !ready || busy }}
            disabled={!ready || busy}
            onPress={() => void confirm()}
            style={{
              minHeight: scale.tapTarget,
              justifyContent: 'center',
              alignItems: 'center',
              borderWidth: 1,
              borderColor: ready ? PALETTE.error : PALETTE.linea,
              borderRadius: ESQUINA.boton,
            }}
          >
            <Text
              style={{
                fontSize: scale.bodySize,
                fontWeight: '600',
                color: ready ? PALETTE.error : PALETTE.tintaApagada,
              }}
            >
              {busy ? ES.account.working : confirmWords(deletion)}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={close}
            style={{ minHeight: scale.tapTarget, justifyContent: 'center', alignItems: 'center' }}
          >
            <Text style={{ fontSize: scale.bodySize, color: PALETTE.tintaApagada }}>
              {ES.account.cancel}
            </Text>
          </Pressable>
        </View>
      )}
    </Section>
  );
}

/**
 * Who loses access to the shop open here, and the offer of its export — what
 * `5R-c` shows the only owner before the shop goes. ⚠️ Drawn only by this
 * file (twice: one shop, or this shop among others), so it stays here (`R14`).
 */
function QuienPierde({ heading, people }: { heading: string; people: readonly string[] }) {
  const { scale } = useDensity();
  return (
    <>
      {people.length === 0 ? (
        <Text style={{ fontSize: scale.bodySize, color: PALETTE.tintaApagada }}>
          {ES.account.nobodyElse}
        </Text>
      ) : (
        <View>
          <Text style={{ fontSize: scale.bodySize, fontWeight: '600', color: PALETTE.tinta }}>
            {heading}
          </Text>
          {people.map((who) => (
            <Text key={who} style={{ fontSize: scale.bodySize, color: PALETTE.tinta }}>
              {`• ${who}`}
            </Text>
          ))}
        </View>
      )}

      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/numeros')}
        style={{ minHeight: scale.tapTarget, justifyContent: 'center' }}
      >
        <Text style={{ fontSize: scale.bodySize, fontWeight: '600', color: PALETTE.accion }}>
          {ES.account.exportOffer}
        </Text>
      </Pressable>
    </>
  );
}

/** A label above its control. The one shape the form repeats. */
function Campo({ label, children }: { label: string; children: ReactNode }) {
  const { scale } = useDensity();
  return (
    <View style={{ gap: scale.rowGap / 2 }}>
      <Text style={{ fontSize: scale.bodySize, fontWeight: '600', color: PALETTE.tinta }}>
        {label}
      </Text>
      {children}
    </View>
  );
}

/**
 * One choice in a list of them.
 *
 * ⚠️ THE CHOSEN ONE IS ANNOUNCED THREE WAYS — ground, border and a filled tick —
 * which is `Letra`'s rule on this sheet and the palette's: no state is ever
 * carried by colour alone. `R9` cannot see it, so it is written down here.
 */
function Opcion({
  chosen,
  title,
  subtitle,
  onPress,
}: {
  chosen: boolean;
  title: string;
  subtitle?: string;
  onPress: () => void;
}) {
  const { scale } = useDensity();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={{
        minHeight: scale.tapTarget,
        flexDirection: 'row',
        alignItems: 'center',
        gap: scale.rowGap,
        paddingHorizontal: scale.space,
        paddingVertical: scale.rowGap / 2,
        borderRadius: ESQUINA.chip,
        borderWidth: chosen ? 2 : 1,
        borderColor: chosen ? PALETTE.accion : PALETTE.linea,
        backgroundColor: chosen ? PALETTE.accionSuave : PALETTE.superficie,
      }}
    >
      <Icono
        name={chosen ? 'check-circle' : 'circle-outline'}
        size={scale.iconSize}
        color={chosen ? PALETTE.accion : PALETTE.tintaApagada}
      />
      <View style={{ flex: 1 }}>
        <Text
          style={{
            fontSize: scale.bodySize,
            fontWeight: chosen ? '700' : '400',
            color: PALETTE.tinta,
          }}
        >
          {title}
        </Text>
        {subtitle !== undefined && (
          <Text style={{ fontSize: scale.bodySize, color: PALETTE.tintaApagada }}>{subtitle}</Text>
        )}
      </View>
    </Pressable>
  );
}

/**
 * ⚠️ `8g` (`0056`): THE SHOP'S MAIN GIRO — the first giro picked when the shop
 * was created, which picks the drawing in the tabs' band. The owner's ruling of
 * 2026-10-16: *"I'll let you figure out how to edit that afterwards … but it
 * shouldn't be so complicated."* So: one line, *Cambiar*, the seven giros as
 * this sheet's own choices, one tap saves and closes.
 *
 * ⚠️ THE OWNER'S ALONE, as the shop's name is (`workspace_update`, `0001`). A
 * manager or a cashier reads the line and is offered nothing to tap — the
 * database would refuse them anyway (`supabase/tests/0056_workspace_main_giro.sql`).
 */
function GiroPrincipal({
  workspaceId,
  current,
  mayChange,
}: {
  workspaceId: string;
  current: string | null;
  mayChange: boolean;
}) {
  const { scale } = useDensity();
  const { save, busy } = useSetMainGiro();
  const [open, setOpen] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const name = current === null ? ES.settings.mainGiro.none : ES.giros[current] ?? current;

  async function pick(code: string) {
    if (busy) return;
    setProblem(null);
    const failed = await save(workspaceId, code);
    if (failed !== null) {
      setProblem(failed);
      return;
    }
    setOpen(false);
  }

  return (
    <View style={{ gap: scale.rowGap }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: scale.space }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: scale.smallSize, color: PALETTE.tintaApagada }}>
            {ES.settings.mainGiro.label}
          </Text>
          <Text style={{ fontSize: scale.bodySize, fontWeight: '600', color: PALETTE.tinta }}>{name}</Text>
        </View>
        {mayChange ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => setOpen((now) => !now)}
            style={{ minHeight: scale.tapTarget, justifyContent: 'center', paddingHorizontal: scale.rowGap }}
          >
            <Text style={{ fontSize: scale.bodySize, fontWeight: '600', color: PALETTE.accion }}>
              {open ? ES.settings.mainGiro.done : ES.settings.mainGiro.change}
            </Text>
          </Pressable>
        ) : null}
      </View>
      {open
        ? GIROS.map((code) => (
            <Opcion
              key={code}
              chosen={code === current}
              title={ES.giros[code] ?? code}
              onPress={() => void pick(code)}
            />
          ))
        : null}
      {problem !== null ? (
        <Text style={{ fontSize: scale.bodySize, color: PALETTE.error }}>{problem}</Text>
      ) : null}
    </View>
  );
}

/**
 * ⚠️ `8g`, the owner's ruling of 2026-10-21: WHETHER THE SHOP'S PRICES ALREADY
 * INCLUDE IVA — *"we'll assume Sí, ya lo incluyen for everyone, changeable in
 * the settings."* `GiroPrincipal`'s shape: the answer on one line, *Cambiar*,
 * the two answers in the words the question was asked in, one tap saves.
 *
 * ⚠️ THE OWNER'S ALONE (`workspace_update`, `0001`). ⚠️ A CHANGE RE-READS EVERY
 * STORED PRICE under the new answer (ADR-035 §2.5): at 0%, which is every
 * starter-catalog product, nothing moves.
 */
function Iva({ workspaceId, included, mayChange }: { workspaceId: string; included: boolean; mayChange: boolean }) {
  const { scale } = useDensity();
  const { save, busy } = useSetPricesIncludeTax();
  const [open, setOpen] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function pick(next: boolean) {
    if (busy) return;
    setProblem(null);
    if (next !== included) {
      const failed = await save(workspaceId, next);
      if (failed !== null) {
        setProblem(failed);
        return;
      }
    }
    setOpen(false);
  }

  return (
    <View style={{ gap: scale.rowGap }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: scale.space }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: scale.smallSize, color: PALETTE.tintaApagada }}>{ES.onboarding.ivaQuestion}</Text>
          <Text style={{ fontSize: scale.bodySize, fontWeight: '600', color: PALETTE.tinta }}>
            {included ? ES.onboarding.ivaYes : ES.onboarding.ivaNo}
          </Text>
        </View>
        {mayChange ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => setOpen((now) => !now)}
            style={{ minHeight: scale.tapTarget, justifyContent: 'center', paddingHorizontal: scale.rowGap }}
          >
            <Text style={{ fontSize: scale.bodySize, fontWeight: '600', color: PALETTE.accion }}>
              {open ? ES.settings.mainGiro.done : ES.settings.mainGiro.change}
            </Text>
          </Pressable>
        ) : null}
      </View>
      {open ? (
        <>
          <Opcion chosen={included} title={ES.onboarding.ivaYes} subtitle={ES.onboarding.ivaHint} onPress={() => void pick(true)} />
          <Opcion chosen={!included} title={ES.onboarding.ivaNo} onPress={() => void pick(false)} />
        </>
      ) : null}
      {problem !== null ? <Text style={{ fontSize: scale.bodySize, color: PALETTE.error }}>{problem}</Text> : null}
    </View>
  );
}

/**
 * ⚠️ `8k` (`0058`): THE STORE'S ADDRESS — the owner's four required fields and
 * an optional colonia. Asked when a shop is created; every shop made before that
 * has none, and this is where it gives one. Te lo compro will not go without it.
 *
 * ⚠️ THE OWNER'S ALONE, as every other write to the store row is
 * (`location_update`, `0001`): a manager or a cashier reads the line and is
 * offered nothing to tap. ⚠️ The pilot's shops have one store each, so this is
 * the first store's; a second store's address waits for a second store.
 */
// ⚠️ `8q`, the owner's ruling of 2026-10-21: *"they can also set it in the
// Configuracion without opening Merma"* — so while the store has NO complete
// address anyone here may give it (`set_store_address`, `0069`); once it has
// one, changing it is the owner's, as before.
function Domicilio({ mayChange, onDirty }: { mayChange: boolean; onDirty: (dirty: boolean) => void }) {
  const { scale } = useDensity();
  const address = useStoreAddress();
  // ⚠️ `8g`, 2026-10-20, the offline report's round 3: WHETHER THE READ ARRIVED,
  // which `useStoreAddress`' `null` cannot say — it is also *no store*. The
  // address is not kept on the phone, so an offline start read as *Sin
  // dirección*; `addressLine` says *Se ve cuando haya señal* instead.
  const known = useStoreAddresses().data !== undefined;
  const online = useOnline();
  const { save, busy } = useSetStoreAddress();
  const [form, setForm] = useState<AddressForm | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  // ⚠️ `8g`: an address form open is typing the sheet must ask about before a back.
  useEffect(() => onDirty(form !== null), [form, onDirty]);

  const line = addressLine(address, known, online);

  async function guardar() {
    if (busy || form === null || address === null) return;
    setProblem(null);
    const issue = checkAddress(form);
    if (issue !== null) {
      setProblem(ES.address.issues[issue]);
      return;
    }
    const failed = await save(address.locationId, form);
    if (failed !== null) {
      setProblem(failed);
      return;
    }
    setForm(null);
  }

  return (
    <View style={{ gap: scale.rowGap }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: scale.space }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: scale.smallSize, color: PALETTE.tintaApagada }}>{ES.address.label}</Text>
          <Text style={{ fontSize: scale.bodySize, fontWeight: '600', color: PALETTE.tinta }}>{line}</Text>
        </View>
        {(mayChange || (known && !addressComplete(address))) && address !== null && form === null ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setProblem(null);
              setForm(addressForm(address));
            }}
            style={{ minHeight: scale.tapTarget, justifyContent: 'center', paddingHorizontal: scale.rowGap }}
          >
            <Text style={{ fontSize: scale.bodySize, fontWeight: '600', color: PALETTE.accion }}>
              {ES.address.change}
            </Text>
          </Pressable>
        ) : null}
      </View>
      {form !== null ? (
        <>
          <Direccion value={form} onChange={setForm} editable={!busy} />
          {problem !== null ? (
            <Text style={{ fontSize: scale.bodySize, color: PALETTE.error }}>{problem}</Text>
          ) : null}
          <BotonLleno label={ES.address.save} onPress={() => void guardar()} busy={busy} variante="principal" />
          <BotonLleno label={ES.address.cancel} onPress={() => setForm(null)} variante="discreto" />
        </>
      ) : null}
    </View>
  );
}

/** One store, ticked or not. Many may be chosen — `0028` takes an array. */
function Sucursal({
  option,
  chosen,
  onPress,
}: {
  option: LocationOption;
  chosen: boolean;
  onPress: () => void;
}) {
  return <Opcion chosen={chosen} title={option.name} onPress={onPress} />;
}

/** A filled control with its word beside its icon (C12.1). */
function Boton(props: {
  icon: 'account-plus' | 'check' | 'pencil' | 'share-variant';
  label: string;
  onPress: () => void;
  busy?: boolean;
}) {
  return <BotonLleno {...props} />;
}

/**
 * The code, which exists here and nowhere else, ever.
 *
 * ⚠️⚠️ `0028` STORES ONLY `sha256(normalize_workspace_code(token))`, so there is
 * no second look — no read recovers it and no column holds it. That is why the
 * sentence saying so is not fine print but the second line on the card, and why
 * `Enviar código` sits above `Listo`: the only safe way off this screen is
 * through the share sheet.
 *
 * ⚠️ AT `moneySize`, the token for "the number this mode exists for" — the same
 * decision the join code's render made one section up, for the same reason. It
 * is read aloud over WhatsApp by somebody holding a phone at arm's length.
 *
 * ⚠️ THE REPLACED LINE IS `atencion` AND NOT `error`, because nothing failed:
 * `0028` decision 6 replaces a live pending invite deliberately — *"send it
 * again is what a shop does"* — and the only person harmed is one holding a code
 * that has just stopped working. It is the one thing on this card a shopkeeper
 * would otherwise call a bug, and it is `P3`.
 */
function Emitido({
  issued,
  shopName,
  onDone,
}: {
  issued: InviteIssued;
  shopName: string;
  onDone: () => void;
}) {
  const { scale } = useDensity();
  const day = formatExpiry(issued.expiresAt);
  return (
    <View style={{ gap: scale.rowGap }}>
      <Text style={{ fontSize: scale.bodySize, fontWeight: '600', color: PALETTE.tinta }}>
        {ES.invite.issued.title}
      </Text>

      <Text
        style={{
          fontSize: scale.moneySize,
          fontWeight: '700',
          color: PALETTE.tinta,
          letterSpacing: scale.space / 4,
        }}
      >
        {groupedToken(issued.token)}
      </Text>

      <Text style={{ fontSize: scale.bodySize, color: PALETTE.tintaApagada }}>
        {ES.invite.issued.once}
      </Text>

      {/* ⚠️ OMITTED ENTIRELY WHEN THE DATE CANNOT BE READ, never rendered half.
          `formatExpiry` returns null rather than a string with NaN in it. */}
      {day !== null && (
        <Text style={{ fontSize: scale.bodySize, color: PALETTE.tintaApagada }}>
          {ES.invite.issued.expires(day)}
        </Text>
      )}

      {issued.replacedPending && (
        <Text style={{ fontSize: scale.bodySize, color: PALETTE.atencion }}>
          {ES.invite.issued.replaced}
        </Text>
      )}

      <Boton
        icon="share-variant"
        label={ES.invite.issued.share}
        onPress={() => {
          void Share.share({ message: inviteShareText(shopName, issued.token) }).catch(() => {});
        }}
      />
      <Pressable
        accessibilityRole="button"
        onPress={onDone}
        style={{ minHeight: scale.tapTarget, justifyContent: 'center', alignItems: 'center' }}
      >
        <Text style={{ fontSize: scale.bodySize, color: PALETTE.tintaApagada }}>
          {ES.invite.issued.done}
        </Text>
      </Pressable>
    </View>
  );
}
