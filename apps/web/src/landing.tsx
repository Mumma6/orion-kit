import { plans } from "@workspace/types/plans";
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
import { brand } from "@workspace/config/brand";
import { Logo, Scene, Top } from "@workspace/ui/layout";

export function Landing({
  example,
  preview,
  hasWorkspace,
}: {
  example: ReactNode;
  preview: boolean;
  hasWorkspace: boolean;
}) {
  return (
    <>
      <Top hasWorkspace={hasWorkspace} />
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
              <a className="btn primary" href={hasWorkspace ? "/signup" : "/docs"}>
                {hasWorkspace ? "Create account" : "Setup guide"} <ArrowRight />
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
        <Logo />
        <a href="/docs">
          <BookOpen /> Read the guide
        </a>
      </footer>
    </>
  );
}
