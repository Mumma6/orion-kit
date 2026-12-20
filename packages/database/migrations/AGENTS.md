# PostgreSQL upgrades

Files 001 through 004 are immutable. They upgrade original Orion databases, including installations created by schema push. Preserve their SHA-256 checksums in orion_versions. Never replay the original incomplete Drizzle journal.

For new changes edit packages/database/src/schema.ts and run pnpm db:generate. Inspect the new SQL in packages/database/drizzle and commit its metadata. Never change applied migrations. Run pnpm db:migrate separately from builds. The legacy bridge and the Drizzle batch are independent transactions serialized by a direct session lock.

Use the loopback orion_test database for pnpm test:integration. Add versioned fixtures to packages/database/test/migration.integration.test.ts. Verify row counts, IDs, ownership, credential links, billing, rollback and a second run. Keep upgrade and recovery instructions in apps/docs current.
