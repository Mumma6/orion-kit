# PostgreSQL upgrades

Each migration has a three-digit sequence and a descriptive suffix. Applied checksums are permanent. The runner wraps all pending files in one transaction. Avoid commands that cannot execute there. The 001 baseline represents the previous schema for existing installations.

Update tests/data.integration.ts with a representative old row. Assert ownership, row counts, login and billing access after an upgrade and a second migration run. Document any manual repair and rollback boundary in apps/docs/content/migration.md.
