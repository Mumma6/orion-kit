---

name: orion-adapter
description: Replace Orion email or billing providers, adjust a shared workspace contract or remove a provider dependency while keeping consumers isolated.
---

Read packages/AGENTS.md and apps/docs/content/customize.md. Identify the owning package and inspect its explicit exports. Inspect the affected graph with pnpm exec turbo run build --filter=app --dry=json.

1. For mail, implement MailTransport and select it in packages/email/src/provider.ts. Prove retries use the original id and leave a failed row pending.
2. For payments, implement Billing in packages/payment/src/billing.ts. Preserve deletion checks, receipt uniqueness and ownership verification. Rehearse a legacy upgrade. Use synthetic provider responses only.
3. Keep secrets in server configuration. Update the environment example and operations guide. Verify that web and docs still start without credentials.
4. Run pnpm check, pnpm test:db, pnpm build and pnpm test:e2e. Report any live provider behavior that remains unverified.
