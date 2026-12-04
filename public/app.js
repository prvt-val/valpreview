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
  $('hasil').hidden = false;
  $('hasil').srcdoc = k.trim() ? k : '<p>Kode masih kosong.</p>';
  $('hasil').scrollIntoView({ behavior: 'smooth' });
}

function info() {
  const k = $('kode').value;
  let t = `${k.split('\n').length} baris, ${k.length} karakter${kotor ? ' (belum disimpan)' : ''}`;
  if (aktif?.share) t += `\nLink share: ${location.origin}/?share=${aktif.share}`;
  $('info').textContent = t;
  $('info').style.whiteSpace = 'pre-wrap';
  $('info').style.wordBreak = 'break-all';
}
function buka(f) {
  aktif = f; kotor = false;
  $('nama').value = f?.name || ''; $('kode').value = f?.code || '';
  $('hasil').hidden = true; info();
}
const aman = () => !kotor || confirm('Perubahan belum disimpan. Lanjut?');

function daftar() {
  $('terbaru').replaceChildren(...[...files].sort((a, b) => b.updated - a.updated).slice(0, 5).map(f => {
    const li = document.createElement('li'), b = document.createElement('button');
    b.textContent = `${f.name} · ${new Date(f.updated).toLocaleDateString('id-ID')}`;
    b.onclick = () => { if (aman()) { buka(f); $('editor').scrollIntoView(); } };
    li.append(b); return li;
  }));
  const q = $('cari').value.toLowerCase();
  $('daftar').replaceChildren(...files
    .filter(f => (f.name + f.code).toLowerCase().includes(q))
    .sort((a, b) => b.fav - a.fav || ($('urut').value === 'nama' ? a.name.localeCompare(b.name) : b.updated - a.updated))
    .map(f => {
      const li = document.createElement('li'), b = document.createElement('button');
      b.textContent = (f.fav ? '★ ' : '') + f.name;
      b.onclick = () => { if (aman()) { buka(f); scrollTo(0, 0); } };
      li.append(b); return li;
    }));
}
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
$('baru').onclick = () => { if (aman()) buka(null); };
$('duplikat').onclick = () => { aktif = null; kotor = true; $('nama').value = 'salinan-' + $('nama').value; info(); };
$('fav').onclick = () => aksi('fav');
$('bagi').onclick = () => aksi('share');
$('hapus').onclick = () => { if (confirm('Hapus file ini?')) aksi('delete'); };
$('riwayat').onclick = () => {
  const h = aktif?.history || [];
  if (!h.length) return alert('Belum ada versi lama.');
  const i = prompt('Pilih nomor:\n' + h.map((v, i) => `${i + 1}. ${new Date(v.at).toLocaleString('id-ID')}`).join('\n'));
  if (h[i - 1] && aman()) { $('kode').value = h[i - 1].code; kotor = true; info(); }
};
$('wrap').onclick = () => { const s = $('kode').style; s.whiteSpace = s.whiteSpace === 'pre-wrap' ? 'pre' : 'pre-wrap'; };
$('besar').onclick = () => $('kode').style.fontSize = ++ukuran + 'px';
$('kecil').onclick = () => $('kode').style.fontSize = (ukuran = Math.max(9, ukuran - 1)) + 'px';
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
  api('?share=' + encodeURIComponent(share)).then(f => pratinjau(f.name, f.code));
} else if (pw) muat();
