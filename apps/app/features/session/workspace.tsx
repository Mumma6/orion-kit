"use client";
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ApiError, createClient } from "@workspace/client";
import type { Viewer } from "@workspace/contracts/account";
import { useTheme } from "@workspace/ui/theme";
import { createContext, use, useEffect, useEffectEvent, useState, type ReactNode } from "react";
import { listenForSessionChanges } from "./lifecycle";

function createWorkspace(actor: string) {
  function expire(error: Error) {
    if (!(error instanceof ApiError)) return;
    const changed = error.status === 409 && error.code === "ACCOUNT_CHANGED";
    if (changed || error.status === 401) {
      queryClient.clear();
      window.location.replace(changed ? "/dashboard" : "/login?notice=expired");
    }
  }
  const queryClient = new QueryClient({
    queryCache: new QueryCache({ onError: expire }),
    mutationCache: new MutationCache({ onError: expire }),
    defaultOptions: {
      queries: {
        staleTime: 15_000,
        retry: (attempt, error) =>
          attempt < 1 && !(error instanceof ApiError && error.status < 500),
      },
      mutations: { retry: false },
    },
  });
  return { api: createClient({ baseUrl: "", actor }), queryClient };
}

const Session = createContext<(ReturnType<typeof createWorkspace> & { viewer: Viewer }) | null>(
  null,
);

export function Workspace({ viewer, children }: { viewer: Viewer; children: ReactNode }) {
  const [workspace] = useState(() => createWorkspace(viewer.id));
  const { setTheme } = useTheme();
  // Apply the stored preference on sign-in or a settings change. A quick toggle is local.
  const applyPreference = useEffectEvent((theme: Viewer["theme"]) => setTheme(theme));
  useEffect(() => applyPreference(viewer.theme), [viewer.theme]);
  useEffect(
    () =>
      listenForSessionChanges(() => {
        workspace.queryClient.clear();
        window.location.replace("/dashboard");
      }),
    [workspace],
  );

  return (
    <Session value={{ ...workspace, viewer }}>
      <QueryClientProvider client={workspace.queryClient}>{children}</QueryClientProvider>
    </Session>
  );
}

export function useWorkspace() {
  const session = use(Session);
  if (!session) throw new Error("Mount Workspace inside an authenticated route.");
  return session;
}

// App Router keeps layouts across soft navigations. A storage event can be missed.
export function SessionBoundary({ actor, children }: { actor: string; children: ReactNode }) {
  const { viewer } = useWorkspace();
  const changed = actor !== viewer.id;
  useEffect(() => {
    if (changed) window.location.reload();
  }, [changed]);
  return changed ? null : children;
}
