# modules/

Bounded contexts (docs/24-REPOSITORY-STRUCTURE.md, docs/02-ARCHITECTURE.md). Each module is a workspace package
`@travel-os/<context>` with a public entry (`src/index.ts`); other modules and apps import only that entry
(enforced by ESLint boundaries). Domain code here has no dependency on NestJS, Next.js or the database driver.

Empty in P0 by design: the first modules (tenancy, identity, audit) arrive in P1 as vertical slices, each
with its migration, RLS proofs and contract tests.
