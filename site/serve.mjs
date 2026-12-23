// Serves site/dist and forwards POST /mcp to a running MCP server, so the Try it page can
// reach it from the browser.
//   PORT=4000 MCP_UPSTREAM=http://127.0.0.1:8000/mcp node site/serve.mjs
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = join(dirname(fileURLToPath(import.meta.url)), 'dist');
const port = Number(process.env.PORT ?? 4000);
const upstream = process.env.MCP_UPSTREAM ?? 'http://127.0.0.1:8000/mcp';
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript' };
const forwarded = ['content-type', 'accept', 'mcp-protocol-version', 'mcp-method', 'mcp-name', 'authorization'];

createServer(async (req, res) => {
  const path = new URL(req.url, 'http://x').pathname;
  if (path === '/mcp' && req.method === 'POST') {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const headers = {};
    for (const h of forwarded) if (req.headers[h]) headers[h] = req.headers[h];
    for (const [k, v] of Object.entries(req.headers)) if (k.startsWith('mcp-param-')) headers[k] = v;
    try {
      const up = await fetch(upstream, { method: 'POST', headers, body: Buffer.concat(chunks) });
      const out = { 'content-type': up.headers.get('content-type') ?? 'application/json' };
      if (up.headers.get('www-authenticate')) out['www-authenticate'] = up.headers.get('www-authenticate');
      res.writeHead(up.status, out);
      res.end(Buffer.from(await up.arrayBuffer()));
    } catch {
      res.writeHead(502, { 'content-type': 'text/plain' });
      res.end(`No MCP server at ${upstream}`);
    }
    return;
  }
  const file = normalize(join(dist, path === '/' ? 'index.html' : path));
  if (!file.startsWith(dist)) {
    res.writeHead(404).end();
    return;
  }
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
  }
}).listen(port, () => console.log(`docs at http://localhost:${port}/ (MCP requests go to ${upstream})`));
