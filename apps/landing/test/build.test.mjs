import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { build, loadConfig } from '../tools/build.mjs';

const base = loadConfig();
const withMode = (mode) => ({
  ...base,
  earlyAccess: { ...base.earlyAccess, mode },
  controller: { name: 'Example Controller', contact: 'privacy@example.invalid' },
});
const tmp = () => mkdtempSync(join(tmpdir(), 'tt-landing-'));
const read = (dir, rel) => readFileSync(join(dir, rel), 'utf8');
const ids = (html) => [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);

function resolves(dist, href) {
  const path = href.split('#')[0].split('?')[0];
  if (path === '' || path === '/') return existsSync(join(dist, 'index.html'));
  const p = join(dist, path);
  return existsSync(p) && (!p.endsWith('/') || existsSync(join(p, 'index.html')));
}

for (const mode of ['pending', 'form']) {
  test(`${mode} build: pages are complete, local and self-consistent`, () => {
    const out = tmp();
    try {
      const { files } = build({ config: withMode(mode), outDir: out });
      for (const page of ['index.html', 'privacy/index.html', '404.html']) {
        const html = read(out, page);
        assert.match(html, /<html lang="en" dir="ltr">/, `${page} lang/dir`);
        const title = /<title>([^<]+)<\/title>/.exec(html)?.[1] ?? '';
        assert.ok(title.length > 10 && title.length <= 70, `${page} title length ${title.length}`);
        const desc = /<meta\s+name="description"\s+content="([^"]+)"/.exec(html)?.[1] ?? '';
        assert.ok(desc.length >= 20 && desc.length <= 165, `${page} description length ${desc.length}`);
        assert.equal((html.match(/<h1[\s>]/g) ?? []).length, 1, `${page} exactly one h1`);
        assert.ok(!/style="/.test(html), `${page} has an inline style attribute (blocked by CSP)`);
        assert.ok(
          !/<script(?![^>]*\bsrc=)(?![^>]*application\/ld\+json)[^>]*>/.test(html),
          `${page} has an inline script`,
        );
        assert.ok(!/\{\{|<!--@/.test(html), `${page} has unresolved template syntax`);
        // no third-party loads: every src/href/action must be local or an in-page anchor
        for (const m of html.matchAll(/\s(?:src|href|action)="([^"]*)"/g)) {
          const v = m[1];
          if (v.startsWith('https://tripperticket.com/') && /rel="canonical"/.test(html)) continue; // canonical link
          assert.ok(!/^(https?:)?\/\//.test(v), `${page} external reference ${v}`);
          if (v.startsWith('/')) assert.ok(resolves(out, v), `${page} broken link ${v}`);
          if (v.startsWith('#')) assert.ok(ids(html).includes(v.slice(1)), `${page} missing anchor ${v}`);
        }
        const all = ids(html);
        assert.equal(new Set(all).size, all.length, `${page} duplicate ids`);
        // every text-like control has a label
        for (const m of html.matchAll(/<(input|select|textarea)\b([^>]*)>/g)) {
          if (/type="(hidden|submit)"/.test(m[2])) continue;
          const id = /\sid="([^"]+)"/.exec(m[2])?.[1];
          assert.ok(
            id && new RegExp(`<label[^>]*for="${id}"`).test(html),
            `${page} control without label: ${m[0]}`,
          );
        }
      }
      const home = read(out, 'index.html');
      assert.match(home, /<link rel="canonical" href="https:\/\/tripperticket\.com\/" \/>/);
      assert.match(
        home,
        /property="og:image" content="https:\/\/tripperticket\.com\/assets\/img\/og-image\.png"/,
      );
      assert.ok(existsSync(join(out, 'assets/img/og-image.png')));
      assert.match(read(out, 'sitemap.xml'), /<loc>https:\/\/tripperticket\.com\/<\/loc>/);
      assert.match(read(out, 'robots.txt'), /Sitemap: https:\/\/tripperticket\.com\/sitemap\.xml/);
      const htaccess = read(out, '.htaccess');
      assert.match(htaccess, /RewriteRule \^ https:\/\/tripperticket\.com%\{REQUEST_URI\} \[L,R=301\]/);
      assert.match(htaccess, /RewriteCond %\{HTTP_HOST\} \^www\\\.tripperticket\\\.com\$/);
      assert.ok(files.includes('.htaccess'));
      // honesty guard: nothing implies availability
      assert.ok(/under development|in development/i.test(home));
      assert.ok(!/\b(now available|live today|trusted by|testimonial|customers worldwide)\b/i.test(home));
      if (mode === 'pending') {
        assert.ok(!existsSync(join(out, 'api')), 'pending build must not ship the form handler');
        assert.ok(
          !/<form\b/.test(home) && !/early-access\.php/.test(home),
          'pending build must not contain a form',
        );
        assert.ok(!files.some((f) => f.endsWith('.php')));
      } else {
        assert.ok(existsSync(join(out, 'api/early-access.php')));
        assert.match(home, /<form id="ea-form"/);
        assert.match(read(out, 'privacy/index.html'), /Example Controller/);
      }
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  });

  test(`${mode} build is deterministic`, () => {
    const a = tmp();
    const b = tmp();
    try {
      const m1 = build({ config: withMode(mode), outDir: a }).manifest;
      const m2 = build({ config: withMode(mode), outDir: b }).manifest;
      assert.deepEqual(m1, m2);
    } finally {
      rmSync(a, { recursive: true, force: true });
      rmSync(b, { recursive: true, force: true });
    }
  });
}

test('form mode is refused without controller details', () => {
  const cfgPath = join(tmp(), 'cfg.json');
  assert.throws(
    () => build({ config: { ...withMode('form'), controller: { name: '', contact: '' } }, outDir: tmp() }),
    /controller|privacy/i,
  );
  void cfgPath;
});

test('committed config stays in the safe pending mode', () => {
  assert.equal(base.earlyAccess.mode, 'pending');
});
