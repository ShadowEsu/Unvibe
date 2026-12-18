# Bundled fonts

Every font the renderer windows use ships inside the app, so no window asks Google Fonts or any other CDN for type. The files are copied unmodified from each family's upstream release or repository at a pinned commit. Nothing is subset, converted or renamed. Each family's licence is the `OFL.txt` beside its files (SIL Open Font License 1.1). None of these licences declares a Reserved Font Name. If you subset a file later, check the licence again first, because a modified font with a Reserved Font Name has to be renamed.

`scripts/build.mjs` copies this folder to `dist/renderer/fonts/`, and electron-builder packs `dist/**` into the app, so the `OFL.txt` files and this list ship with the fonts. `shared/fonts.css` declares the faces.

| File | Upstream source | Version | Bytes | sha256 |
| --- | --- | --- | --- | --- |
| `inter/InterVariable.woff2` | `web/InterVariable.woff2` in https://github.com/rsms/inter/releases/download/v4.1/Inter-4.1.zip | release v4.1 (font version 4.001) | 352240 | `693b77d4f32ee9b8bfc995589b5fad5e99adf2832738661f5402f9978429a8e3` |
| `inter/OFL.txt` | `LICENSE.txt` in the same zip | release v4.1 | 4380 | `262481e844521b326f5ecd053e59b98c8b2da78c8ee1bdbb6e8174305e54935a` |
| `jetbrains-mono/JetBrainsMono[wght].ttf` | `fonts/variable/JetBrainsMono[wght].ttf` in https://github.com/JetBrains/JetBrainsMono/releases/download/v2.304/JetBrainsMono-2.304.zip (the release has no variable woff2) | release v2.304 (commit `cd5227bd1f61dff3bbd6c814ceaf7ffd95e947d9`) | 303144 | `662a196d58f1183bf2d77428b6d5283fe3f45161ab021bea4036bc98e5cac016` |
| `jetbrains-mono/OFL.txt` | `OFL.txt` in the same zip | release v2.304 | 4399 | `30f0c136e3c88e422d0791acd97238870f9054a9729bc34cf2ff0d4ed8cac4ad` |
| `newsreader/Newsreader[opsz,wght].ttf` | https://github.com/google/fonts/blob/8f0bd9221b9358fc2dca3cd8919ae95050546be7/ofl/newsreader/Newsreader%5Bopsz,wght%5D.ttf (Google Fonts' build of https://github.com/productiontype/Newsreader) | commit `8f0bd9221b9358fc2dca3cd8919ae95050546be7` | 451664 | `8a08d13f8a6c0d51be379a60af84f945f65369a67e509ee3c3bdcc421254d7c1` |
| `newsreader/OFL.txt` | https://github.com/google/fonts/blob/8f0bd9221b9358fc2dca3cd8919ae95050546be7/ofl/newsreader/OFL.txt | commit `8f0bd922` | 4394 | `fdfad38143ec470553cae82a1e45320bdd1b9ec70415d37bd0171051d8a4ded8` |

Zip checksums: `Inter-4.1.zip` sha256 `9883fdd4a49d4fb66bd8177ba6625ef9a64aa45899767dde3d36aa425756b11e`; `JetBrainsMono-2.304.zip` sha256 `6f6376c6ed2960ea8a963cd7387ec9d76e3f629125bc33d1fdcd7eb7012f7bbf`.


v8 (ledger 691) uses three families: Inter for the interface and reading text, Newsreader only for an answer's one-line summary (its optical-size axis follows the size, so the 20 px summary gets its 20 cut), and JetBrains Mono for code, line pills and key caps. 0.1.57's Bricolage Grotesque, Instrument Serif and Source Serif 4 files are gone with the v8 type.

`test/rendererNoRemoteOrigins.test.ts` fails if any renderer HTML or CSS points at a remote origin, if any CSP allows a host or lacks `default-src 'none'`, or if `fonts.css` points at a font file that isn't here.
