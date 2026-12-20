import "server-only";
import { ApiError, createClient } from "@workspace/client";
import { apiOrigin, preview } from "@workspace/config/public";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

// Request-scoped only. Private pages call this even when a shared layout is reused.
export const requireSession = cache(async () => {
  if (preview()) redirect("/");
  const baseUrl = apiOrigin();
  const headers = { cookie: (await cookies()).toString() };
  try {
    const viewer = await createClient({ baseUrl, headers }).account.me();
    return { viewer, api: createClient({ baseUrl, headers, actor: viewer.id }) };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) redirect("/login");
    throw error;
  }
});
