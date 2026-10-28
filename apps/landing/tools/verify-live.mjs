// Verifies a DEPLOYED landing page against the release manifest. Dependency-free (Node 22).
//   node tools/verify-live.mjs --base https://tripperticket.com [--manifest release/SHA256SUMS]
//   node tools/verify-live.mjs --base http://127.0.0.1:8080 --local     (local rehearsal: skips HTTPS/redirect checks)
// Exit code 0 only if every check passes. Output is the deployment evidence.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const opt = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const base = opt('--base', 'https://tripperticket.com').replace(/\/$/, '');
const local = args.includes('--local');
const manifestPath = opt(
  '--manifest',
  join(dirname(fileURLToPath(import.meta.url)), '..', 'release', 'SHA256SUMS'),
);
const host = new URL(base).host;

let failures = 0;
const check = (ok, name, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`);
  if (!ok) failures++;
};
const get = (url, init = {}) => fetch(url, { redirect: 'manual', ...init });
const sha = (buf) => createHash('sha256').update(buf).digest('hex');

// 1. every public file is byte-identical to the released artifact
const entries = readFileSync(manifestPath, 'utf8')
  .trim()
  .split('\n')
  .map((l) => {
    const [hash, ...rest] = l.split('  ');
    return { hash, path: rest.join('  ') };
  })
  .filter((e) => e.path !== '.htaccess' && !e.path.startsWith('api/'));
for (const { hash, path } of entries) {
  const url =
    path === 'index.html' ? '/' : path.endsWith('/index.html') ? '/' + path.slice(0, -10) : '/' + path;
  try {
    const res = await get(base + url);
    const body = Buffer.from(await res.arrayBuffer());
    check(
      res.status === 200 && sha(body) === hash,
      `file ${path}`,
      res.status !== 200 ? `HTTP ${res.status}` : sha(body) === hash ? '' : 'HASH MISMATCH',
    );
  } catch (e) {
    check(false, `file ${path}`, e.message);
  }
}

// 2. 404 behaviour
try {
  const res = await get(`${base}/__tt-not-found__`);
  const body = await res.text();
  check(
    res.status === 404 && body.includes('This page does not exist'),
    'unknown URL returns a real 404 with the custom page',
    `HTTP ${res.status}`,
  );
} catch (e) {
  check(false, 'unknown URL returns a real 404 with the custom page', e.message);
}

// 3. headers on the home page
try {
  const res = await get(base + '/');
  const h = (n) => res.headers.get(n) ?? '';
  check(/default-src 'none'/.test(h('content-security-policy')), 'Content-Security-Policy present');
  check(h('x-content-type-options') === 'nosniff', 'X-Content-Type-Options: nosniff');
  if (!local) check(/max-age=\d+/.test(h('strict-transport-security')), 'Strict-Transport-Security present');
} catch (e) {
  check(false, 'security headers readable', e.message);
}

// 4. HTTPS and host canonicalisation (production only)
if (!local) {
  check(base.startsWith('https://'), 'base URL uses https (certificate validated by the TLS stack)');
  const apexHttp = await get(`http://${host}/`).catch((e) => ({
    status: 0,
    headers: new Headers(),
    error: e.message,
  }));
  check(
    apexHttp.status === 301 && apexHttp.headers.get('location') === `https://${host}/`,
    'http://apex redirects 301 to https://apex/',
    `${apexHttp.status} ${apexHttp.headers.get('location') ?? apexHttp.error ?? ''}`,
  );
  for (const url of [`https://www.${host}/`, `http://www.${host}/`]) {
    const r = await get(url).catch((e) => ({ status: 0, headers: new Headers(), error: e.message }));
    check(
      r.status === 301 && r.headers.get('location') === `https://${host}/`,
      `${url} redirects 301 to https://${host}/`,
      `${r.status} ${r.headers.get('location') ?? r.error ?? ''}`,
    );
  }
}

console.log(failures ? `\n${failures} check(s) FAILED` : '\nALL CHECKS PASSED');
process.exit(failures ? 1 : 0);
