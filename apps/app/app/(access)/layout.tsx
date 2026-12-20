import { brand } from "@workspace/config/brand";
import { preview } from "@workspace/config/public";
import { Logo } from "@workspace/ui/brand";
import { ThemeToggle } from "@workspace/ui/theme";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";

export default function AccessLayout({ children }: { children: ReactNode }) {
  if (preview()) redirect("/");
  return (
    <div className="mx-auto max-w-6xl px-5 sm:px-8">
      <header className="flex items-center justify-between border-b py-5">
        <Link href="/">
          <Logo name={brand.name} />
        </Link>
        <ThemeToggle />
      </header>
      <main id="main" className="grid items-center gap-8 py-10 lg:min-h-[80vh] lg:grid-cols-2">
        <div className="mx-auto grid w-full max-w-[25rem] gap-6">{children}</div>
        <aside className="stellar stellar-tall hidden min-h-[32rem] flex-col justify-end rounded-[2rem] p-10 lg:flex">
          <p className="max-w-72 font-display text-4xl leading-tight font-medium tracking-tight text-balance">
            A little space to focus.
          </p>
          <p className="mt-3 max-w-72 text-sm text-violet-100">
            Plan your next step and follow your progress in one private workspace.
          </p>
        </aside>
      </main>
    </div>
  );
}
