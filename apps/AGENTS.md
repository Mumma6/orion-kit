# Application ownership

- `web/app` is prerendered. Keep essential navigation working with no environment variables. Examples use browser state.
- `app/app` owns route assembly. Put reusable feature logic in `app/features`. Use Server Components for the initial read, an actor-scoped client cache for interactive data and the shared UI primitives for forms. Check session changes during soft navigation.
- `api/app` owns HTTP. Compose `http/route.ts` and `http/body.ts` with feature operations. Use `authenticated` for private reads and writes. Keep the Stripe signature check on raw bytes. Return only contract fields and safe errors.
- `docs/src/content/docs/docs` owns guides. Check relative paths, examples and old URLs on a static build. Never embed actual credentials.
- Consult the [Tasks walkthrough](docs/src/content/docs/docs/tasks.md) and [deployment checklist](docs/src/content/docs/docs/deployment.md) before changing an interface or environment variable.
