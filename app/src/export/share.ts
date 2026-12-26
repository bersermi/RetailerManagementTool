// ============================================================================
// THE ONE MODULE THAT TURNS A DOCUMENT INTO A FILE AND HANDS IT TO THE PHONE.
// Plan task `5g-iii`, and the first native capability this app has added since
// `expo-network` at `5c-ii-b-2`.
//
// ⚠️⚠️ ONE MODULE HOLDS THE IMPORTS AND EVERYTHING ELSE ASKS IT, WHICH IS THE
// ARRANGEMENT §2.11's CONNECTIVITY ROW ALREADY SPELLS OUT: *"One module holds
// the import; everything else reads the signal."* Here the reason is not a
// duplicated subscription but a duplicated FAILURE MODE — `printToFileAsync` and
// `shareAsync` each fail in their own way on each platform, and a screen that
// called them directly would decide what a failure means inside a `.tsx`, which
// is where `R9` says no instrument in this repository can look.
//
// ⚠️⚠️ THE DEPENDENCIES ARE NEW AND NO WORKFLOW COMPILES THEM, AND THAT IS
// WRITTEN HERE BECAUSE IT IS THIS FILE'S RISK. `app.yml` is a typecheck, a
// Vitest suite and the document guards; `app/ios/` is not committed at all, so a
// native module can be added and every check stays green
// ([[no-ci-compiles-the-native-app]]). `5c-ii-b-2` proved what that costs: the
// netinfo → `expo-network` swap left a Pods target pointing at a deleted path and
// the next device build failed on a file nobody had touched. **So `pod install`
// runs before `xcodebuild`, and the bound on this feature is a device build
// rather than a green tick.** ADR-035 §2.11's stack row carries the same
// sentence where an architecture reader will find it.
//
// ----------------------------------------------------------------------------
// ⚠️ WHY THESE TWO LIBRARIES
// ----------------------------------------------------------------------------
// `expo-print` is the only thing in the Expo SDK that produces a PDF at all:
// `printToFileAsync({ html })` renders through the platform's own web view and
// writes a file into the app's cache. `expo-sharing` is what presents the share
// sheet the owner asked for — *"You can share the 'view' as a PDF"* — and it is
// the portable half of that: React Native's built-in `Share` takes a `url` on
// iOS and a `message` only on Android, so a shopkeeper on the pilot's two
// Androids would get a link she cannot open.
//
// ⚠️ THEY ARE BOTH FIRST-PARTY EXPO MODULES ON THE SAME `~57.0.x` LINE AS EVERY
// OTHER DEPENDENCY HERE, which is the property that makes this a small change
// rather than a new ecosystem — `expo install` picks the version that matches
// the installed SDK, and the alternatives (`react-native-html-to-pdf`,
// `react-native-share`) are third-party, unmaintained on this RN version, or
// both.
//
// ⚠️ NOTHING IS PERSISTED. `printToFileAsync` writes into the CACHE directory,
// which the OS may reclaim, and that is correct: the document is derived from the
// ledger on every tap, so a stale copy is worse than no copy.
//
// ⚠️⚠️ `expo-file-system` IS A DEPENDENCY SINCE `7d` — THIS HEADER SAID IT WAS
// NOT, AND WHY. A PDF is written by `expo-print`; a CSV is text, and text needs a
// file to be shared as one. It writes into the same CACHE directory, under a
// readable name, and **it added no native code to the build**: `expo` itself
// depends on `expo-file-system`, so `ExpoFileSystem` was already in
// `Podfile.lock` before this row declared it. The dependency is declared so the
// import is honest, not because the build changed.
// ============================================================================

import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import type { PaperUnit } from '@/export/estadoHtml';

/** What a 72nd of an inch is called on this phone's printed page — `estadoHtml`'s header says why. */
export const PAPER_UNIT: PaperUnit = Platform.OS === 'ios' ? 'px' : 'pt';

/**
 * What happened, as a KEY of `ES.costs` and never as Spanish (`R4`, the shape
 * `src/auth/errors.ts` established and `costNote` repeated).
 *
 * ⚠️ `unavailable` AND `failed` ARE KEPT APART BECAUSE THE SHOPKEEPER CAN ACT ON
 * ONE OF THEM. *There is no share sheet on this device* is permanent and the
 * answer is *read the table below*; *the file could not be made* is worth one
 * more tap. Collapsing them would tell her to retry something that cannot work,
 * or to give up on something that would work the second time.
 */
export type ShareOutcome = 'shared' | 'unavailable' | 'failed';

/**
 * Render this HTML to a PDF and offer it to whatever the phone can send it with.
 *
 * ⚠️⚠️ `isAvailableAsync` IS CHECKED **FIRST**, BEFORE THE FILE IS MADE. Printing
 * first would spend a second or two of a low-end Android's time producing a
 * document that then has nowhere to go — and the screen would have shown
 * *Preparando el PDF…* for that whole time before saying it cannot share. The
 * order of these two calls is the difference between a useless wait and an
 * immediate answer.
 *
 * ⚠️ A CANCELLED SHARE SHEET IS `shared`, NOT `failed`, AND THAT IS DELIBERATE.
 * Neither platform reports the difference between *sent* and *dismissed*
 * reliably, so there is nothing honest to say — and a shopkeeper who chose not
 * to send the file does not need to be told she failed at something. **This is
 * the one place this module deliberately knows less than it appears to**, said
 * out loud because the type would otherwise imply a confirmation the OS never
 * gave (§2.6's rule about never showing a confirmation the source did not give,
 * pointed at a share sheet instead of at a database).
 *
 * ⚠️ `name` IS THE SHARE SHEET'S TITLE. `expo-print` gives the file a random stem, so a
 * caller that wants a readable one passes `fileName`, which has to be a safe name already
 * (`statementFileName`); without it the file keeps the random one.
 */
export async function shareHtmlAsPdf(html: string, name: string, fileName?: string): Promise<ShareOutcome> {
  try {
    const can = await Sharing.isAvailableAsync();
    if (!can) return 'unavailable';
    // ⚠️ `textZoom` 100: an Android set to large letters would grow the page's words out of
    // rows of a fixed height. ⚠️ No margins of the phone's own: the page brings its own.
    const { uri: made } = await Print.printToFileAsync({
      html,
      textZoom: 100,
      margins: { top: 0, right: 0, bottom: 0, left: 0 },
    });
    const uri = fileName === undefined ? made : named(made, fileName);
    await Sharing.shareAsync(uri, {
      // ⚠️ BOTH, BECAUSE THE TWO PLATFORMS READ DIFFERENT ONES. Android goes by
      // the MIME type and iOS by the UTI; giving only one makes the other
      // platform offer the file as an opaque blob that half the targets refuse.
      mimeType: 'application/pdf',
      UTI: 'com.adobe.pdf',
      dialogTitle: name,
    });
    return 'shared';
  } catch {
    // ⚠️ THE CONSOLE IS NOT WRITTEN TO AND THE SCREEN GETS A KEY, which is
    // `reported`'s rule inverted on purpose: a failed print is not a contract
    // mismatch of ours, it is a phone that could not do a thing. There is
    // nothing here for a developer to read that the shopkeeper's retry does not
    // settle.
    return 'failed';
  }
}

/** The file under a readable name, beside the CSV. ⚠️ If it cannot be renamed it is still sent. */
function named(uri: string, fileName: string): string {
  try {
    const file = new File(Paths.cache, fileName);
    if (file.exists) file.delete();
    new File(uri).copySync(file);
    return file.uri;
  } catch {
    return uri;
  }
}

/**
 * Write this CSV into the cache under `fileName` and offer it to whatever the
 * phone can send it with. Plan task `7d`.
 *
 * ⚠️ `isAvailableAsync` FIRST, `shareHtmlAsPdf`'s order and for its reason.
 *
 * ⚠️ THE NAME IS THE CALLER'S AND IS READABLE — `movimientos-2026-09.csv` —
 * and the PDF gets its own by a copy (`named`).
 * `overwrite` because a second tap for the same month is the same file.
 *
 * ⚠️ `text/csv` AND `public.comma-separated-values-text`, both, for the reason
 * the PDF passes both: Android reads the MIME type and iOS the UTI.
 */
export async function shareCsv(csv: string, fileName: string, title: string): Promise<ShareOutcome> {
  try {
    const can = await Sharing.isAvailableAsync();
    if (!can) return 'unavailable';
    const file = new File(Paths.cache, fileName);
    file.create({ overwrite: true });
    file.write(csv);
    await Sharing.shareAsync(file.uri, {
      mimeType: 'text/csv',
      UTI: 'public.comma-separated-values-text',
      dialogTitle: title,
    });
    return 'shared';
  } catch {
    return 'failed';
  }
}
