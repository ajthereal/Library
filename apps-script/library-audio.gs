// Library natural voice (Kokoro audio). Add this as a new file named library-audio in your AJHQ Apps Script project.
// It keeps everything in your Google Drive folder "Library Audio": the book text the voice reads (job.json),
// the MP3 files and their timing maps. Nothing goes into the public GitHub repo.
//
// Who may call it:
//   - the Library app, with your usual secret code (TOKEN);
//   - the free GitHub runner that makes the audio, with the audio key (Library makes it in Settings > Natural voice).
// It needs two hook lines in apps-script.gs (already in the copy Library ships), one at the top of doGet and one
// at the top of doPost, so these requests are answered before the usual secret-code check.

const LA_REPO = 'ajthereal/library';

function laFolder_() {
  const p = PropertiesService.getScriptProperties(), id = p.getProperty('LIBAUDIO_FOLDER');
  if (id) { try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) {} }
  const it = DriveApp.getFoldersByName('Library Audio'), f = it.hasNext() ? it.next() : DriveApp.createFolder('Library Audio');
  p.setProperty('LIBAUDIO_FOLDER', f.getId());
  return f;
}
function laSafe_(s) { return /^[A-Za-z0-9_\-]{1,120}$/.test(String(s || '')); }
function laBook_(folder, create) {
  if (!laSafe_(folder)) throw new Error('bad folder name');
  const root = laFolder_(), it = root.getFoldersByName(folder);
  if (it.hasNext()) return it.next();
  return create ? root.createFolder(folder) : null;
}
function laFile_(dir, name) { const it = dir.getFilesByName(name); return it.hasNext() ? it.next() : null; }
function laPut_(dir, name, blob) {
  const old = laFile_(dir, name);
  const f = dir.createFile(blob.setName(name));
  if (old) old.setTrashed(true); // a newer copy replaces the older one
  return f;
}
function laReadJson_(f) { try { return JSON.parse(f.getBlob().getDataAsString()); } catch (e) { return null; } }
function laKeyOk_(k) { const s = PropertiesService.getScriptProperties().getProperty('LIBAUDIO_KEY'); return !!s && typeof k === 'string' && k.length >= 24 && k === s; }
function laTokOk_(t) { return typeof TOKEN !== 'undefined' && t === TOKEN; }

// What is done for one book: chapters with a finished map, their MP3 file ids, and any error.
function laState_(folder) {
  const dir = laBook_(folder, false);
  if (!dir) return { ok: true, job: false, done: [] };
  const files = {}, it = dir.getFiles();
  while (it.hasNext()) { const f = it.next(); files[f.getName()] = f; }
  const done = [];
  Object.keys(files).forEach(n => {
    const m = /^c(\d+)\.json$/.exec(n); if (!m) return;
    const map = laReadJson_(files[n]); if (!map || !map.segs) return;
    const segs = map.segs.map(s => { const f = files['c' + m[1] + '-s' + s.k + '.mp3']; return f ? f.getId() : ''; });
    if (segs.some(x => !x)) return;
    done.push({ c: +m[1], map: files[n].getId(), segs: segs, ts: files[n].getLastUpdated().getTime() });
  });
  done.sort((a, b) => a.c - b.c);
  const job = files['job.json'] ? laReadJson_(files['job.json']) : null;
  const err = files['error.txt'] ? files['error.txt'].getBlob().getDataAsString().slice(0, 400) : '';
  return { ok: true, job: !!job, total: job ? job.chapters.length : 0, chs: job ? job.chapters.map(c => c.c) : [], ts: job ? job.ts : 0, done: done, error: err, started: job ? job.started || 0 : 0 };
}
// Oldest job that still has chapters without a finished map. Returns only the chapters still to make.
function laNext_(full) {
  const root = laFolder_(), it = root.getFolders(), jobs = [];
  while (it.hasNext()) {
    const d = it.next(), jf = laFile_(d, 'job.json'); if (!jf) continue;
    const job = laReadJson_(jf); if (!job || !job.chapters) continue;
    const have = {}, fi = d.getFiles();
    while (fi.hasNext()) { const m = /^c(\d+)\.json$/.exec(fi.next().getName()); if (m) have[+m[1]] = 1; }
    const left = job.chapters.filter(c => !have[c.c]);
    if (left.length) jobs.push({ d: d, job: job, left: left });
  }
  if (!jobs.length) return { ok: true, job: null, waiting: 0 };
  jobs.sort((a, b) => (a.job.ts || 0) - (b.job.ts || 0));
  const j = jobs[0];
  if (!full) return { ok: true, waiting: j.left.length };
  if (!j.job.started) { // the runners all ask at once: only one of them notes the start time
    const lock = LockService.getScriptLock();
    if (lock.tryLock(10000)) {
      try { const jf = laFile_(j.d, 'job.json'), cur = jf && laReadJson_(jf); if (cur && !cur.started) { cur.started = Date.now(); laPut_(j.d, 'job.json', Utilities.newBlob(JSON.stringify(cur), 'application/json')); } }
      finally { lock.releaseLock(); }
    }
  }
  const err = laFile_(j.d, 'error.txt'); if (err) err.setTrashed(true);
  return { ok: true, job: { folder: j.d.getName(), voice: j.job.voice, chapters: j.left } };
}
// Starts the GitHub runner straight away if the GitHub token in Script Properties may do that for the Library repo.
// If not, the runner still checks every 10 minutes by itself.
function laKick_() {
  const t = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN');
  if (!t) return 'soon';
  try {
    const r = UrlFetchApp.fetch('https://api.github.com/repos/' + LA_REPO + '/dispatches', { method: 'post', muteHttpExceptions: true, contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + t, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'library-audio' },
      payload: JSON.stringify({ event_type: 'make-audio' }) });
    return r.getResponseCode() === 204 ? 'now' : 'soon';
  } catch (e) { return 'soon'; }
}
function laFileGet_(id, part) {
  const f = DriveApp.getFileById(id), root = laFolder_().getId();
  let ok = false; const ps = f.getParents();
  while (ps.hasNext()) { const gp = ps.next().getParents(); while (gp.hasNext()) if (gp.next().getId() === root) ok = true; }
  if (!ok) return { error: 'not-in-folder' };
  const size = f.getSize(), CH = 3 * 1024 * 1024, n = Math.max(1, Math.ceil(size / CH));
  if (part < 0 || part >= n) return { error: 'bad-request' };
  if (n === 1) return { n: 1, part: 0, size: size, data: Utilities.base64Encode(f.getBlob().getBytes()) };
  const a = part * CH, b = Math.min(size, a + CH) - 1;
  const r = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + id + '?alt=media', { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken(), Range: 'bytes=' + a + '-' + b }, muteHttpExceptions: true });
  if (r.getResponseCode() >= 300) return { error: 'server', message: 'Drive answered ' + r.getResponseCode() };
  return { n: n, part: part, size: size, data: Utilities.base64Encode(r.getContent()) };
}

// GET ?name=_libaudio&op=...  (hooked at the top of doGet)
function libAudioGet_(q) {
  try {
    if (laTokOk_(q.token)) {
      if (q.op === 'state') return laState_(q.folder);
      if (q.op === 'file') return laFileGet_(q.id, Number(q.part) || 0);
      if (q.op === 'check') return { ok: true, key: !!PropertiesService.getScriptProperties().getProperty('LIBAUDIO_KEY') };
      return { error: 'bad-request' };
    }
    if (laKeyOk_(q.key)) {
      if (q.op === 'peek') return laNext_(false);
      if (q.op === 'next') return laNext_(true);
      return { error: 'bad-request' };
    }
    return { error: 'token' };
  } catch (e) { return { error: 'server', message: String(e && e.message || e) }; }
}
// POST {app:'libaudio', op:...}  (hooked at the top of doPost)
function libAudioPost_(b) {
  try {
    if (laTokOk_(b.token)) {
      if (b.op === 'setkey') {
        if (typeof b.k !== 'string' || !/^[A-Za-z0-9]{32,64}$/.test(b.k)) return { error: 'bad-request' };
        PropertiesService.getScriptProperties().setProperty('LIBAUDIO_KEY', b.k); laFolder_(); return { ok: true };
      }
      if (b.op === 'job') {
        if (!b.job || !Array.isArray(b.job.chapters) || !/^(am_puck|af_heart)$/.test(b.job.voice)) return { error: 'bad-request' };
        const dir = laBook_(b.folder, true);
        b.job.ts = Date.now(); b.job.started = 0;
        laPut_(dir, 'job.json', Utilities.newBlob(JSON.stringify(b.job), 'application/json'));
        const err = laFile_(dir, 'error.txt'); if (err) err.setTrashed(true);
        return { ok: true, start: laKick_() };
      }
      if (b.op === 'kick') return { ok: true, start: laKick_() };
      if (b.op === 'remove') { const dir = laBook_(b.folder, false); if (dir) dir.setTrashed(true); return { ok: true }; }
      return { error: 'bad-request' };
    }
    if (laKeyOk_(b.key)) {
      const dir = laBook_(b.folder, false); if (!dir) return { error: 'gone' };
      if (b.op === 'put') {
        if (!/^c\d+-s\d+\.mp3$/.test(b.file) || typeof b.data !== 'string') return { error: 'bad-request' };
        laPut_(dir, b.file, Utilities.newBlob(Utilities.base64Decode(b.data), 'audio/mpeg')); return { ok: true };
      }
      if (b.op === 'map') {
        if (typeof b.c !== 'number' || !b.map) return { error: 'bad-request' };
        laPut_(dir, 'c' + b.c + '.json', Utilities.newBlob(JSON.stringify(b.map), 'application/json')); return { ok: true };
      }
      if (b.op === 'error') { laPut_(dir, 'error.txt', Utilities.newBlob(String(b.message || '').slice(0, 400), 'text/plain')); return { ok: true }; }
      return { error: 'bad-request' };
    }
    return { error: 'token' };
  } catch (e) { return { error: 'server', message: String(e && e.message || e) }; }
}
