const $ = id => document.getElementById(id);
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
let pw = store.get('pw') || '', files = [], aktif = null, kotor = false, ukuran = 13;

async function api(query = '', body) {
  const r = await fetch('/api' + query, { method: body ? 'POST' : 'GET', headers: { 'x-password': pw, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
  const j = await r.json().catch(() => ({ error: 'Server tidak merespons dengan benar' }));
  if (!r.ok) { alert(j.error); throw new Error(j.error); }
  return j;
}
const cariNama = n => files.find(f => f.name === n);

function pratinjau(nama, kode) {
  const n = nama.toLowerCase();
  const log = "<pre id=\"_log\"></pre><script>const _t=(...a)=>document.getElementById('_log').textContent+=a.join(' ')+'\\n';console.log=console.error=_t;onerror=m=>_t('Error: '+m)<\/script>";
  const folder = nama.slice(0, nama.lastIndexOf('/') + 1);
  const ambil = p => cariNama(folder + p.replace(/^\.\//, ''));
  let k = kode;
  if (n.endsWith('.css')) k = `<style>${k}</style><h1>Judul</h1><p>Paragraf</p><button>Tombol</button>`;
  else if (n.endsWith('.js')) k = log + `<script>${k}<\/script>`;
  else if (/\.html?$/.test(n) || !n.includes('.'))
    k = k.replace(/<link[^>]*href=["']([^"']+\.css)["'][^>]*>/gi, (m, p) => ambil(p) ? `<style>${ambil(p).code}</style>` : m)
         .replace(/<script[^>]*src=["']([^"']+\.js)["'][^>]*><\/script>/gi, (m, p) => ambil(p) ? `<script>${ambil(p).code}<\/script>` : m);
  else k = `<pre>${k.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</pre>`;
  files.filter(f => f.name.startsWith('media/')).forEach(f => { k = k.split(`"${f.name}"`).join(`"${f.code}"`); });
  $('layar').hidden = false;
  $('hasil').srcdoc = k.trim() ? k : '<p>Kode masih kosong.</p>';
}

function info() {
  const k = $('kode').value;
  let t = `${k.split('\n').length} baris${kotor ? ' · belum disimpan' : ''}${aktif?.fav ? ' · ★' : ''}`;
  if (aktif?.share) t += `\nLink share: ${location.origin}/?share=${aktif.share}`;
  $('info').textContent = t;
  warnai();
}
function buka(f) {
  aktif = f; kotor = false;
  $('nama').value = f?.name || ''; $('kode').value = f?.code || '';
  info();
}
const aman = () => !kotor || confirm('Perubahan belum disimpan. Lanjut?');

function daftar() {
  const q = $('cari').value.toLowerCase();
  const kodeFiles = files.filter(f => !f.name.startsWith('media/'));
  $('daftar').replaceChildren(...kodeFiles
    .filter(f => (f.name + f.code).toLowerCase().includes(q))
    .sort((a, b) => b.fav - a.fav || ($('urut').value === 'nama' ? a.name.localeCompare(b.name) : b.updated - a.updated))
    .map(f => tombol((f.fav ? '★ ' : '') + f.name, () => { if (aman()) { buka(f); tab('editor'); } })));
  $('media').replaceChildren(...files.filter(f => f.name.startsWith('media/') && f.code.startsWith('data:image/')).map(f => {
    const img = new Image();
    img.src = f.code; img.alt = f.name;
    img.onclick = async () => {
      if (confirm('OK = sisipkan ke kode, Batal = opsi hapus')) { tab('editor'); sisip(`<img src="${f.name}" alt="">`); }
      else if (confirm('Hapus ' + f.name + '?')) { await api('?action=delete&id=' + f.id, {}); await muat(); }
    };
    return img;
  }));
}
function tombol(teks, fn) {
  const li = document.createElement('li'), b = document.createElement('button');
  b.textContent = teks; b.onclick = fn; li.append(b); return li;
}
function tab(t) {
  for (const x of ['editor', 'proyek', 'templat', 'media', 'atur']) $('t-' + x).hidden = x !== t;
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === t));
  $('judul').textContent = document.querySelector(`[data-tab="${t}"] span`).textContent;
}
function sisip(teks) {
  const k = $('kode');
  k.setRangeText(teks, k.selectionStart, k.selectionEnd, 'end');
  k.focus(); kotor = true; info();
}

// pewarna sintaks: sekali jalan, semua teks di-escape
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const span = (c, s) => `<span class="${c}">${esc(s)}</span>`;
function token(src, re, kelas) {
  let out = '', i = 0;
  for (const m of src.matchAll(re)) {
    out += esc(src.slice(i, m.index)) + kelas(m);
    i = m.index + m[0].length;
  }
  return out + esc(src.slice(i));
}
const js = s => token(s, /(\/\/.*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|\b(const|let|var|function|return|if|else|for|while|of|in|new|class|import|export|from|async|await|try|catch|throw|true|false|null|undefined|this)\b|\b(\d+(?:\.\d+)?)\b/g,
  m => span(m[1] ? 'c' : m[2] ? 's' : m[3] ? 'k' : 'n', m[0]));
const css = s => token(s, /(\/\*[\s\S]*?\*\/)|("[^"\n]*"|'[^'\n]*')|([\w-]+)(?=\s*:[^{}]*[;}])|(#[\da-fA-F]{3,8}\b|\b\d+(?:\.\d+)?(?:px|em|rem|%|vh|vw|s)?)|([^{}\s;][^{};]*)(?=\{)/g,
  m => span(m[1] ? 'c' : m[2] ? 's' : m[3] ? 'a' : m[4] ? 'n' : 't', m[0]));
const tag = s => token(s, /("[^"]*"|'[^']*')|(<\/?[\w-]*|\/?>)|([\w:-]+)(?==)/g, m => span(m[1] ? 's' : m[2] ? 't' : 'a', m[0]));
const html = s => s.split(/(<!--[\s\S]*?-->|<style\b[^>]*>[\s\S]*?(?=<\/style>|$)|<script\b[^>]*>[\s\S]*?(?=<\/script>|$)|<\/?[a-zA-Z!](?:"[^"]*"|'[^']*'|[^'">])*>)/i).map((p, i) => {
  if (!(i % 2)) return esc(p);
  if (p.startsWith('<!--')) return span('c', p);
  const m = p.match(/^(<(style|script)\b[^>]*>)([\s\S]*)$/i);
  return m ? tag(m[1]) + (m[2].toLowerCase() === 'style' ? css : js)(m[3]) : tag(p);
}).join('');
function warnai() {
  const n = $('nama').value.toLowerCase(), ext = n.includes('.') ? n.split('.').pop() : 'html';
  const k = $('kode').value;
  $('jenis').textContent = ext.toUpperCase();
  const f = /^html?$/.test(ext) ? html : ext === 'css' ? css : /^(js|mjs|ts|json)$/.test(ext) ? js : esc;
  $('warna').innerHTML = (k.length > 60000 ? esc(k) : f(k)) + '\n ';
  geser();
}
function geser() { $('warna').scrollTop = $('kode').scrollTop; $('warna').scrollLeft = $('kode').scrollLeft; }

async function muat() {
  files = await api();
  $('login').hidden = true; $('app').hidden = false; daftar();
}
async function simpan(name = $('nama').value, code = $('kode').value, id = aktif?.id) {
  const sama = cariNama(name.trim());
  if (sama && sama.id !== id) { if (!confirm('Timpa ' + name + '?')) return; id = sama.id; }
  return api('?action=save', { id, name, code });
}
async function aksi(a) {
  if (!aktif) return alert('Simpan atau pilih file dulu.');
  const j = await api(`?action=${a}&id=${aktif.id}`, {});
  if (a === 'delete') buka(null); else { aktif = j; info(); }
  await muat();
}
function unduh(nama, isi) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([isi])); a.download = nama.split('/').pop(); a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

$('masuk').onclick = async () => { pw = $('pw').value; await muat(); store.set('pw', pw); };
$('keluar').onclick = () => { if (aman()) { store.set('pw', ''); location.reload(); } };
$('simpan').onclick = async () => { const f = await simpan(); if (f) { aktif = f; kotor = false; await muat(); info(); alert('Tersimpan!'); } };
$('lihat').onclick = () => pratinjau($('nama').value, $('kode').value);
$('salin').onclick = () => navigator.clipboard.writeText($('kode').value).then(() => alert('Disalin!'), () => alert('Gagal menyalin'));
$('unduh').onclick = () => unduh($('nama').value || 'kode.txt', $('kode').value);
$('baru').onclick = () => { if (aman()) { buka(null); $('nama').value = 'index.html'; info(); } };
$('duplikat').onclick = () => { tab('editor'); aktif = null; kotor = true; $('nama').value = 'salinan-' + $('nama').value; info(); };
$('fav').onclick = () => aksi('fav');
$('bagi').onclick = async () => { await aksi('share'); tab('editor'); };
$('hapus').onclick = () => { if (confirm('Hapus file ini?')) aksi('delete'); };
$('riwayat').onclick = () => {
  tab('editor');
  const h = aktif?.history || [];
  if (!h.length) return alert('Belum ada versi lama.');
  const i = prompt('Pilih nomor:\n' + h.map((v, i) => `${i + 1}. ${new Date(v.at).toLocaleString('id-ID')}`).join('\n'));
  if (h[i - 1] && aman()) { $('kode').value = h[i - 1].code; kotor = true; info(); }
};
const font = n => { ukuran = Math.min(24, Math.max(10, n)); document.body.style.setProperty('--f', ukuran + 'px'); };
$('besar').onclick = () => font(ukuran + 1);
$('kecil').onclick = () => font(ukuran - 1);
$('kode').onscroll = geser;
$('tutup').onclick = () => { $('layar').hidden = true; $('hasil').srcdoc = ''; };
$('galeri').onclick = () => tab('media');
document.querySelectorAll('nav button').forEach(b => b.onclick = () => tab(b.dataset.tab));
for (const t of ['<div></div>', '<p></p>', '<h1></h1>', '<h2></h2>', '<img src="">', '<a href=""></a>', '<button></button>', '<style></style>', '<script></scr' + 'ipt>', '{ }', '( )', ';']) {
  const b = document.createElement('button');
  b.textContent = t.split(/[ >]/)[0].startsWith('<') ? t.split(/[ >]/)[0] + '>' : t;
  b.onclick = () => sisip(t);
  $('chips').append(b);
}
const TEMPLAT = {
  'Halaman kosong': ['index.html', '<!DOCTYPE html>\n<html>\n<head>\n  <meta charset="UTF-8">\n  <meta name="viewport" content="width=device-width,initial-scale=1">\n  <title>Web</title>\n</head>\n<body>\n  <h1>Halo</h1>\n</body>\n</html>'],
  'Kartu profil': ['profil.html', '<style>\n  body { font-family: sans-serif; display: grid; place-items: center; min-height: 90vh; }\n  .kartu { padding: 24px; border-radius: 20px; box-shadow: 0 8px 30px #0002; text-align: center; }\n</style>\n<div class="kartu">\n  <h2>Nama</h2>\n  <p>Tentang saya</p>\n</div>'],
  'Tombol klik': ['klik.html', '<button id="b">Klik: 0</button>\n<script>\n  let n = 0;\n  b.onclick = () => b.textContent = "Klik: " + ++n;\n</scr' + 'ipt>']
};
$('templat').replaceChildren(...Object.entries(TEMPLAT).map(([judul, [nama, kode]]) => tombol(judul, () => {
  if (!aman()) return;
  aktif = null; kotor = true; $('nama').value = nama; $('kode').value = kode; info(); tab('editor');
})));
$('gambar').onchange = async e => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  if (f.size > 500000) return alert('Gambar maksimal 500 KB.');
  const r = new FileReader();
  r.onload = async () => { if (await simpan('media/' + f.name.replace(/[^\w.-]/g, '_'), r.result, undefined)) await muat(); };
  r.readAsDataURL(f);
};
tab('editor');
info();
$('cadang').onclick = () => unduh('backup.json', JSON.stringify(files.map(({ name, code }) => ({ name, code }))));
async function impor(list) {
  let n = 0;
  for (const f of list) if (await simpan(f.name, f.code, undefined)) { n++; files = await api(); }
  daftar(); alert(n + ' file masuk.');
}
$('buka').onchange = async e => { await impor(await Promise.all([...e.target.files].map(async f => ({ name: f.name, code: await f.text() })))); e.target.value = ''; };
$('pulih').onchange = async e => {
  try { await impor(JSON.parse(await e.target.files[0].text())); } catch { alert('Restore gagal, cek file backup.'); }
  e.target.value = '';
};
$('kode').oninput = $('nama').oninput = () => { kotor = true; info(); };
$('kode').onkeydown = e => { if (e.key === 'Tab') { e.preventDefault(); e.target.setRangeText('  ', e.target.selectionStart, e.target.selectionEnd, 'end'); } };
onkeydown = e => { if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); $('simpan').click(); } };
onbeforeunload = e => { if (kotor) e.preventDefault(); };
$('cari').oninput = $('urut').onchange = daftar;

const share = new URLSearchParams(location.search).get('share');
if (share) {
  $('login').hidden = true;
  $('tutup').hidden = true;
  api('?share=' + encodeURIComponent(share)).then(f => pratinjau(f.name, f.code));
} else if (pw) muat();
