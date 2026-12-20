module.exports = {
  forbidden: [
    { name: "no-cycles", severity: "error", from: {}, to: { circular: true } },
    {
      name: "packages-never-import-apps",
      severity: "error",
      from: { path: "^packages/" },
      to: { path: "^apps/" },
    },
    {
      name: "keep-server-packages-out-of-ui",
      severity: "error",
      from: { path: "^(apps/(app|web|docs)|packages/(ui|client|contracts))/" },
      to: {
        path: "^packages/((auth|database|jobs|payment|email|observability)/|config/src/server[.]ts)",
      },
    },
    {
      name: "no-missing-dependencies",
      severity: "error",
      from: {},
      to: { dependencyTypes: ["npm-no-pkg", "npm-unknown"] },
    },
    {
      name: "unresolved-import",
      severity: "error",
      from: {},
      to: { couldNotResolve: true, pathNot: "^astro:content$" },
    },
    ...["web", "app", "api", "docs"].map((name) => ({
      name: "isolate-" + name,
      severity: "error",
      from: { path: "^apps/" + name + "/" },
      to: { path: "^apps/(?!" + name + "/)" },
    })),
  ],
  options: {
    tsPreCompilationDeps: true,
    doNotFollow: { path: "node_modules" },
    exclude: "(^|/)(dist|[.]next|[.]astro|[.]trigger|[.]turbo)/|next-env[.]d[.]ts",
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["types", "import", "default"],
    },
  },
};
