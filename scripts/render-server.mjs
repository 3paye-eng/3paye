import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../dist/', import.meta.url)).replace(/\/$/, '');
const names = new Set(['account','catalog','estates','leads','publications','reference','team','upload']);
const handlers = new Map();
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.woff2':'font/woff2','.mp4':'video/mp4'};
const maxBody = 2_710_100;

async function serve(req, res) {
  res.status = code => { res.statusCode = code; return res; };
  res.json = value => { res.setHeader('Content-Type', 'application/json; charset=utf-8'); return res.end(JSON.stringify(value)); };
  try {
    const url = new URL(req.url, 'http://local.invalid');
    if (url.pathname === '/healthz') return res.status(200).json({ ok: true });
    if (url.pathname.startsWith('/api/')) {
      const name = url.pathname.slice(5);
      if (!names.has(name)) return res.status(404).json({ error: 'Not found' });
      res.setHeader('Cache-Control', 'no-store');
      req.query = Object.fromEntries(url.searchParams);
      if (['POST','PUT','DELETE'].includes(req.method)) {
        if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) return res.status(415).json({ error: 'JSON required' });
        if (Number(req.headers['content-length']) > maxBody) return res.status(413).json({ error: 'Request too large' });
        let size = 0;
        const chunks = [];
        for await (const chunk of req.iterator({ destroyOnReturn: false })) {
          size += chunk.length;
          if (size > maxBody) { res.setHeader('Connection','close'); return res.status(413).json({ error: 'Request too large' }); }
          chunks.push(chunk);
        }
        try { req.body = JSON.parse(Buffer.concat(chunks).toString('utf8')); }
        catch { return res.status(400).json({ error: 'Invalid JSON' }); }
      }
      if (!handlers.has(name)) handlers.set(name, import(`../api/${name}.js`).then(m => m.default));
      return await (await handlers.get(name))(req,res);
    }
    if (!['GET','HEAD'].includes(req.method)) return res.status(405).json({ error: 'Method not allowed' });
    let path;
    try { path = decodeURIComponent(url.pathname); } catch { return res.status(400).end(); }
    const file = resolve(root, '.'+(path==='/'?'/index.html':path));
    if (!file.startsWith(root+sep) || path.split('/').some(part=>part.startsWith('.'))) return res.status(404).end();
    const info = await stat(file).catch(()=>null);
    if (!info?.isFile()) return res.status(404).end();
    res.setHeader('Content-Type',types[extname(file)]||'application/octet-stream');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Content-Length',info.size);
    res.setHeader('Cache-Control',path.startsWith('/assets/')?'public, max-age=31536000, immutable':'no-cache');
    if (req.method==='HEAD') return res.end();
    const stream=createReadStream(file);
    stream.on('error',()=>res.destroy());
    stream.pipe(res);
  } catch {
    if (res.headersSent) return res.destroy();
    return res.status(500).json({ error: 'Service unavailable' });
  }
}

createServer({requestTimeout:30000,headersTimeout:15000},serve).listen(Number(process.env.PORT||10000),'0.0.0.0');
