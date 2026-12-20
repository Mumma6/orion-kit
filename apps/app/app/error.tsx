"use client";
import { Button } from "@workspace/ui/button";

export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <main id="main" className="mx-auto grid max-w-lg justify-items-start gap-5 p-8">
      <h1 className="title">Workspace unavailable</h1>
      <p role="alert">We couldn't reach the workspace. Check your connection and try again.</p>
      <Button onClick={retry}>Try again</Button>
    </main>
  );
}
