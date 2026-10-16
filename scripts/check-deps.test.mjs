// Self-test of the dependency-direction guard (run by scripts/verify.sh with node --test).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { violations } from './check-deps.mjs';

const none = { dependencies: {} };
test('domain-kernel: every import form of another workspace package is a violation', () => {
  for (const src of [
    "import { x } from '@travel-os/migration-kit';",
    'import "@travel-os/connectors";',
    "export * from '@travel-os/migration-kit';",
    "const m = await import('@travel-os/connectors/sub');",
    "import { y } from '../../connectors/src/index.js';",
  ])
    assert.notDeepEqual(violations('domain-kernel', none, [src]).bad, [], src);
});
test('domain-kernel: a manifest dependency on another workspace package is a violation', () => {
  assert.deepEqual(
    violations('domain-kernel', { dependencies: { '@travel-os/connectors': 'workspace:*' } }, []).bad,
    ['connectors'],
  );
});
test('allowed directions pass; reverse directions fail', () => {
  assert.deepEqual(violations('connectors', none, ["import { a } from '@travel-os/domain-kernel';"]).bad, []);
  assert.deepEqual(
    violations('migration-kit', none, ["import { a } from '@travel-os/domain-kernel';"]).bad,
    [],
  );
  assert.deepEqual(violations('connectors', none, ["import { a } from '@travel-os/migration-kit';"]).bad, [
    'migration-kit',
  ]);
  assert.deepEqual(violations('migration-kit', none, ["import { a } from '@travel-os/connectors';"]).bad, [
    'connectors',
  ]);
  assert.deepEqual(violations('domain-kernel', none, ["import { a } from 'node:crypto';"]).bad, []);
});

test('auth may use domain-kernel, contracts and database only; nothing foundational may import auth', () => {
  for (const ok of ['domain-kernel', 'contracts', 'database'])
    assert.deepEqual(violations('auth', none, [`import { a } from '@travel-os/${ok}';`]).bad, []);
  assert.deepEqual(violations('auth', none, ["import { a } from '@travel-os/connectors';"]).bad, [
    'connectors',
  ]);
  assert.notDeepEqual(violations('domain-kernel', none, ["import { a } from '@travel-os/auth';"]).bad, []);
  assert.notDeepEqual(violations('connectors', none, ["import { a } from '@travel-os/auth';"]).bad, []);
});
