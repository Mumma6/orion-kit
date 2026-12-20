import { brand } from "@workspace/config/brand";
import { Logo } from "@workspace/ui/brand";
import { Button } from "@workspace/ui/button";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";

export default function NotFound() {
  return (
    <main
      id="main"
      className="mx-auto grid min-h-dvh max-w-xl content-center justify-items-start gap-5 p-7"
    >
      <Logo name={brand.name} />
      <h1 className="title">Page not found</h1>
      <p className="text-muted-foreground">Check the address or return to your workspace.</p>
      <Button asChild>
        <Link href="/">
          <ArrowLeft /> Back to {brand.name}
        </Link>
      </Button>
    </main>
  );
}
