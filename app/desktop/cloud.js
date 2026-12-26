// Хмара для комп'ютера.
// Steam: вхід уже виконав клієнт Steam, гра лише питає, хто грає, і кладе прогрес у Steam Cloud цього гравця.
// Google Диск: вхід у системному браузері (OAuth з PKCE), гра ніколи не бачить пароля. Доступ лише до власної прихованої теки.
const fs = require('node:fs'), path = require('node:path'), http = require('node:http'), crypto = require('node:crypto');
const { app, shell, safeStorage } = require('electron');
const C = require('./cloud.json');
const FILE = 'progress.json', MAX = 6e6, SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
let st = null;

function start() {
  if (!C.steamAppId) return false;
  try {
    const sw = require('steamworks.js');
    if (app.isPackaged && sw.restartAppIfNecessary(C.steamAppId)) return true;
    const c = sw.init(C.steamAppId), id = String(c.localplayer.getSteamId().steamId64);
    st = { c, id, name: c.localplayer.getName(), on: c.cloud.isEnabledForAccount() && c.cloud.isEnabledForApp() };
  } catch (e) { console.warn('Steam недоступний:', e.message); }
  return false;
}
// копія на диску: у кожного гравця Steam своя тека, запис через тимчасовий файл
const dir = () => path.join(app.getPath('userData'), 'saves', st ? st.id : 'local');
function diskPut(s) {
  const d = dir(), f = path.join(d, FILE);
  fs.mkdirSync(d, { recursive: true });
  fs.writeFileSync(f + '.tmp', s);
  if (fs.existsSync(f)) fs.copyFileSync(f, f + '.bak');
  fs.renameSync(f + '.tmp', f);
}
const diskGet = () => { for (const n of [FILE, FILE + '.bak']) try { const s = fs.readFileSync(path.join(dir(), n), 'utf8'); JSON.parse(s); return s; } catch {} return null; };

/* ---------- Google ---------- */
const tf = () => path.join(app.getPath('userData'), 'google.bin');
const canKeep = () => safeStorage.isEncryptionAvailable() && (process.platform !== 'linux' || safeStorage.getSelectedStorageBackend() !== 'basic_text');
let mem = null, acc = null;
const refGet = () => { if (mem) return mem; try { return mem = safeStorage.decryptString(fs.readFileSync(tf())); } catch { return null; } };
const refPut = t => { mem = t; if (canKeep()) fs.writeFileSync(tf(), safeStorage.encryptString(t), { mode: 0o600 }); };
const refDel = () => { mem = acc = null; try { fs.unlinkSync(tf()); } catch {} };
async function tokenReq(p) {
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: C.googleDesktopClientId, client_secret: C.googleDesktopClientSecret, ...p }) });
  const j = await r.json();
  if (!r.ok) throw Object.assign(new Error(j.error || 'google'), { code: j.error });
  return j;
}
const b64 = b => b.toString('base64url');
function signIn() {
  return new Promise((ok, no) => {
    const ver = b64(crypto.randomBytes(48)), state = b64(crypto.randomBytes(24)), ch = b64(crypto.createHash('sha256').update(ver).digest());
    let uri, done = 0;
    const end = (f, v) => { if (done) return; done = 1; clearTimeout(tm); srv.close(); f(v); };
    const srv = http.createServer(async (q, a) => {
      const u = new URL(q.url, 'http://127.0.0.1');
      if (u.pathname !== '/cb') { a.writeHead(404).end(); return; }
      const good = u.searchParams.get('state') === state && u.searchParams.get('code');
      a.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' }).end(`<!doctype html><meta charset="utf-8"><title>Штам</title><body style="background:#0b0e11;color:#dfe4e8;font:20px system-ui;display:grid;place-items:center;height:90vh"><p>${good ? 'Готово. Вертайся в гру.' : 'Вхід скасовано. Вертайся в гру.'}</p>`);
      if (!good) return end(no, new Error('deny'));
      try { end(ok, await tokenReq({ grant_type: 'authorization_code', code: u.searchParams.get('code'), code_verifier: ver, redirect_uri: uri })); } catch (e) { end(no, e); }
    });
    const tm = setTimeout(() => end(no, new Error('timeout')), 180000);
    srv.on('error', e => end(no, e));
    srv.listen(0, '127.0.0.1', () => {
      uri = `http://127.0.0.1:${srv.address().port}/cb`;
      shell.openExternal('https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: C.googleDesktopClientId, redirect_uri: uri, response_type: 'code', scope: SCOPE, code_challenge: ch, code_challenge_method: 'S256', state, access_type: 'offline', prompt: 'consent' }));
    });
  });
}
let busy = null;
async function token(ask) {
  if (!C.googleDesktopClientId) return null;
  if (acc && acc.x > Date.now() + 60000) return { token: acc.t, exp: Math.floor((acc.x - Date.now()) / 1000) };
  const rt = refGet();
  let j = null;
  if (rt) try { j = await tokenReq({ grant_type: 'refresh_token', refresh_token: rt }); } catch (e) { if (e.code === 'invalid_grant') refDel(); else throw e; }
  if (!j) { if (!ask) return null; j = await (busy ||= signIn().finally(() => { busy = null; })); if (j.refresh_token) refPut(j.refresh_token); }
  acc = { t: j.access_token, x: Date.now() + j.expires_in * 1000 };
  return { token: acc.t, exp: j.expires_in };
}
async function off() { const t = refGet(); refDel(); if (t) try { await fetch('https://oauth2.googleapis.com/revoke', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token: t }) }); } catch {} }

function bind(ipc, win) {
  // відповідаємо лише сторінці самої гри
  const h = (n, f) => ipc.handle(n, (e, ...a) => { const w = win(); if (!w || e.sender !== w.webContents || e.senderFrame !== w.webContents.mainFrame || !e.senderFrame.url.startsWith('file:')) throw new Error('denied'); return f(...a); });
  h('cloud:info', () => ({ steam: !!(st && st.on), name: st ? st.name : '', google: !!C.googleDesktopClientId }));
  h('cloud:get', () => { if (st && st.on && st.c.cloud.fileExists(FILE)) return st.c.cloud.readFile(FILE); return diskGet(); });
  h('cloud:put', s => { if (typeof s !== 'string' || s.length > MAX || JSON.parse(s).f !== 'shtam') throw new Error('bad'); diskPut(s); if (st && st.on && !st.c.cloud.writeFile(FILE, s)) throw new Error('steam'); return true; });
  h('google:token', token);
  h('google:off', off);
}
module.exports = { start, bind };
