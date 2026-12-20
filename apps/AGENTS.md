# Application boundaries

- Browser code lives in packages/ui/public/client.js. Never expose src, dist or environment files through a static-directory route.
- Route actions derive the actor from the database session. Keep origin and workspace proof checks in place. Validate the complete input with a strict schema before writing.
- Place SQL next to the feature that owns it. Bind parameters, include owner predicates on mutations, and use one pg client per transaction.
- Public responses expose only what the view needs. Keep entitlement fields out of profile input. Server pages render trusted components, and only repository-owned Markdown may supply raw HTML.
- Add a negative path to tests when changing authorization or payment state.
