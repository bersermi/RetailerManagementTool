// ============================================================================
// HER WAY OUT: *CERRAR SESIÓN* AND *ELIMINAR MI CUENTA*. Plan task `10.5-iii-b`.
//
// Drawn at the foot of the one screen a signed-in neighbour stands on
// (`(vecino)/index`). Apple's rule 5.1.1(v) and Play's account-deletion rule ask
// that an account an app made can be deleted inside it. ⚠️ WERA COCINA'S BLOCK,
// COPIED (`cocina/src/ui/Salidas.tsx`, plan `10.4b-iii-c`, itself Wera's welcome
// screen, `app/src/app/(onboarding)/bienvenida.tsx`, plans `5R-k` and `10.4b-i`)
// — the owner's ruling of 2026-11-04: the way out kept quiet at the bottom,
// every business that goes named, each one's name typed, and a login that owns
// nothing just confirms. Cut to an app where no business is open.
//
// ⚠️ IT DECIDES NOTHING. What goes, in what order, each box's label, whether the
// names match and the body sent are `@/api/account`'s; what Apple's sheet means
// is `@/auth/apple`'s; the round trips are `@/api/hooks`'.
//
// ⚠️ *ELIMINAR MI CUENTA* IS OFFERED ONCE WHAT GOES IS KNOWN, as Wera's is: the
// wrong warning is the one that matters, so with no answer yet — or no signal —
// there is nothing to tap. *Cerrar sesión* is always there.
// ⚠️ SINCE `10.9e-iii` THE REWARDS SHE WOULD LOSE: her loyalty cards' rewards still to claim and her stamps
// going, named by kitchen (`@/lib/tarjeta`'s `alEliminarDe`) — said, never a block (`0085` deletes them).
// ⚠️ SINCE `10.9p-ii-a` NO *CERRAR SESIÓN* ON A LOGIN WITH NO DATA (the approved mockup): nobody can sign into it
// again, so signing out would lose her stamps with no warning. *Eliminar mi cuenta* stays, and says what goes.
// ============================================================================

import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { confirmWords, deleteArgs, deletionFrom, namesReady, pendingIds, takesAShop, typedLabel, type Typed } from '@/api/account';
import { useBusinessesThatGo, useDeleteMyAccount, useTarjetas } from '@/api/hooks';
import { useAuth } from '@/auth/AuthProvider';
import { sinDatos } from '@/auth/sinCuenta';
import { alEliminarDe } from '@/lib/tarjeta';
import { ES } from '@/strings';
import { PALETTE, SIZE } from '@/theme/palette';
import { ESQUINA } from '@/theme/density';
import { BotonLleno } from '@/ui/BotonLleno';
import { Campo } from '@/ui/Campo';

export function Salidas() {
  const { session, signOut } = useAuth();
  const goes = useBusinessesThatGo();
  const { remove, busy: removing } = useDeleteMyAccount();
  const [signingOut, setSigningOut] = useState(false);
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState<Typed>({});
  const [problem, setProblem] = useState<string | null>(null);
  const deletion = deletionFrom(goes);
  // `10.9e-iii`: her loyalty cards — what goes with the account of them, said before she confirms (never a block).
  const tarjetas = useTarjetas();
  const tarjeta = alEliminarDe(tarjetas.data);
  // ⚠️ The card's line must be there before she can confirm (the deletion page promises it): *Eliminar mi cuenta* waits
  // for her cards as it waits for what goes — a read that fails says nothing, and the database answers last.
  const cardsLeidas = tarjetas.data !== undefined || tarjetas.isError;
  const ready = namesReady(deletion, typed);

  async function leave() {
    if (signingOut || removing) return;
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
    }
  }

  // The message is cleared when the next attempt starts, not when a box changes.
  async function confirm() {
    if (removing || !ready) return;
    setProblem(null);
    setProblem(await remove(deleteArgs(deletion, typed), pendingIds(deletion)));
  }

  function cancel() {
    setOpen(false);
    setProblem(null);
    setTyped({});
  }

  const words = { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta } as const;
  const quiet = { fontSize: SIZE.bodySize, color: PALETTE.tintaApagada } as const;
  const row = { minHeight: SIZE.tapTarget, justifyContent: 'center', alignItems: 'center' } as const;

  return (
    <View style={{ gap: SIZE.space }}>
      {!sinDatos(session?.user) && (
        <BotonLleno variante="discreto" label={ES.auth.signOut} busy={signingOut} onPress={() => void leave()} />
      )}

      {!open ? (
        deletion.kind !== 'unknown' && cardsLeidas && (
          <Pressable accessibilityRole="button" onPress={() => setOpen(true)} style={row}>
            <Text style={quiet}>{ES.account.open}</Text>
          </Pressable>
        )
      ) : (
        <View style={{ gap: SIZE.rowGap }}>
          {deletion.kind === 'deletes' ? (
            <>
              <Text style={words}>{ES.account.businessesWarning(deletion.businesses.length)}</Text>
              <View>
                {deletion.businesses.map((business) => (
                  <Text key={business.id} style={{ ...words, fontWeight: '600' }}>
                    {`• ${ES.account.businessLine(business.name, business.kind)}`}
                  </Text>
                ))}
              </View>
              {takesAShop(deletion) && <Text style={quiet}>{ES.account.shopRecords}</Text>}
              {deletion.businesses.map((business) => (
                <Campo
                  key={business.id}
                  label={typedLabel(business)}
                  value={typed[business.id] ?? ''}
                  onChangeText={(text) => setTyped((before) => ({ ...before, [business.id]: text }))}
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!removing}
                />
              ))}
            </>
          ) : (
            <Text style={words}>{sinDatos(session?.user) ? ES.account.sinGuardarWarning : ES.account.aloneWarning}</Text>
          )}

          {tarjeta !== null && <Text style={quiet}>{tarjeta}</Text>}

          {problem !== null && (
            <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.error }}>{problem}</Text>
          )}

          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: removing || !ready }}
            disabled={removing || !ready}
            onPress={() => void confirm()}
            style={{
              ...row,
              borderWidth: 1,
              borderColor: ready ? PALETTE.error : PALETTE.linea,
              borderRadius: ESQUINA.boton,
            }}
          >
            <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: ready ? PALETTE.error : PALETTE.tintaApagada }}>
              {removing ? ES.account.working : confirmWords(deletion)}
            </Text>
          </Pressable>

          <Pressable accessibilityRole="button" disabled={removing} onPress={cancel} style={row}>
            <Text style={quiet}>{ES.account.cancel}</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}
