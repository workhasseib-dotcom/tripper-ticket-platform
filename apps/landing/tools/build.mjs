// Dependency-free static build for the Tripper Ticket landing page.
// Output is deterministic: no timestamps, fixed file order, fixed zip mtimes. Same inputs => same SHA-256.
import { createHash } from 'node:crypto';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const TEXT = new Set(['.html', '.css', '.js', '.txt', '.xml', '.php', '.svg', '.htaccess', '']);
const FINGERPRINT = new Set(['.css', '.js']);

const sha = (buf) => createHash('sha256').update(buf).digest('hex');
const ext = (p) => (p.includes('.') ? p.slice(p.lastIndexOf('.')).toLowerCase() : '');
const escapeHtml = (s) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir).sort()) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
}

export function validateConfig(c) {
  if (!/^https:\/\/[a-z0-9.-]+$/.test(c.siteUrl))
    throw new Error('siteUrl must be https://host without a trailing slash');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(c.releaseDate)) throw new Error('releaseDate must be YYYY-MM-DD');
  if (!['pending', 'form'].includes(c.earlyAccess?.mode))
    throw new Error('earlyAccess.mode must be pending or form');
  if (c.earlyAccess.mode === 'form' && !(c.controller?.name?.trim() && c.controller?.contact?.trim())) {
    throw new Error('earlyAccess.mode=form requires controller.name and controller.contact (privacy notice)');
  }
  return c;
}

export function loadConfig(path = join(ROOT, 'site.config.json')) {
  return validateConfig(JSON.parse(readFileSync(path, 'utf8')));
}

function conditionals(text, mode) {
  return text.replace(/<!--@if (pending|form)-->([\s\S]*?)<!--@endif-->/g, (_, m, body) =>
    m === mode ? body : '',
  );
}

/** Builds dist/ and returns { outDir, files, manifest }. */
export function build({ config = loadConfig(), outDir = join(ROOT, 'dist') } = {}) {
  validateConfig(config);
  const mode = config.earlyAccess.mode;
  const host = new URL(config.siteUrl).host;
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  cpSync(join(ROOT, 'src'), outDir, { recursive: true });
  if (mode !== 'form') rmSync(join(outDir, 'api'), { recursive: true, force: true });

  // fingerprint css/js
  const assetMap = {};
  for (const file of walk(outDir)) {
    const rel = relative(outDir, file).split(sep).join('/');
    if (!FINGERPRINT.has(ext(rel)) || !rel.startsWith('assets/')) continue;
    const hash = sha(readFileSync(file)).slice(0, 10);
    const hashed = rel.replace(/(\.[a-z]+)$/, `.${hash}$1`);
    assetMap[rel] = '/' + hashed;
    cpSync(file, join(outDir, hashed));
    rmSync(file);
  }

  const vars = {
    SITE_URL: config.siteUrl,
    HOST_RE: host.replace(/\./g, '\\.'),
    YEAR: config.releaseDate.slice(0, 4),
    BUILD_DATE: config.releaseDate,
    CONTROLLER_NAME: escapeHtml(config.controller?.name ?? ''),
    CONTROLLER_CONTACT: escapeHtml(config.controller?.contact ?? ''),
  };
  for (const file of walk(outDir)) {
    const rel = relative(outDir, file).split(sep).join('/');
    if (!TEXT.has(ext(rel)) || rel.startsWith('assets/fonts/')) continue;
    let text = readFileSync(file, 'utf8');
    text = conditionals(text, mode);
    text = text.replace(/\{\{ASSET:([^}]+)\}\}/g, (_, p) => {
      if (!assetMap[p]) throw new Error(`unknown asset ${p} referenced in ${rel}`);
      return assetMap[p];
    });
    text = text.replace(/\{\{([A-Z_]+)\}\}/g, (m, k) => {
      if (!(k in vars)) throw new Error(`unknown token ${m} in ${rel}`);
      return vars[k];
    });
    if (/\{\{|<!--@/.test(text)) throw new Error(`unresolved template syntax in ${rel}`);
    writeFileSync(file, text);
  }

  const pages = ['/', '/privacy/'];
  writeFileSync(
    join(outDir, 'sitemap.xml'),
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      pages
        .map((p) => `  <url><loc>${config.siteUrl}${p}</loc><lastmod>${config.releaseDate}</lastmod></url>`)
        .join('\n') +
      '\n</urlset>\n',
  );

  // deterministic mtimes, then manifest
  const stamp = new Date(`${config.releaseDate}T00:00:00Z`);
  const files = walk(outDir)
    .map((f) => relative(outDir, f).split(sep).join('/'))
    .sort();
  for (const f of files) utimesSync(join(outDir, f), stamp, stamp);
  const manifest = files.map((f) => `${sha(readFileSync(join(outDir, f)))}  ${f}`);
  return { outDir, files, manifest, mode, stamp };
}

/** Packs dist into a deterministic zip and writes release/ metadata. */
export function release(
  { outDir, files, manifest, mode, version, commit = 'unknown' },
  releaseDir = join(ROOT, 'release'),
) {
  rmSync(releaseDir, { recursive: true, force: true });
  mkdirSync(releaseDir, { recursive: true });
  const zipName = `tripper-ticket-landing-${version}-${mode}.zip`;
  const zipPath = join(releaseDir, zipName);
  const r = spawnSync('zip', ['-X', '-q', '-9', zipPath, '-@'], {
    cwd: outDir,
    input: files.join('\n') + '\n',
  });
  if (r.error?.code === 'ENOENT') {
    // No `zip` tool (for example a plain Windows machine): dist/ is built; only the packaging is skipped.
    writeFileSync(join(releaseDir, 'SHA256SUMS'), manifest.join('\n') + '\n');
    return { zipPath: null, zipHash: null };
  }
  if (r.status !== 0) throw new Error(`zip failed: ${r.stderr?.toString() ?? r.error?.message}`);
  const zipHash = sha(readFileSync(zipPath));
  writeFileSync(join(releaseDir, 'SHA256SUMS'), manifest.join('\n') + '\n');
  writeFileSync(join(releaseDir, `${zipName}.sha256`), `${zipHash}  ${zipName}\n`);
  writeFileSync(
    join(releaseDir, 'BUILD-INFO.json'),
    JSON.stringify(
      { version, mode, commit, zip: zipName, zipSha256: zipHash, fileCount: files.length },
      null,
      2,
    ) + '\n',
  );
  return { zipPath, zipHash };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const config = loadConfig();
  const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
  const b = build({ config });
  const commit = process.env.LANDING_COMMIT ?? 'unknown';
  const r = release({ ...b, version: pkg.version, commit });
  console.log(
    `built ${b.files.length} files (${b.mode} mode) -> ${relative(process.cwd(), b.outDir) || b.outDir}`,
  );
  if (r.zipPath) console.log(`artifact ${r.zipPath}\nsha256   ${r.zipHash}`);
  else console.log('zip tool not found: dist/ and release/SHA256SUMS were written, packaging skipped');
  if (!existsSync(join(ROOT, 'release'))) process.exit(1);
}
