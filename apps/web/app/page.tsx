import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Layers3,
  ShieldCheck,
  Terminal,
  Workflow,
} from "lucide-react";
import { brand } from "@workspace/config/brand";
import { publicLinks } from "@workspace/config/public";
import { Button } from "@workspace/ui/button";
import { Logo } from "@workspace/ui/brand";
import { ThemeToggle } from "@workspace/ui/theme";
import { Commands } from "./commands";
import { Example } from "./example";

const features = [
  {
    icon: ShieldCheck,
    title: "Accounts that stay private",
    body: "Verify an address, revoke a session and recover a password with Better Auth. Test the flow in your local inbox.",
  },
  {
    icon: Layers3,
    title: "A feature you can replace",
    body: "Follow a task from its Drizzle schema to a typed API, a TanStack Query cache and an accessible React form.",
  },
  {
    icon: Workflow,
    title: "Services you can add later",
    body: "Connect Stripe, Resend and Trigger.dev when you need payments, email and background work.",
  },
];
export default function Home() {
  const { app, docs } = publicLinks();
  const guide = docs ? docs + "/docs" : brand.repository + "#start-locally";
  return (
    <div className="mx-auto max-w-[1272px] px-5 sm:px-10">
      <a href="#main" className="sr-only focus:not-sr-only">
        Skip to content
      </a>
      <header className="flex min-h-20 items-center justify-between gap-2 border-b">
        <Logo name={brand.name} />
        <nav className="flex items-center gap-2 text-sm font-medium sm:gap-6" aria-label="Primary">
          <a href={guide}>Docs</a>
          <a href={brand.repository} className="hidden items-center gap-1 sm:flex">
            GitHub <ArrowUpRight size={14} />
          </a>
          <ThemeToggle />
          {app && <a href={app + "/login"}>Sign in</a>}
        </nav>
      </header>
      <main id="main">
        <div className="grid items-center gap-12 py-14 md:py-20 lg:grid-cols-[1fr_1.04fr] lg:gap-10 lg:py-24">
          <div>
            <div className="kicker flex items-center gap-2">
              <span className="size-2 rounded-full bg-primary" />
              Open source · MIT license
            </div>
            <h1 className="mt-6 font-display text-[clamp(2.85rem,6.1vw,5.75rem)] font-semibold leading-[.99] tracking-[-.075em]">
              Start with a<br />
              <span className="text-accent-foreground">working app.</span>
            </h1>
            <p className="my-7 max-w-[29rem] text-lg leading-relaxed text-muted-foreground">
              Build your SaaS with Next.js, TypeScript and Drizzle. Run a complete account and task
              workflow locally before connecting a single cloud service.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button asChild size="lg">
                <a href={app ? app + "/signup" : guide}>
                  {app ? "Create account" : "Setup guide"} <ArrowRight />
                </a>
              </Button>
              <Button asChild variant="outline" size="lg">
                <a href="#quickstart">
                  <Terminal />
                  Quick start
                </a>
              </Button>
            </div>
          </div>
          <div className="universe">
            <div className="absolute inset-0 overflow-hidden rounded-[inherit]" aria-hidden="true">
              <div className="stars" />
              <div className="moon" />
              <div className="orbit" />
              <div className="horizon" />
            </div>
            <div className="relative mx-auto w-full max-w-[25rem]">
              <p className="mx-auto mb-3 w-fit rounded-full bg-[#181336]/85 px-3 py-1 text-center text-[.68rem] tracking-widest text-white uppercase">
                Interactive example
              </p>
              <Example />
            </div>
          </div>
        </div>
        <section
          className="grid items-center gap-7 border-y py-12 md:grid-cols-2 md:gap-16"
          id="quickstart"
        >
          <div>
            <p className="kicker">Quick start</p>
            <h2 className="mt-3 font-display text-4xl font-semibold tracking-tight">
              From clone to localhost
            </h2>
            <p className="mt-4 max-w-md leading-relaxed text-muted-foreground">
              Clone the{" "}
              <a className="underline" href={brand.repository}>
                repository
              </a>
              . Use Node 24, pnpm 10.34.10 and Docker Compose or your own{" "}
              <a className="underline" href={guide}>
                local PostgreSQL
              </a>
              .
            </p>
          </div>
          <Commands />
        </section>
        <div className="grid gap-8 py-16 md:grid-cols-3">
          {features.map(({ icon: Icon, title, body }) => (
            <section key={title}>
              <Icon className="mb-4 text-accent-foreground" />
              <h2 className="font-display text-xl font-bold">{title}</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{body}</p>
            </section>
          ))}
        </div>
      </main>
      <footer className="flex flex-wrap items-center justify-between gap-4 border-t py-9">
        <Logo name={brand.name} />
        <a href={guide} className="inline-flex items-center gap-2 text-sm">
          <BookOpen size={16} />
          Read the guide
        </a>
      </footer>
    </div>
  );
}
