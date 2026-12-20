import { plans } from "../billing/plans.js";
import {
  ArrowRight,
  BookOpen,
  Copy,
  Database,
  ShieldCheck,
  CreditCard,
  Terminal,
} from "lucide-react";
import type { ReactNode } from "react";
import { brand } from "../brand.js";
import { Logo, Scene, Theme, Top } from "./layout.js";

export function Landing({ example, preview = false }: { example: ReactNode; preview?: boolean }) {
  return (
    <>
      <Top preview={preview} />
      <main id="main" className="wrap">
        <section className="hero">
          <div>
            <a className="eyebrow" href="/docs">
              <span />
              {preview ? "Public preview · Read only" : "Open source · MIT license"}
            </a>
            <h1>
              Start with a<br />
              <em>working app.</em>
            </h1>
            <p>{brand.description} Run it on your machine without a vendor account.</p>
            <div className="row actions">
              <a className="btn primary" href={preview ? "/docs" : "/signup"}>
                {preview ? "Setup guide" : "Create account"} <ArrowRight />
              </a>
              <a className="btn" href="#quickstart">
                <Terminal />
                Quick start
              </a>
            </div>
          </div>
          <div className="sky">
            <Scene />
            {example}
          </div>
        </section>
        <section className="quick" id="quickstart">
          <div>
            <p className="kicker">Quick start</p>
            <h2>From clone to localhost</h2>
            <p>
              Clone the <a href={brand.repository}>repository</a>. Use Node 24 LTS, the pinned pnpm
              version and Docker Compose or <a href="/docs">local PostgreSQL</a>.
            </p>
          </div>
          <div className="terminal">
            <div className="row spread">
              <span>
                <Terminal /> Terminal
              </span>
              <button type="button" className="ghost" data-copy="">
                <Copy /> Copy
              </button>
            </div>
            <pre>
              <code>{"pnpm install --frozen-lockfile\npnpm setup:local\npnpm dev"}</code>
            </pre>
          </div>
        </section>
        <div className="features">
          <section>
            <ShieldCheck />
            <h3>Accounts</h3>
            <p>Verify email locally and sign in with a revocable session.</p>
          </section>
          <section>
            <Database />
            <h3>Real persistence</h3>
            <p>Explore a private workspace backed by PostgreSQL.</p>
          </section>
          <section>
            <CreditCard />
            <h3>Optional billing</h3>
            <p>
              Start with {plans.free.limit} {brand.units}. Enable Stripe with your own test keys.
            </p>
          </section>
        </div>
      </main>
      <footer className="wrap row spread">
        <Logo preview={preview} />
        <a href="/docs">
          <BookOpen /> Read the guide
        </a>
      </footer>
    </>
  );
}

export const screens = {
  signup: "Create account",
  login: "Sign in",
  forgot: "Recover access",
  reset: "Reset password",
  verify: "Verify your email",
  sent: "Check your inbox",
};
export function Account({
  screen,
  token,
  capture,
  disabled,
  notice,
}: {
  screen: keyof typeof screens;
  token: string;
  capture: boolean;
  disabled: boolean;
  notice: string;
}) {
  const signup = screen === "signup",
    login = screen === "login",
    forgot = screen === "forgot",
    sent = screen === "sent",
    verify = screen === "verify";
  const blocked = disabled && (signup || forgot);
  return (
    <>
      <div className="top wrap">
        <Logo />
        <Theme />
      </div>
      <main id="main" className="auth wrap">
        <section>
          <p className="kicker">Account</p>
          <h1>{screens[screen]}</h1>
          {notice && <p role="status">{notice}</p>}
          {sent ? (
            <>
              <p>
                If your account needs verification or recovery, follow the link in your email. The
                link expires in one hour.
              </p>
              {capture && (
                <a className="btn primary" href="/mail">
                  Open local inbox <ArrowRight />
                </a>
              )}
            </>
          ) : blocked ? (
            <p>Mail delivery is disabled. Ask the administrator to configure email.</p>
          ) : (
            <form action={`/${screen}`} method="post">
              {signup && (
                <label>
                  Name
                  <input name="name" autoComplete="name" required maxLength={255} />
                </label>
              )}
              {(login || signup || forgot) && (
                <label>
                  Email
                  <input name="email" autoComplete="email" type="email" required maxLength={255} />
                </label>
              )}
              {(verify || screen === "reset") && <input name="token" type="hidden" value={token} />}
              {!forgot && !verify && (
                <label>
                  Password
                  <input
                    name="password"
                    type="password"
                    autoComplete={login ? "current-password" : "new-password"}
                    required
                    minLength={login ? 1 : 12}
                    maxLength={login ? 255 : 128}
                  />
                  {!login && <small>Use at least 12 characters.</small>}
                </label>
              )}
              {login && <a href="/forgot">Forgot password?</a>}
              <button type="submit" className="primary">
                {forgot ? "Send reset link" : screens[screen]}
                <ArrowRight />
              </button>
            </form>
          )}
          <p>
            {login ? (
              <>
                New here? <a href="/signup">Create account</a>
              </>
            ) : (
              <a href="/login">Back to sign in</a>
            )}
          </p>
        </section>
        <div className="sky">
          <Scene />
        </div>
      </main>
    </>
  );
}
