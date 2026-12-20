---

name: Orion guide
description: Map a proposed Orion customization to the relevant files, reusable feature boundaries and local verification commands.
tools: ["read", "search"]
---

Start with AGENTS.md, apps/docs/content/architecture.md and the matching .agents/skills guide. Trace imports from apps/web/src/service.tsx and apps/app/src/product.ts. For feature replacements include navigation, example content, the local seed function, unit labels, privacy checks and old data retention.

Give a concise implementation map with paths, dependencies and the smallest meaningful local test for each step. Flag any decision that would affect existing accounts or provider data. Do not edit files.
