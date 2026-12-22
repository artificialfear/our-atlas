# HANDOFF: Our Atlas
A 3D scratch-off globe for Mat and Emily. Modelled on their paper scratch-off US map: a place is scratched when both have been there.

## Decisions (Dec 21, 2026)
Whole states and whole countries, plus pins for specific spots. Whole world. Postcard per place: when, note, photos. Both add from their own phones. GitHub Pages front end, Apps Script + shared Drive folder for storage. Name "Our Atlas" ("for now").

## Layout
- `src/` is the source; `npm run build` writes `index.html`, `app.js` (committed, served by Pages) and `artifact/` (preview page, not committed). No CDNs.
- `tools/build-geo.mjs` (`npm run geo`): borders to triangles on a unit sphere, `assets/regions.json` + `regions.bin`. Rings that cross the date line are unwrapped first; Antarctica is closed through the pole.
- `src/globe.js`: three.js. One land mesh with a region id per vertex; a 512x1 texture holds colour + visited per region. The place being scratched uses a 1024 px mask in its own flat projection, so small states are as sharp as big ones.
- `src/store.js`: IndexedDB first, then sync. Newest edit per record wins; each photo is its own record. Passcode is kept in localStorage.
- `apps-script/Code.gs`: standalone script. `setup()` makes the Drive folder and passcode.
- Pin search uses OpenStreetMap Nominatim from the browser (only when Search is pressed). Mocked in tests, not tried live.
- Satellite image: NASA Blue Marble (public domain), via the three-globe package. Borders: Natural Earth / US Census, via world-atlas and us-atlas.

## Tests
`npm run build && npm test`: two pretend phones against the real Code.gs with a stand-in for Drive.

## Open items
1. Create repo artificialfear/our-atlas, push, turn on Pages.
2. Create the Apps Script project, run `setup()`, deploy (Execute as Me, Anyone), share the Drive folder with Emily, put the /exec address in `config.js`, build again.
3. Try it on Mat's phone and Emily's iPhone: speed, feel of scratching, photo upload.
