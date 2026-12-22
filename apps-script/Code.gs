/**
 * Our Atlas: private storage for the scratch-off globe.
 * Standalone Apps Script. Deploy as a web app: Execute as Me, Who has access: Anyone.
 * Run setup() once. It makes a Drive folder "Our Atlas" (share that folder with Emily) and a passcode.
 * Everything needs the passcode. Records live in atlas.json, photos as JPG files in the same folder.
 */
var MAX_PHOTO = 4 * 1024 * 1024, MAX_RECS = 500;

function setup() {
  var p = PropertiesService.getScriptProperties();
  if (!p.getProperty('FOLDER')) p.setProperty('FOLDER', DriveApp.createFolder('Our Atlas').getId());
  if (!p.getProperty('PASS')) p.setProperty('PASS', makePass_());
  var f = DriveApp.getFolderById(p.getProperty('FOLDER'));
  data_(f);
  Logger.log('Set up. Folder: ' + f.getUrl() + '. Run showPasscode to see the passcode.');
}

/** Run this one to see the passcode for both phones. */
function showPasscode() { Logger.log('Passcode: ' + PropertiesService.getScriptProperties().getProperty('PASS')); }

function makePass_() {
  var c = 'abcdefghjkmnpqrstuvwxyz23456789', out = '';
  var b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Utilities.getUuid());
  for (var i = 0; i < 12; i++) out += (i && i % 4 === 0 ? '-' : '') + c.charAt(((b[i] % 256) + 256) % 256 % c.length);
  return out;
}

function doGet() { return out_({ ok: true, app: 'Our Atlas' }); }

function doPost(e) {
  try {
    var b = JSON.parse(e.postData.contents), p = PropertiesService.getScriptProperties(), cache = CacheService.getScriptCache();
    // The right passcode always works; wrong guesses are capped so nobody can keep trying.
    if (!p.getProperty('PASS') || String(b.key || '').trim() !== p.getProperty('PASS')) {
      var n = Number(cache.get('bad') || 0);
      if (n < 30) cache.put('bad', String(n + 1), 600); else Utilities.sleep(3000);
      return out_({ ok: false, code: 'key', error: 'Wrong passcode.' });
    }
    var folder = DriveApp.getFolderById(p.getProperty('FOLDER'));
    if (b.action === 'sync') return out_(sync_(folder, b));
    if (b.action === 'putPhoto') return out_(putPhoto_(folder, b));
    if (b.action === 'getPhoto') return out_(getPhoto_(folder, b));
    return out_({ ok: false, error: 'Unknown action.' });
  } catch (err) {
    console.error(err && err.stack || err);
    return out_({ ok: false, error: 'Something went wrong. Try again.' });
  }
}

function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function data_(folder) {
  var it = folder.getFilesByName('atlas.json');
  return it.hasNext() ? it.next() : folder.createFile('atlas.json', JSON.stringify({ rev: 0, recs: {} }), 'application/json');
}

/** Newest edit of each record wins. Each saved record gets a revision number so phones only download what is new. */
function sync_(folder, b) {
  var recs = b.recs || [];
  if (!Array.isArray(recs) || recs.length > MAX_RECS) return { ok: false, error: 'Too much at once.' };
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var file = data_(folder), d = JSON.parse(file.getBlob().getDataAsString()), changed = false, gone = [];
    recs.forEach(function (r) {
      var c = clean_(r), old = c && d.recs[c.id];
      if (!c || (old && old.u >= c.u)) return;
      c.rev = ++d.rev; d.recs[c.id] = c; changed = true;
      if (c.t === 'photo' && c.del) gone.push(c.id);
    });
    if (changed) file.setContent(JSON.stringify(d));
    gone.forEach(function (id) { var it = folder.getFilesByName(id + '.jpg'); while (it.hasNext()) it.next().setTrashed(true); });
    var since = Number(b.since) || 0;
    if (since > d.rev) since = 0;
    return { ok: true, rev: d.rev, recs: Object.keys(d.recs).map(function (k) { return d.recs[k]; }).filter(function (r) { return r.rev > since; })
      .map(function (r) { var o = {}; Object.keys(r).forEach(function (k) { if (k !== 'rev') o[k] = r[k]; }); return o; }) };
  } finally { lock.releaseLock(); }
}

function idOk_(id) { return /^[A-Za-z0-9-]{3,60}$/.test(String(id)); }

function clean_(r) {
  if (!r || !idOk_(r.id) || ['place', 'pin', 'photo', 'trip'].indexOf(r.t) < 0 || !(r.u > 0)) return null;
  var o = { id: String(r.id), t: r.t, u: Math.min(Number(r.u), Date.now() + 86400000) };
  ['when', 'name'].forEach(function (k) { if (r[k] != null) o[k] = String(r[k]).slice(0, 200); });
  if (r.note != null) o.note = String(r.note).slice(0, 20000);
  ['of', 'region'].forEach(function (k) { if (idOk_(r[k])) o[k] = r[k]; });
  ['lat', 'lon', 'at', 'up'].forEach(function (k) { if (typeof r[k] === 'number' && isFinite(r[k])) o[k] = r[k]; });
  if (r.t === 'trip') {
    o.mode = r.mode === 'cruise' ? 'cruise' : 'flight';
    o.stops = (Array.isArray(r.stops) ? r.stops : []).slice(0, 60).filter(function (x) { return x && isFinite(x.lat) && isFinite(x.lon); })
      .map(function (x) { return { n: String(x.n || '').slice(0, 120), lat: Number(x.lat), lon: Number(x.lon) }; });
  }
  ['on', 'del'].forEach(function (k) { if (r[k] != null) o[k] = !!r[k]; });
  return o;
}

function putPhoto_(folder, b) {
  if (!idOk_(b.id) || typeof b.data !== 'string' || b.data.length > MAX_PHOTO * 1.4) return { ok: false, error: 'That photo is too big.' };
  if (!folder.getFilesByName(b.id + '.jpg').hasNext())
    folder.createFile(Utilities.newBlob(Utilities.base64Decode(b.data), 'image/jpeg', b.id + '.jpg'));
  return { ok: true };
}

function getPhoto_(folder, b) {
  var it = idOk_(b.id) ? folder.getFilesByName(b.id + '.jpg') : null;
  if (!it || !it.hasNext()) return { ok: false, error: 'Photo not found.' };
  return { ok: true, data: Utilities.base64Encode(it.next().getBlob().getBytes()) };
}
