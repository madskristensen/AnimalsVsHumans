import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';

const port = Number(process.argv[2] || 8097);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error('Choose a port number between 1 and 65535.');
  process.exit(1);
}

const types = new Map(Object.entries({
  html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8',
  mjs: 'text/javascript; charset=utf-8', svg: 'image/svg+xml', png: 'image/png', webmanifest: 'application/manifest+json',
}));
const server = createServer(async (request, response) => {
  if (!['GET', 'HEAD'].includes(request.method)) return response.writeHead(405, { Allow: 'GET, HEAD' }).end();
  const path = request.url.split('?')[0];
  const file = path === '/' ? 'index.html' : /^\/([a-z0-9][a-z0-9.-]*)$/.exec(path)?.[1];
  const type = file && types.get(file.split('.').pop());
  if (!type) return response.writeHead(404).end();
  try {
    const data = await readFile(new URL(`../${file}`, import.meta.url));
    response.writeHead(200, { 'Content-Type': type, 'Content-Length': data.length, 'Cache-Control': 'no-store' });
    response.end(request.method === 'HEAD' ? undefined : data);
  } catch (error) {
    if (error.code === 'ENOENT') return response.writeHead(404).end();
    console.error(`Could not serve ${file}: ${error.message}`);
    response.writeHead(500).end();
  }
});

server.on('error', error => {
  console.error(error.code === 'EADDRINUSE' ? `Port ${port} is in use. Close the other server or run play-local.cmd with a different port number.` : error.message);
  process.exitCode = 1;
});
server.listen(port, '127.0.0.1', () => {
  const url = `http://127.0.0.1:${port}/`;
  console.log(`Game preview: ${url}\nPress Ctrl+C to stop.`);
  const opener = spawn(process.env.ComSpec || 'cmd.exe', ['/d', '/c', 'start', '', url], { stdio: 'ignore' });
  const browserError = () => console.error(`Could not open your browser. Open ${url} manually.`);
  opener.on('error', browserError);
  opener.on('exit', code => { if (code !== 0) browserError(); });
});