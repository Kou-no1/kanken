// 漢検まなび帖 — Node標準機能だけのローカル確認用サーバー。
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const port = Number(process.argv[2]) || 8127;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.md': 'text/plain' };
http.createServer(async (request, response) => {
  try {
    const pathname = decodeURIComponent(new URL(request.url, `http://127.0.0.1:${port}`).pathname);
    const file = resolve(root, `.${pathname === '/' ? '/index.html' : pathname}`);
    if (!file.startsWith(resolve(root) + sep) || file.includes(`${sep}.git${sep}`)) { response.writeHead(403); response.end(); return; }
    const bytes = await readFile(file);
    response.writeHead(200, { 'Content-Type': `${types[extname(file)] || 'application/octet-stream'};charset=utf-8`, 'Cache-Control': 'no-cache' });
    response.end(bytes);
  } catch (_error) { response.writeHead(404); response.end('Not found'); }
}).listen(port, '127.0.0.1', () => process.stdout.write(`確認用URL: http://127.0.0.1:${port}\n`));
