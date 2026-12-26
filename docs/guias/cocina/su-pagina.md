# Wera Cocina — Her page and her photos

Moved word for word from `cocina/CLAUDE.md` on 2026-12-25; that file says when to read this one.

- **Her page in Itacate and her photos** (`10.5-ii`, proposal B, the owner's ruling of 2026-11-01): *Tu página en
  Itacate* (`/pagina`, from *Mi cocina*) — the page's head live (`@/ui/Portada`), a cover, six colours, one
  sentence, her logo, her Google Maps link — and a photo per dish on *Publicar* (`@/ui/Renglon`), *Repetir* sending the
  same path again. `@/api/pagina` is the table and its door (`set_kitchen_page`, ⚠️ **sent only what she changed** —
  `pagePatch` — so a field a later build adds is never erased by this one) and every default: her trade's colour and
  drawing (`POR_GIRO`), her initials (`kitchenInitials`: *Fonda Doña Mari* is `DM`). `@/api/fotos` is the bucket and
  ⚠️⚠️ **the files' names, a contract with Itacate (`10.5-iv`)**: each picture is a folder `<kitchen>/<uuid>` of two
  JPEGs, `720.jpg` and `160.jpg`, the number the shorter side — the cover 16:9, the logo and a dish square. A new photo
  is a new path, made when it is taken, so a retry finds its file (409, `alreadyStored`); the files go up BEFORE what
  names them is sent. ⚠️ **`@/lib/foto` is the one module that opens the camera or the gallery** (Wera's
  `@/capture/photo`, twinned): the gallery is the system picker, which needs no permission (`photosPermission` stays
  `false`); every photo is cut, resized and re-encoded, which strips where it was taken; the bytes come back as base64
  from the manipulator, because `expo-file-system` is only `expo`'s own dependency here. A saved photo is drawn by
  `expo-image` with her token in a header (`@/ui/Foto`, `photoRequest`), its disk cache never stale. Her trade's drawing
  (and, since `11.10-ii`, her screens' with nothing yet) is `brand/dibujos/`'s picture — black, at 1×–3×, tinted by
  the screen (no app has SVG): `src/marca/dibujos/`, byte for byte (`test/dibujos.test.ts`), drawn there by
  `brand/render-dibujos.sh`. The old flat ones (`render.sh giros`, never the script's default run, which re-draws the
  icon and the launch screen, both native) are the neighbours' map pins alone. ⚠️ **A deleted kitchen's photos stay in the bucket** until
  `docs/runbooks/delete-orphan-photos.sh` deletes them — the aviso promises within 30 days. ⚠️ **Since `10.9i-ii`
  (`0090`) a photo is opened outside her kitchen only while Itacate shows it, and her kitchen deletes one nothing
  names**: after *Guardar* lands, the cover or logo it replaced or removed (`picturesToDelete`, from the page the
  database answered); after *Deshacer*, the undone promotion's photo, once it is gone from her list — both through
  `deletePictures`, one call, never waited on and never throwing (the database refuses whatever something still names,
  and the runbook takes what is left after a day). A dish's photo is never deleted here: every offer keeps naming it.
