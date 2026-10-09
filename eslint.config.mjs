// ESLint flat config. Module boundaries follow docs/24-REPOSITORY-STRUCTURE.md:
//   apps    → may import modules and packages (composition only, no business logic)
//   modules → may import packages and other modules' public entry only (index), never internals
//   packages → may import other packages only
// Rules are written as prohibitions (default allow) so external libraries need no listing; internals are
// protected separately by no-restricted-imports (public entry only).
import js from '@eslint/js';
import boundaries from 'eslint-plugin-boundaries';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      '**/dist/**',
      '**/.next/**',
      '**/node_modules/**',
      '**/generated/**',
      'docs/**',
      '**/next-env.d.ts',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    languageOptions: { globals: { ...globals.node } },
    plugins: { boundaries },
    settings: {
      'boundaries/elements': [
        { type: 'app', pattern: 'apps/*', capture: ['app'] },
        { type: 'module', pattern: 'modules/*', capture: ['module'] },
        { type: 'package', pattern: 'packages/*', capture: ['package'] },
      ],
      'boundaries/include': ['apps/**/*', 'modules/**/*', 'packages/**/*'],
      // resolves `.js` specifiers to `.ts` sources and workspace packages to their folders
      'import/resolver': {
        typescript: {
          alwaysTryTypes: true,
          project: ['apps/*/tsconfig.json', 'packages/*/tsconfig.json', 'modules/*/tsconfig.json'],
          noWarnOnMultipleProjects: true,
        },
      },
    },
    rules: {
      'boundaries/dependencies': [
        'error',
        {
          default: 'allow',
          policies: [
            // packages are the foundation: they never depend on modules or apps
            { from: { element: { type: 'package' } }, disallow: { to: { element: { type: 'module' } } } },
            { from: { element: { type: 'package' } }, disallow: { to: { element: { type: 'app' } } } },
            // modules never depend on apps
            { from: { element: { type: 'module' } }, disallow: { to: { element: { type: 'app' } } } },
            // apps never depend on other apps
            {
              from: { element: { type: 'app' } },
              disallow: { to: { element: { type: 'app', captured: { app: '!{{ from.captured.app }}' } } } },
            },
            // across elements, only the public entry may be imported (never another element's internals)
            ...['package', 'module', 'app'].map((type) => ({
              disallow: {
                to: {
                  element: {
                    type,
                    captured: { [type]: `!{{ from.captured.${type} }}` },
                    fileInternalPath: '!{src/index.ts,dist/index.d.ts,dist/index.js}',
                  },
                },
              },
            })),
          ],
        },
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@travel-os/*/src/*', '@travel-os/*/dist/*'],
              message: 'Import the public entry of a workspace package or module, never its internals.',
            },
            { group: ['**/apps/*'], message: 'Nothing imports from apps.' },
            {
              group: ['**/packages/*/**', '**/modules/*/**'],
              message:
                'Import a workspace package or module by its name (@travel-os/…), never by relative path.',
            },
          ],
        },
      ],
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      'no-console': 'error',
      eqeqeq: ['error', 'always'],
    },
  },
  {
    // domain-kernel holds pure, reusable primitives only (money/time/identity/validation helpers): it imports no
    // other workspace package. Partner, channel, file-format, AI and OCR logic live in intake/connectors/migration-kit.
    files: ['packages/domain-kernel/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@travel-os/*'],
              message: 'domain-kernel is the foundation: it never imports another workspace package.',
            },
            {
              group: ['**/packages/*/**', '**/modules/*/**', '**/apps/*', '../../*/**', '../../../*/**'],
              message: 'domain-kernel never imports other packages, modules or apps.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['**/*.test.ts', '**/test/**/*.ts', 'scripts/**/*', '**/*.mjs', '**/*.cjs'],
    rules: { 'no-console': 'off' },
  },
);
