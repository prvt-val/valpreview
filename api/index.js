import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';

const URL_DB = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

async function db(...cmd) {
  const r = await fetch(URL_DB, { method: 'POST', headers: { Authorization: `Bearer ${TOKEN}` }, body: JSON.stringify(cmd) });
  const j = await r.json();
  if (j.error) throw new Error(j.error);
  return j.result;
}
const get = async id => JSON.parse(await db('HGET', 'files', id) || 'null');
const put = f => db('HSET', 'files', f.id, JSON.stringify(f));
const hash = s => createHash('sha256').update(String(s)).digest();

export default async function handler(req, res) {
  const out = (code, data) => res.status(code).json(data);
  try {
    if (!URL_DB || !TOKEN || !process.env.APP_PASSWORD) return out(500, { error: 'Env database / APP_PASSWORD belum diisi' });
    const { action, id, share } = req.query;

    // publik: hanya baca file yang dibagikan
    if (share && req.method === 'GET') {
      const fid = await db('HGET', 'shares', share);
      const f = fid && await get(fid);
      return f ? out(200, { name: f.name, code: f.code }) : out(404, { error: 'Link tidak ditemukan' });
    }
    if (!timingSafeEqual(hash(req.headers['x-password'] || ''), hash(process.env.APP_PASSWORD)))
      return out(401, { error: 'Password salah' });

    const body = req.body || {};
    if (req.method === 'GET') {
      const all = (await db('HVALS', 'files')).map(s => JSON.parse(s));
      return out(200, all);
    }
    if (req.method !== 'POST') return out(405, { error: 'Method tidak didukung' });

    if (action === 'save') {
      const name = String(body.name || '').trim();
      if (!name) return out(400, { error: 'Nama file wajib diisi' });
      const old = body.id ? await get(body.id) : null;
      const f = old || { id: randomUUID(), code: '', history: [], fav: false, share: null };
      const code = String(body.code ?? '');
      if (old && old.code !== code) f.history = [{ code: old.code, at: old.updated }, ...old.history].slice(0, 5);
      Object.assign(f, { name, code, updated: Date.now() });
      await put(f);
      return out(200, f);
    }
    const f = await get(id);
    if (!f) return out(404, { error: 'File tidak ditemukan' });
    if (action === 'delete') {
      if (f.share) await db('HDEL', 'shares', f.share);
      await db('HDEL', 'files', id);
      return out(200, { ok: true });
    }
    if (action === 'fav') f.fav = !f.fav;
    else if (action === 'share') {
      if (f.share) { await db('HDEL', 'shares', f.share); f.share = null; }
      else { f.share = randomUUID(); await db('HSET', 'shares', f.share, f.id); }
    } else return out(400, { error: 'Aksi tidak dikenal' });
    await put(f);
    return out(200, f);
  } catch (e) {
    console.error(e);
    return out(500, { error: 'Server error' });
  }
}
