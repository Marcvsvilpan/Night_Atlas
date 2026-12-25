import { sourceFile } from './paths.mjs';
import http from 'node:http';
import { readFile, realpath } from 'node:fs/promises';
import path from 'node:path';
const root = await realpath(process.argv[2] ?? '.');
const development = process.argv.includes('--source');
const portIndex = process.argv.indexOf('--port');
const port = Number(portIndex < 0 ? 8765 : process.argv[portIndex + 1]);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Port must be 1–65535');
const binary = { '.pbf':'application/x-protobuf', '.png':'image/png', '.pdf':'application/pdf', '.zip':'application/zip' };
const types = { '.html':'text/html', '.js':'text/javascript', '.mjs':'text/javascript', '.css':'text/css', '.json':'application/json', '.svg':'image/svg+xml', '.csv':'text/csv' };
const server = http.createServer(async (req, res) => {
  if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405, { Allow: 'GET, HEAD' }).end(); return; }
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (pathname.split('/').some(part => part.startsWith('.'))) { res.writeHead(403).end(); return; }
    const relative = (pathname.endsWith('/') ? pathname + 'index.html' : pathname).slice(1);
    const file = await realpath(path.join(root, development ? sourceFile(relative) : relative));
    if (!file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
    const data = await readFile(file);
    res.writeHead(200, { 'Content-Type': binary[path.extname(file)] ?? (types[path.extname(file)] ?? 'application/octet-stream') + '; charset=utf-8', 'Content-Length': data.length, 'Cache-Control':'no-cache' });
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch { res.writeHead(404).end('Not found'); }
});
server.on('error', error => { console.error(error.message); process.exitCode = 1; });
server.listen(port, '127.0.0.1', () => console.log('Night Atlas: http://127.0.0.1:' + port + '/ (Ctrl+C to stop)'));
