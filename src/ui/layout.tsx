import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ArrowUpRight, Orbit, Sun, Moon, LogOut, CreditCard, Settings2, X } from "lucide-react";
import { brand } from "../brand.js";

export function documentPage(title: string, children: ReactNode, theme = "system") {
  return `<!doctype html>${renderToStaticMarkup(
    <html lang="en" data-theme={theme}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>{`${title} · ${brand.name}`}</title>
        <meta name="description" content={brand.description} />
        <link rel="icon" href="/mark.svg" />
        <link rel="stylesheet" href="/style.css" />
        <script src="/client.js" defer />
      </head>
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        {children}
      </body>
    </html>,
  )}`;
}
export function Logo({ preview = false }: { preview?: boolean }) {
  return (
    <a className="logo" href={preview ? "/home" : "/"}>
      <Orbit size={31} strokeWidth={2.2} />
      {brand.name}
    </a>
  );
}
export function Theme() {
  return (
    <button
      className="icon ghost theme"
      aria-label="Switch color theme"
      type="button"
      data-theme-toggle=""
    >
      <Sun />
      <Moon />
    </button>
  );
}
export function Top({ preview = false }: { preview?: boolean }) {
  return (
    <header className="top wrap">
      <Logo preview={preview} />
      <nav>
        <a href="/docs">Docs</a>
        <a className="source" href={brand.repository}>
          GitHub <ArrowUpRight size={15} />
        </a>
        <Theme />
        {preview ? (
          <a href="/home#quickstart">Quick start</a>
        ) : (
          <>
            <a href="/login">Sign in</a>
            <a className="btn primary source" href="/signup">
              Get started <ArrowUpRight />
            </a>
          </>
        )}
      </nav>
    </header>
  );
}

export type Viewer = { name: string; email: string; theme: string; timezone: string };
export type NavItem = { href: string; label: string; icon: ReactNode };
export function Workspace({
  viewer,
  path,
  links,
  children,
}: {
  viewer: Viewer;
  path: string;
  links: NavItem[];
  children: ReactNode;
}) {
  const all = [
    ...links,
    { href: "/dashboard/billing", label: "Billing", icon: <CreditCard /> },
    { href: "/dashboard/settings", label: "Settings", icon: <Settings2 /> },
  ];
  return (
    <div className="workspace">
      <aside>
        <div className="row spread">
          <Logo />
          <Theme />
        </div>
        <nav aria-label="Workspace">
          {all.map((link) => (
            <a
              key={link.href}
              aria-current={path === link.href ? "page" : undefined}
              href={link.href}
            >
              {link.icon}
              {link.label}
            </a>
          ))}
        </nav>
        <div className="account row">
          <span className="avatar">{(viewer.name || viewer.email).slice(0, 1).toUpperCase()}</span>
          <div>
            <strong>{viewer.name}</strong>
            <small>{viewer.email}</small>
          </div>
          <form action="/logout" method="post">
            <button className="icon ghost" aria-label="Sign out" type="submit">
              <LogOut />
            </button>
          </form>
        </div>
      </aside>
      <main id="main" className="desk">
        {children}
      </main>
    </div>
  );
}
export function Dialog({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <dialog id={id} aria-labelledby={`${id}-title`}>
      <div className="row spread">
        <h2 id={`${id}-title`}>{title}</h2>
        <button className="icon ghost" type="button" data-close="" aria-label="Close">
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Scene() {
  return (
    <div className="scene" aria-hidden="true">
      <div className="planet" />
      <div className="orbit" />
      <div className="orbit far" />
      <div className="satellite" />
      {Array.from({ length: 72 }, (_, i) => ({
        x: (i * 53.83) % 100,
        y: (i * i * 3.1 + 23) % 100,
      })).map(({ x, y }) => (
        <i key={x} style={{ left: `${x}%`, top: `${y}%` }} />
      ))}
    </div>
  );
}
