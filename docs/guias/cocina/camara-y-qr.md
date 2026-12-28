# Wera Cocina — The camera that scans, and the QR

Moved word for word from `cocina/CLAUDE.md` on 2026-12-25; that file says when to read this one.

## The camera that scans, and a QR with no native module (`10.9c`)

G16 and the row: a camera module in the first public build, asked the first time she taps, the code typed when she refuses.

- **A QR is `@/lib/qr` + `@/ui/CodigoQR`**: `qrcode-generator` (MIT, no dependencies, plain JavaScript — measured first, as the row
  asked: no app has SVG and none is needed) says which squares are dark; each row's dark runs are one `View` each, black on white, in the
  four-square quiet zone, the square rounded to whole pixels. A code of Crockford's alphabet goes in QR's alphanumeric mode — 21 × 21 at
  level M; anything else (a link) as bytes. ⚠️ **`test/qr.test.ts` READS THE DRAWING BACK with a real decoder** — `zxing-wasm` (the
  reader `expo-camera`'s web half carries, a dev dependency pinned to the lockfile's copy, its WASM loaded from disk) — so a grid that
  would not scan is red. The poster (`10.9e-ii`, `@/lib/cartel` — `expo-print` takes HTML) draws the same grid as SVG `<rect>`s.
- **The camera is `@/ui/Escaner`**: a box on the screen, `CameraView` reading QR codes alone, the four corners and *Apunta a su código*
  over it. **What it shows is `@/lib/escaner`' `cajaDelEscaner`, a pure rule of the phone's answer**: never asked → a button (the tap
  asks); allowed — here or by *Tomar foto*, the same permission — → the camera at once; refused while the phone will ask again → why, and
  ask again; refused for good → why, and *Permitir la cámara en Ajustes* (coming back reads it again). `onLeido(texto)` says whether the
  code was the one wanted: `true` and the screen closes the camera; `false` says *Ese no es el código…* and keeps reading, one answer per
  code (it fires for every frame). ⚠️ **Nothing it sees is kept or sent** — the aviso's section 3 says so.
- ***Unirme a una cocina***: the camera above the typed box; a scan goes through the typed box's own rule (`codigoAlEscribir`, then
  `codigoCompleto`), so a scan is exactly what typing it would have been; the camera closes once the code is whole and opens again if the
  box is cleared.
- ⚠️ **To scan on the emulator** (`wera-android-36`, measured 2026-11-18): its back camera is `emulated` (a black picture) — boot it with
  `emulator -avd wera-android-36 -camera-back imagefile:<png> -no-snapshot-load`, the QR **small in the middle of a large white 4:3
  image** (`sips -p 1600 2133 --padColor FFFFFF`): with the QR filling the image, the emulator stretches it to the frame and nothing
  reads. ⚠️ `adb exec-out screencap` draws the camera's box BLACK — `adb emu screenrecord screenshot <file>` shows what the camera sees.
  The QR to hang there is the owner's own screen: a screenshot of *Invitar a alguien*, cropped (`sips --cropOffset`). Then *Unirme*
  reads it, the box fills, and the database names the kitchen.
