const { app, BrowserWindow, ipcMain, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { execFile } = require('child_process');

const DEF = {
  moods: [], interests: [], custom: '', favorites: [], history: [], likes: [], dislikes: [],
  prev: null,
  settings: {
    unsplashKey: '', style: 'Fill', wikimedia: true, unsplash: true,
    allowlist: ['David Goggins', 'Elon Musk', 'Bruce Lee', 'Kobe Bryant', 'Muhammad Ali', 'Napoleon', 'Albert Einstein'],
    blocklist: ['youtuber', 'streamer', 'influencer', 'instagram', 'tiktok', 'vlogger', 'mrbeast', 'pewdiepie', 'kai cenat', 'ninja', 'twitch']
  }
};
const dataDir = () => app.getPath('userData');
const stateFile = () => path.join(dataDir(), 'moodwall-data.json');
const wallDir = () => { const d = path.join(dataDir(), 'wallpapers'); fs.mkdirSync(d, { recursive: true }); return d; };

function envKey() {
  for (const p of [path.join(path.dirname(process.execPath), '.env'), path.join(__dirname, '.env')]) {
    try { const m = fs.readFileSync(p, 'utf8').match(/^UNSPLASH_ACCESS_KEY=(.+)$/m); if (m) return m[1].trim(); } catch (e) {}
  }
  return '';
}
function loadState() {
  let s = {};
  try { s = JSON.parse(fs.readFileSync(stateFile(), 'utf8')); } catch (e) {}
  return { ...DEF, ...s, settings: { ...DEF.settings, ...(s.settings || {}) } };
}
function saveState(s) { fs.mkdirSync(dataDir(), { recursive: true }); fs.writeFileSync(stateFile(), JSON.stringify(s, null, 2)); return true; }

const UA = 'MoodWallAI/1.0 (desktop wallpaper app)';
async function getJson(url, headers = {}) {
  const r = await fetch(url, { headers: { 'User-Agent': UA, ...headers } });
  if (!r.ok) throw new Error(`HTTP ${r.status} from ${new URL(url).hostname}`);
  return r.json();
}
const clean = (h) => String(h || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

async function searchUnsplash(q, key) {
  const j = await getJson(`https://api.unsplash.com/search/photos?query=${encodeURIComponent(q)}&orientation=landscape&per_page=15`,
    { Authorization: `Client-ID ${key}` });
  return (j.results || []).filter(p => p.width >= 1920 && p.width > p.height).map(p => ({
    id: 'u_' + p.id, source: 'Unsplash', title: clean(p.description || p.alt_description || q),
    preview: p.urls.small, full: p.urls.raw + (p.urls.raw.includes('?') ? '&' : '?') + 'w=2560&q=85&fm=jpg',
    width: p.width, height: p.height, author: p.user.name,
    page: p.links.html + '?utm_source=moodwall_ai&utm_medium=referral', license: 'Unsplash License',
    text: [p.description, p.alt_description, ...(p.tags || []).map(t => t.title)].join(' ')
  }));
}
async function searchWikimedia(q) {
  const u = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=20' +
    `&gsrsearch=${encodeURIComponent(q + ' filetype:bitmap')}&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=2560`;
  const j = await getJson(u);
  return Object.values((j.query && j.query.pages) || {}).map(p => {
    const i = (p.imageinfo || [])[0]; if (!i) return null;
    if (!/jpeg|png/.test(i.mime) || i.width < 1920 || i.width <= i.height) return null;
    const m = i.extmetadata || {};
    return {
      id: 'w_' + p.pageid, source: 'Wikimedia Commons', title: clean(p.title.replace(/^File:/, '').replace(/\.\w+$/, '')),
      preview: (i.thumburl || i.url).replace(/\/\d+px-/, '/640px-'), full: i.thumburl || i.url, width: i.width, height: i.height,
      author: clean(m.Artist && m.Artist.value) || 'Unknown', page: i.descriptionurl,
      license: clean(m.LicenseShortName && m.LicenseShortName.value) || 'See page',
      text: [p.title, clean(m.ImageDescription && m.ImageDescription.value), clean(m.Categories && m.Categories.value)].join(' ')
    };
  }).filter(Boolean);
}
function blocked(item, st) {
  const t = (item.text + ' ' + item.title + ' ' + item.author).toLowerCase();
  if (st.settings.allowlist.some(n => n && t.includes(n.toLowerCase()))) return false;
  return st.settings.blocklist.some(n => n && t.includes(n.toLowerCase()));
}
ipcMain.handle('state:get', () => loadState());
ipcMain.handle('state:save', (e, s) => saveState(s));
ipcMain.handle('open:url', (e, url) => { if (/^https:\/\//.test(url)) shell.openExternal(url); });

ipcMain.handle('wall:search', async (e, queries) => {
  const st = loadState(); const key = st.settings.unsplashKey || envKey();
  const out = []; const errors = [];
  for (const q of queries.slice(0, 3)) {
    const jobs = [];
    if (st.settings.unsplash && key) jobs.push(searchUnsplash(q, key).catch(x => { errors.push('Unsplash: ' + x.message); return []; }));
    if (st.settings.wikimedia) jobs.push(searchWikimedia(q).catch(x => { errors.push('Wikimedia: ' + x.message); return []; }));
    (await Promise.all(jobs)).flat().forEach(r => out.push({ ...r, query: q }));
  }
  if (!key && st.settings.unsplash) errors.push('Unsplash key not set - add it in Settings for more results (Wikimedia works without a key).');
  const seen = new Set();
  return { items: out.filter(r => !blocked(r, st) && !seen.has(r.id) && seen.add(r.id)), errors: [...new Set(errors)] };
});

async function downloadItem(item) {
  if (!/^https:\/\//.test(item.full)) throw new Error('Invalid image URL');
  const file = path.join(wallDir(), item.id.replace(/[^\w-]/g, '') + '.jpg');
  if (fs.existsSync(file) && fs.statSync(file).size > 10000) return file;
  const r = await fetch(item.full, { headers: { 'User-Agent': UA } });
  if (!r.ok) throw new Error('Download failed: HTTP ' + r.status);
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length < 10000) throw new Error('Downloaded file is not a valid image');
  fs.writeFileSync(file, buf); return file;
}
ipcMain.handle('wall:download', async (e, item) => {
  try { return { ok: true, file: await downloadItem(item) }; } catch (x) { return { ok: false, error: x.message }; }
});

const PS = `param([string]$Path,[string]$Style)
$map=@{Fill=@('10','0');Fit=@('6','0');Stretch=@('2','0');Center=@('0','0')}
$v=$map[$Style]; if(-not $v){$v=$map['Fill']}
Set-ItemProperty 'HKCU:\\Control Panel\\Desktop' -Name WallpaperStyle -Value $v[0]
Set-ItemProperty 'HKCU:\\Control Panel\\Desktop' -Name TileWallpaper -Value $v[1]
Add-Type -TypeDefinition 'using System.Runtime.InteropServices; public class W { [DllImport("user32.dll",CharSet=CharSet.Auto)] public static extern int SystemParametersInfo(int a,int b,string c,int d); }'
$r=[W]::SystemParametersInfo(20,0,$Path,3); if($r -eq 0){exit 1}`;
function runPS(file, style) {
  return new Promise((res, rej) => {
    if (process.platform !== 'win32') return rej(new Error('Applying wallpapers is only supported on Windows.'));
    const script = path.join(dataDir(), 'setwall.ps1'); fs.writeFileSync(script, PS);
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', script, '-Path', file, '-Style', style],
      { windowsHide: true, timeout: 30000 }, (err, so, se) => err ? rej(new Error(se || err.message)) : res());
  });
}
function currentWallpaper() {
  return new Promise(res => {
    if (process.platform !== 'win32') return res(null);
    execFile('reg.exe', ['query', 'HKCU\\Control Panel\\Desktop', '/v', 'WallPaper'], { windowsHide: true }, (err, so) => {
      const m = !err && /WallPaper\s+REG_SZ\s+(.+)/i.exec(so); res(m ? m[1].trim() : null);
    });
  });
}
ipcMain.handle('wall:apply', async (e, item, style) => {
  try {
    const st = loadState();
    const file = await downloadItem(item);
    const cur = await currentWallpaper();
    if (cur && !cur.startsWith(wallDir())) st.prev = cur;
    await runPS(file, style || st.settings.style);
    st.history = [{ ...item, appliedAt: Date.now(), style }, ...st.history.filter(h => h.id !== item.id)].slice(0, 100);
    saveState(st); return { ok: true, file };
  } catch (x) { return { ok: false, error: x.message }; }
});
ipcMain.handle('wall:restore', async () => {
  try {
    const st = loadState(); if (!st.prev || !fs.existsSync(st.prev)) throw new Error('No previous wallpaper saved yet.');
    await runPS(st.prev, st.settings.style); return { ok: true };
  } catch (x) { return { ok: false, error: x.message }; }
});

function createWindow() {
  const w = new BrowserWindow({
    width: 1280, height: 820, minWidth: 980, minHeight: 640, backgroundColor: '#0a0a0f', autoHideMenuBar: true, title: 'MoodWall AI',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  w.setMenu(null); w.loadFile('index.html');
}
app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
