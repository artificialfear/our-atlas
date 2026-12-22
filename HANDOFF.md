# HANDOFF: Our Atlas
A 3D scratch-off globe for Mat and Emily. Modelled on their paper scratch-off US map: a place is scratched when both have been there.

## Decisions (Dec 21, 2026)
Whole states and whole countries, plus pins for specific spots. Whole world. Postcard per place: when, note, photos. Both add from their own phones. GitHub Pages front end, Apps Script + shared Drive folder for storage. Name "Our Atlas" ("for now"). Flights and cruises shown in the first version. A cruise port stop is a full visit.

## Layout
- `src/` is the source; `npm run build` writes `index.html`, `app.js` (committed, served by Pages) and `artifact/` (preview page, not committed). No CDNs.
- `tools/build-geo.mjs` (`npm run geo`): borders to triangles on a unit sphere, `assets/regions.json` + `regions.bin`. Rings that cross the date line are unwrapped first; Antarctica is closed through the pole.
- `src/globe.js`: three.js. One land mesh with a region id per vertex; a 512x1 texture holds colour + visited per region. The place being scratched uses a 160x160 gold-thickness grid in its own flat projection (worn by distance rubbed; tune LAYER in globe.js, coin size BR and DONE in main.js; Mat wants it to feel like an achievement), so small states are as sharp as big ones.
- `src/routes.js` + `src/trips.js`: trips are records {t:'trip', mode, stops:[{n,lat,lon}]}. Ships are routed by A* on `assets/sea.bin`, a quarter-degree land grid; narrow straits and canals are opened by hand in `tools/build-places.mjs`, so add a line there if a route goes the long way round. City names: `assets/cities.json` (GeoNames, CC BY 4.0, via all-the-cities, population 25,000+, plus a hand list of cruise ports).
- `src/store.js`: IndexedDB first, then sync. Newest edit per record wins; each photo is its own record. Passcode is kept in localStorage.
- `apps-script/Code.gs`: standalone script. `setup()` makes the Drive folder and passcode.
- Pin search uses OpenStreetMap Nominatim from the browser (only when Search is pressed). Mocked in tests, not tried live.
- Satellite image: NASA Blue Marble (public domain), via the three-globe package. Borders: Natural Earth / US Census, via world-atlas and us-atlas.

- Logo photo: a photo record with of:'logo', synced like any other. Keep Mat and Emily's photo out of the repo; the repo is public.

- Installable: `manifest.webmanifest` + `sw.js` (network first, saved copy when offline). Add new assets to FILES in sw.js and raise the cache number.

## Tests
`npm run build && npm test`: two pretend phones against the real Code.gs with a stand-in for Drive.

## Live setup (Dec 21, 2026)
- Site: https://artificialfear.github.io/our-atlas/ (Pages, main, root).
- Apps Script project "Our Atlas Backend" on Mat's personal Gmail, Execute as Me, Anyone. Update by editing the existing deployment to a new version, never a new deployment. The address is in `config.js`.
- Passcode: run `showPasscode` in the script editor. It is not in this repo.

## Open items
- Try it on Mat's phone and Emily's iPhone: speed, feel of scratching, photo upload.
- Pin search (OpenStreetMap) has not been tried on the live site.
- Ideas Mat heard and has not decided on: both phones needed to scratch a place, a wishlist layer, an anniversary flythrough.
