const { CLIENT_ID, ROOT_FOLDER_ID } = window.CONFIG;
const API = 'https://www.googleapis.com/drive/v3/files';
const SCOPE = 'https://www.googleapis.com/auth/drive.readonly';
const $ = s => document.querySelector(s);
const ICON = {
  zoom: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4M11 8v6M8 11h6"/></svg>',
  dl: '<svg viewBox="0 0 24 24"><path d="M12 4v11m0 0l-4-4m4 4l4-4M5 20h14"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M6 4l14 8-14 8z"/></svg>'
};

let token = null, tokenClient, items = [], view = [], cat = 'Todas', query = '', cur = 0;
const blobs = new Map();

/* ---------- Login ---------- */
function initAuth() {
  tokenClient = google.accounts.oauth2.initTokenClient({
    client_id: CLIENT_ID,
    scope: SCOPE,
    callback: r => {
      if (r.error) return say('#login-msg', 'Não foi possível entrar. Tente de novo.');
      setToken(r.access_token, r.expires_in);
      start();
    }
  });
  authReady = true; syncLogin();
  try {
    const s = JSON.parse(sessionStorage.getItem('tk') || 'null');
    if (s && s.e > Date.now()) { token = s.t; start(); }
  } catch (e) {}
}
function setToken(t, secs) {
  token = t;
  sessionStorage.setItem('tk', JSON.stringify({ t, e: Date.now() + (secs - 60) * 1000 }));
}
function logout() {
  if (token) google.accounts.oauth2.revoke(token, () => {});
  token = null; items = []; blobs.clear();
  sessionStorage.removeItem('tk');
  $('#app').hidden = true; $('#login').hidden = false;
}
const say = (sel, t) => { $(sel).textContent = t; };

/* Aviso 18+: o botão só habilita com o aceite marcado */
let authReady = false;
const syncLogin = () => { $('#btn-login').disabled = !(authReady && $('#age').checked); };
try { $('#age').checked = localStorage.getItem('age18') === '1'; } catch (_) {}
$('#age').onchange = () => {
  try { localStorage.setItem('age18', $('#age').checked ? '1' : '0'); } catch (_) {}
  syncLogin();
};

$('#btn-login').onclick = () => tokenClient.requestAccessToken({ prompt: 'select_account' });
$('#btn-logout').onclick = logout;

/* ---------- Drive ---------- */
async function authed(url) {
  const r = await fetch(url, { headers: { Authorization: 'Bearer ' + token } });
  if (!r.ok) { const e = new Error('http'); e.status = r.status; throw e; }
  return r;
}
async function listAll(params) {
  const out = []; let pt;
  do {
    const u = new URL(API);
    Object.entries(params).forEach(([k, v]) => u.searchParams.set(k, v));
    if (pt) u.searchParams.set('pageToken', pt);
    const d = await (await authed(u)).json();
    out.push(...d.files); pt = d.nextPageToken;
  } while (pt);
  return out;
}

async function start() {
  $('#login').hidden = true; $('#app').hidden = false;
  say('#status', 'Carregando galeria…'); $('#grid').innerHTML = '';
  try {
    const folders = await listAll({
      q: `'${ROOT_FOLDER_ID}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`,
      fields: 'nextPageToken,files(id,name)', orderBy: 'name', pageSize: 100
    });
    if (!folders.length) { const e = new Error('sem acesso'); e.status = 403; throw e; }
    const byId = new Map();
    await Promise.all(folders.map(async f => {
      const files = await listAll({
        q: `'${f.id}' in parents and trashed=false and (mimeType contains 'image/' or mimeType contains 'video/')`,
        fields: 'nextPageToken,files(id,name,mimeType,thumbnailLink,md5Checksum)', pageSize: 1000
      });
      files.forEach(x => {
        const key = x.md5Checksum || x.id; // mesma foto copiada em várias pastas = 1 só card
        const it = byId.get(key) || Object.assign(x, { cats: new Set() });
        it.cats.add(f.name); byId.set(key, it);
      });
    }));
    items = [...byId.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { numeric: true }));
    cat = 'Todas';
    chips(folders.map(f => f.name).filter(n => n !== 'Todas'));
    render();
  } catch (e) {
    if (e.status === 401) return logout();
    logout();
    say('#login-msg', (e.status === 403 || e.status === 404)
      ? 'Esta conta não tem acesso à galeria. Peça à Luana para liberar o seu e-mail.'
      : 'Erro ao carregar a galeria. Tente de novo em instantes.');
  }
}

/* ---------- Filtros e busca ---------- */
function chips(names) {
  $('#chips').innerHTML = ['Todas', ...names]
    .map(n => `<button class="chip" aria-pressed="${n === cat}" data-c="${esc(n)}">${esc(n)}</button>`).join('');
}
$('#chips').onclick = e => {
  const b = e.target.closest('.chip'); if (!b) return;
  cat = b.dataset.c;
  document.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-pressed', c === b));
  render();
};
let timer;
$('#q').oninput = e => { clearTimeout(timer); timer = setTimeout(() => { query = e.target.value.trim().toLowerCase(); render(); }, 180); };

const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const isVideo = it => it.mimeType.startsWith('video/');
const label = it => it.name.replace(/\.[^.]+$/, '');
const thumb = it => it.thumbnailLink ? it.thumbnailLink.replace(/=s\d+$/, '=s520') : '';

function render() {
  view = items.filter(i => (cat === 'Todas' || i.cats.has(cat)) && label(i).toLowerCase().includes(query));
  say('#status', view.length ? '' : 'Nenhum arquivo encontrado.');
  $('#grid').innerHTML = view.map((it, i) => `
    <article class="card${thumb(it) ? '' : ' noimg'}" tabindex="0" data-i="${i}" aria-label="${esc(label(it))}">
      ${thumb(it) ? `<img loading="lazy" referrerpolicy="no-referrer" src="${thumb(it)}" alt="${esc(label(it))}">` : ''}
      ${isVideo(it) ? `<span class="badge">${ICON.play}</span>` : ''}
      <div class="shade"></div>
      <div class="bar">
        <span class="name">${esc(label(it))}</span>
        <span class="btns">
          <button data-a="zoom" aria-label="Ampliar">${ICON.zoom}</button>
          <button data-a="dl" aria-label="Baixar">${ICON.dl}</button>
        </span>
      </div>
    </article>`).join('');
}

/* Se a miniatura não carregar, busca a imagem com o token */
$('#grid').addEventListener('error', async e => {
  const img = e.target;
  if (img.tagName !== 'IMG' || img.dataset.fb) return;
  img.dataset.fb = 1;
  const it = view[img.closest('.card').dataset.i];
  if (isVideo(it)) return img.remove();
  try { img.src = URL.createObjectURL(await getBlob(it)); } catch (_) { img.remove(); }
}, true);

$('#grid').onclick = e => {
  const card = e.target.closest('.card'); if (!card) return;
  const it = view[card.dataset.i];
  if (e.target.closest('[data-a="dl"]')) { e.stopPropagation(); return download(it); }
  openLb(+card.dataset.i);
};
$('#grid').onkeydown = e => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('card')) { e.preventDefault(); openLb(+e.target.dataset.i); }
};

/* ---------- Download e blobs ---------- */
async function getBlob(it) {
  if (!blobs.has(it.id)) blobs.set(it.id, await (await authed(`${API}/${it.id}?alt=media`)).blob());
  return blobs.get(it.id);
}
async function download(it) {
  try {
    const url = URL.createObjectURL(await getBlob(it));
    const a = Object.assign(document.createElement('a'), { href: url, download: it.name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  } catch (_) { alert('Não foi possível baixar este arquivo.'); }
}

/* ---------- Lightbox ---------- */
async function openLb(i) {
  if (!view.length) return;
  cur = (i + view.length) % view.length;
  const it = view[cur], stage = $('#lb-stage');
  $('#lb').hidden = false; document.body.style.overflow = 'hidden';
  $('#lb-name').textContent = label(it);
  stage.innerHTML = '<p>Carregando…</p>';
  if (isVideo(it)) {
    stage.innerHTML = `<iframe src="https://drive.google.com/file/d/${it.id}/preview" allow="autoplay; fullscreen" allowfullscreen></iframe>`;
    return;
  }
  const mine = cur;
  try {
    const url = URL.createObjectURL(await getBlob(it));
    if (mine === cur) stage.innerHTML = `<img src="${url}" alt="${esc(label(it))}">`;
  } catch (_) { if (mine === cur) stage.innerHTML = '<p>Não foi possível abrir este arquivo.</p>'; }
}
function closeLb() { $('#lb').hidden = true; $('#lb-stage').innerHTML = ''; document.body.style.overflow = ''; }
$('#lb-close').onclick = closeLb;
$('#lb-prev').onclick = () => openLb(cur - 1);
$('#lb-next').onclick = () => openLb(cur + 1);
$('#lb-dl').onclick = () => download(view[cur]);
$('#lb').onclick = e => { if (e.target.id === 'lb-stage') closeLb(); };
document.addEventListener('keydown', e => {
  if ($('#lb').hidden) return;
  if (e.key === 'Escape') closeLb();
  if (e.key === 'ArrowLeft') openLb(cur - 1);
  if (e.key === 'ArrowRight') openLb(cur + 1);
});
let sx = 0;
$('#lb-stage').addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
$('#lb-stage').addEventListener('touchend', e => {
  const d = e.changedTouches[0].clientX - sx;
  if (Math.abs(d) > 60) openLb(cur + (d < 0 ? 1 : -1));
});
