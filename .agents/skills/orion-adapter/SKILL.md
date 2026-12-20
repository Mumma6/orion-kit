---
name: orion-adapter
description: Connect or replace a provider in Orion, including Stripe checkout, Better Auth, Trigger.dev, React Email, Resend, Axiom or PostHog.
---

Read `apps/docs/src/content/docs/docs/services.md` and the provider package exports.

1. Trace the caller and the SDK transport. Keep public types in contracts, secrets in server configuration and SDK types inside the provider.
2. Handle missing configuration, timeout, malformed response, retries and duplicate delivery. Use the provider idempotency key consistently. For Stripe verify raw signatures and refresh canonical state under the owner lock.
3. Stub outbound calls only. Assert the resulting database state, failure signal and absence of personal data from logs. Cover disabled and enabled modes.
4. Run `pnpm test:integration` and `pnpm check`. Update `.env.example` and the deployment guide. Name the real provider checks still required.
