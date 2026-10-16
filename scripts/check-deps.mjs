// Dependency direction of the workspace packages (owner, 2026-10-02):
//   domain-kernel  → no workspace package (pure primitives only)
//   migration-kit  → domain-kernel
//   connectors     → domain-kernel
//   auth           → domain-kernel, contracts, database (never the reverse; apps compose it)
// Checks package.json dependencies AND every import form in the sources (static, side-effect, re-export, dynamic,
// either quote style, subpaths, relative paths into a sibling package). Self-test: scripts/check-deps.test.mjs.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ALLOWED = {
  'domain-kernel': [],
  'migration-kit': ['domain-kernel'],
  connectors: ['domain-kernel'],
  auth: ['domain-kernel', 'contracts', 'database'],
};

/** Workspace packages a source text imports. */
export function importsOf(src, pkg) {
  const found = new Set();
  const others = Object.keys(ALLOWED).filter((p) => p !== pkg);
  for (const m of src.matchAll(/(?:from|import|import\s*\()\s*['"]@travel-os\/([a-z-]+)(?:\/[^'"]*)?['"]/g))
    found.add(m[1]);
  for (const m of src.matchAll(/['"](?:\.\.\/)+(?:packages\/)?([a-z-]+)\/(?:src|dist)\b[^'"]*['"]/g))
    if (others.includes(m[1])) found.add(m[1]);
  return found;
}

/** Violations of the allowed direction for one package, given its manifest and source texts. */
export function violations(pkg, manifest, sources) {
  const deps = Object.keys({ ...manifest.dependencies, ...manifest.devDependencies })
    .filter((d) => d.startsWith('@travel-os/'))
    .map((d) => d.slice('@travel-os/'.length));
  const imported = new Set(sources.flatMap((s) => [...importsOf(s, pkg)]));
  return {
    imported: [...imported],
    bad: [...new Set([...deps, ...imported])].filter((d) => !(ALLOWED[pkg] ?? []).includes(d)),
  };
}

const files = (dir) =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : p.endsWith('.ts') ? [p] : [];
  });

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let failed = 0;
  for (const pkg of Object.keys(ALLOWED)) {
    const manifest = JSON.parse(readFileSync(`packages/${pkg}/package.json`, 'utf8'));
    const { imported, bad } = violations(
      pkg,
      manifest,
      files(`packages/${pkg}/src`).map((f) => readFileSync(f, 'utf8')),
    );
    if (bad.length) {
      failed++;
      console.error(
        `${pkg}: must not depend on ${bad.join(', ')} (allowed: ${ALLOWED[pkg].join(', ') || 'none'})`,
      );
    } else console.log(`${pkg}: ok (${imported.join(', ') || 'no workspace imports'})`);
  }
  process.exit(failed ? 1 : 0);
}
