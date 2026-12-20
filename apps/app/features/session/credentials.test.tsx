import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { CredentialsForm } from "./credentials";

it.each(["login", "signup", "reset"] as const)(
  "keeps %s passwords out of URLs before hydration",
  (mode) => {
    const markup = renderToStaticMarkup(<CredentialsForm mode={mode} />);
    expect(markup).toContain('method="post"');
    expect(markup).toContain('type="password"');
    expect(markup).toContain(mode === "login" ? "current-password" : "new-password");
  },
);
