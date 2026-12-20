import { brand } from "@workspace/config/brand";
import { preview } from "@workspace/config/public";
import { Logo } from "@workspace/ui/brand";
import { Button } from "@workspace/ui/button";
import { ThemeToggle } from "@workspace/ui/theme";
import { ArrowUpRight } from "lucide-react";
import { redirect } from "next/navigation";

export default function Home() {
  if (!preview()) redirect("/dashboard");
  return (
    <main id="main" className="mx-auto max-w-3xl px-5 pt-10">
      <div className="mb-12 flex items-center justify-between">
        <Logo name={brand.name} />
        <ThemeToggle />
      </div>
      <section className="stellar rounded-3xl px-7 py-16 sm:px-12">
        <p className="mb-3 text-xs font-medium tracking-widest uppercase">Read-only preview</p>
        <h1 className="title">Private workspace</h1>
      </section>
      <p className="my-6 max-w-lg text-muted-foreground">
        Sign-in and saved changes require an API connection. Run {brand.name} locally with
        PostgreSQL and a private test inbox.
      </p>
      <Button asChild>
        <a href={brand.repository + "#start-locally"}>
          Local setup <ArrowUpRight />
        </a>
      </Button>
    </main>
  );
}
