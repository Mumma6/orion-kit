import type { ReactNode } from "react";
import { requireSession } from "../../features/session/server";
import { Sidebar } from "../../features/session/sidebar";
import { Workspace } from "../../features/session/workspace";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const { viewer } = await requireSession();
  return (
    <Workspace key={viewer.id} viewer={viewer}>
      <div className="min-h-dvh md:grid md:grid-cols-[15rem_minmax(0,1fr)]">
        <Sidebar />
        <main id="main" className="mx-auto w-full max-w-[70rem] min-w-0 px-4 py-8 sm:px-7 lg:p-12">
          {children}
        </main>
      </div>
    </Workspace>
  );
}
