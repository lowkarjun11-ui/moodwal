const MOODS = { Motivated: ['motivation', 'sunrise summit'], Aggressive: ['intense', 'fire storm'], Peaceful: ['peaceful', 'serene calm'],
  Happy: ['bright colorful', 'sunny'], Sad: ['melancholy', 'rain fog'], Lonely: ['lonely', 'solitary empty'], Aesthetic: ['aesthetic', 'minimal pastel'],
  Dark: ['dark cinematic', 'night'], Gaming: ['neon', 'cyberpunk'], Adventure: ['adventure', 'epic expedition'] };
const INTERESTS = { Anime: ['anime', 'Japan illustration'], Movies: ['cinema', 'film'], 'Web Series': ['television series', 'cinematic'], Games: ['video game', 'gaming'],
  Superheroes: ['superhero', 'comic'], Cars: ['sports car', 'supercar'], Nature: ['landscape', 'nature'], Space: ['galaxy', 'nebula astronomy'],
  Technology: ['technology', 'futuristic'], Motivation: ['motivation', 'success'], 'Historical Personalities': ['historical portrait', 'statue monument'], Sports: ['sports', 'stadium'] };
const VIEWS = ['Home', 'Discover', 'My Mood', 'My Interests', 'Favorites', 'History', 'Settings'];
let S, view = 'Home', results = [], errors = [], loading = false;
const $ = (s) => document.querySelector(s), main = $('#main');
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const save = () => api.saveState(S);
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 3500); }
const words = (t) => (t.toLowerCase().match(/[a-z]{4,}/g) || []);

function buildQueries(surprise) {
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const moods = S.moods.length ? S.moods : (surprise ? [pick(Object.keys(MOODS))] : []);
  const ints = [...S.interests, ...S.custom.split(',').map(x => x.trim()).filter(Boolean)];
  if (surprise && !ints.length) ints.push(pick(Object.keys(INTERESTS)));
  const q = [];
  const m = moods.length ? pick(moods) : null;
  const shuffled = [...ints].sort(() => Math.random() - .5);
  for (const i of shuffled.slice(0, 3)) {
    const iw = INTERESTS[i] ? pick(INTERESTS[i]) : i;
    q.push(m ? `${pick(MOODS[m])} ${iw}` : iw);
  }
  if (!q.length && m) q.push(MOODS[m][0] + ' landscape', MOODS[m][1] + ' wallpaper');
  return q;
}
function score(r) {
  const t = (r.title + ' ' + r.text).toLowerCase(); let s = 0;
  S.moods.forEach(m => MOODS[m].forEach(k => k.split(' ').forEach(w => t.includes(w) && (s += 2))));
  [...S.interests, ...S.custom.split(',')].forEach(i => i.trim() && t.includes(i.trim().toLowerCase()) && (s += 3));
  const lk = new Set(S.likes), dk = new Set(S.dislikes);
  words(r.title).forEach(w => { if (lk.has(w)) s += 1.5; if (dk.has(w)) s -= 2; });
  s += Math.min(r.width / 1920, 2) * .5 + Math.random() * .8;
  return s;
}
async function recommend(surprise) {
  const q = buildQueries(surprise);
  if (!q.length) { toast('Pick a mood or an interest first, or hit Surprise Me.'); return; }
  loading = true; render();
  try {
    const res = await api.search(q); errors = res.errors;
    const bad = new Set(S.dislikedIds || []);
    results = res.items.filter(r => !bad.has(r.id)).map(r => ({ ...r, s: score(r) })).sort((a, b) => b.s - a.s).slice(0, 24);
  } catch (e) { errors = [e.message]; }
  loading = false; render();
}
function toggle(list, v) { const i = list.indexOf(v); i < 0 ? list.push(v) : list.splice(i, 1); save(); }
function chips(map, sel, key) {
  return `<div class="chips">${Object.keys(map).map(k => `<button class="chip ${sel.includes(k) ? 'on' : ''}" data-k="${key}" data-v="${esc(k)}">${esc(k)}</button>`).join('')}</div>`;
}
function cards(list, opts = {}) {
  if (!list.length) return `<div class="msg">${opts.empty || 'Nothing here yet.'}</div>`;
  return `<div class="grid">${list.map((r, i) => {
    const fav = S.favorites.some(f => f.id === r.id);
    return `<div class="card"><img loading="lazy" src="${esc(r.preview)}" alt="">
    <div class="cb"><div class="ct" title="${esc(r.title)}">${esc(r.title)}</div>
    <div class="cm">${r.width}×${r.height} · ${esc(r.author)} · <a data-open="${esc(r.page)}">${esc(r.source)}</a> · ${esc(r.license)}</div>
    <div class="ca"><button class="fav ${fav ? 'on' : ''}" data-act="fav" data-id="${esc(r.id)}" title="Favorite">${fav ? '♥' : '♡'}</button>
    <button class="dl" data-act="dl" data-id="${esc(r.id)}" title="Download">⬇</button>
    <button class="dl" data-act="no" data-id="${esc(r.id)}" title="Not for me">✕</button>
    <button class="ap" data-act="ap" data-id="${esc(r.id)}">Apply Wallpaper</button></div></div></div>`;
  }).join('')}</div>`;
}
function findItem(id) { return [...results, ...S.favorites, ...S.history].find(r => r.id === id); }
const strip = (r) => { const { s, ...x } = r; return x; };

function render() {
  $('#nav').innerHTML = VIEWS.map(v => `<button class="${v === view ? 'on' : ''}" data-view="${v}">${v}</button>`).join('');
  const rec = loading ? '<div class="spin"></div>' : (errors.map(e => `<div class="msg err">${esc(e)}</div>`).join('') +
    cards(results, { empty: 'Choose a mood and interests, then press <b>Find Wallpapers</b>.' }));
  const actions = `<div class="row" style="margin-top:18px"><button class="btn" data-act="find">✨ Find Wallpapers</button><button class="btn" data-act="surprise" style="background:linear-gradient(135deg,#2563eb,#7c3aed)">🎲 Surprise Me</button></div>`;
  const custom = `<div class="row" style="margin-top:14px"><input id="custom" style="flex:1;min-width:240px" placeholder="Custom interests, comma separated (e.g. Naruto, Ferrari, Bruce Lee)" value="${esc(S.custom)}"></div>`;
  let h = '';
  if (view === 'Home') h = `<h1>Welcome back, <em>what's your mood?</em></h1><p class="sub">Wallpapers that match how you feel and what you love.</p>
    <h2>Mood</h2>${chips(MOODS, S.moods, 'moods')}<h2>Interests</h2>${chips(INTERESTS, S.interests, 'interests')}${custom}${actions}<h2>Recommended wallpapers</h2>${rec}`;
  else if (view === 'Discover') h = `<h1><em>Discover</em></h1><p class="sub">Fresh picks from your mood and interests.</p>${custom}${actions}<h2>Results</h2>${rec}`;
  else if (view === 'My Mood') h = `<h1>My <em>Mood</em></h1><p class="sub">Select one or more moods.</p><h2>&nbsp;</h2>${chips(MOODS, S.moods, 'moods')}${actions}`;
  else if (view === 'My Interests') h = `<h1>My <em>Interests</em></h1><p class="sub">Select as many as you like.</p><h2>&nbsp;</h2>${chips(INTERESTS, S.interests, 'interests')}${custom}${actions}`;
  else if (view === 'Favorites') h = `<h1><em>Favorites</em></h1>${cards(S.favorites, { empty: 'No favorites yet. Tap ♡ on any wallpaper.' })}`;
  else if (view === 'History') h = `<h1><em>History</em></h1>${cards(S.history, { empty: 'Wallpapers you apply will appear here.' })}`;
  else {
    const s = S.settings;
    h = `<h1><em>Settings</em></h1><label>Unsplash Access Key (free at unsplash.com/developers)</label>
    <input id="s_key" type="password" style="width:100%;max-width:520px" value="${esc(s.unsplashKey)}" placeholder="Optional - Wikimedia works without a key">
    <label>Default wallpaper style</label><select id="s_style">${['Fill', 'Fit', 'Stretch', 'Center'].map(x => `<option ${x === s.style ? 'selected' : ''}>${x}</option>`).join('')}</select>
    <label>Sources</label><div class="row"><label style="margin:0"><input type="checkbox" id="s_un" ${s.unsplash ? 'checked' : ''}> Unsplash</label>
    <label style="margin:0"><input type="checkbox" id="s_wm" ${s.wikimedia ? 'checked' : ''}> Wikimedia Commons</label></div>
    <label>Allowlist - exceptional personalities (one per line)</label><textarea id="s_al">${esc(s.allowlist.join('\n'))}</textarea>
    <label>Blocklist - words that exclude results (one per line)</label><textarea id="s_bl">${esc(s.blocklist.join('\n'))}</textarea>
    <div class="row" style="margin-top:18px"><button class="btn" data-act="saveset">Save settings</button><button class="ghost" data-act="clear">Clear likes/dislikes</button></div>`;
  }
  const keep = main.scrollTop; main.innerHTML = h; main.scrollTop = keep;
  const c = $('#custom'); if (c) c.oninput = () => { S.custom = c.value; save(); };
}

document.addEventListener('click', async (e) => {
  const t = e.target.closest('[data-view],[data-k],[data-act],[data-open]'); if (!t) return;
  if (t.dataset.view) { view = t.dataset.view; return render(); }
  if (t.dataset.open) return api.open(t.dataset.open);
  if (t.dataset.k) { toggle(S[t.dataset.k], t.dataset.v); return render(); }
  const act = t.dataset.act, id = t.dataset.id, item = id && findItem(id);
  if (act === 'find') return recommend(false);
  if (act === 'surprise') return recommend(true);
  if (act === 'saveset') {
    const L = (x) => $(x).value.split('\n').map(v => v.trim()).filter(Boolean);
    Object.assign(S.settings, { unsplashKey: $('#s_key').value.trim(), style: $('#s_style').value, unsplash: $('#s_un').checked, wikimedia: $('#s_wm').checked, allowlist: L('#s_al'), blocklist: L('#s_bl') });
    await save(); return toast('Settings saved.');
  }
  if (act === 'clear') { S.likes = []; S.dislikes = []; S.dislikedIds = []; await save(); return toast('Preferences cleared.'); }
  if (!item) return;
  if (act === 'fav') {
    const i = S.favorites.findIndex(f => f.id === id);
    if (i < 0) { S.favorites.unshift(strip(item)); S.likes = [...new Set([...S.likes, ...words(item.title)])].slice(-200); } else S.favorites.splice(i, 1);
    await save(); return render();
  }
  if (act === 'no') {
    S.dislikes = [...new Set([...S.dislikes, ...words(item.title)])].slice(-200); S.dislikedIds = [...(S.dislikedIds || []), id].slice(-500);
    results = results.filter(r => r.id !== id); await save(); toast('Got it - fewer wallpapers like this.'); return render();
  }
  t.disabled = true; const old = t.textContent; t.textContent = '…';
  if (act === 'dl') { const r = await api.download(strip(item)); toast(r.ok ? 'Downloaded to: ' + r.file : r.error); }
  if (act === 'ap') {
    const r = await api.apply(strip(item), S.settings.style);
    if (r.ok) { S = await api.getState(); toast('Wallpaper applied (' + S.settings.style + ').'); } else toast('Error: ' + r.error);
  }
  t.disabled = false; t.textContent = old;
});
$('#restore').onclick = async () => { const r = await api.restore(); toast(r.ok ? 'Previous wallpaper restored.' : r.error); };
(async () => { S = await api.getState(); render(); })();
