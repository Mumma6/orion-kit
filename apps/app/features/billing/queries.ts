import { queryOptions } from "@tanstack/react-query";
import type { createClient } from "@workspace/client";

export function billingOptions(api: ReturnType<typeof createClient>, actor: string) {
  return queryOptions({
    queryKey: ["billing", actor],
    queryFn: api.billing.summary,
  });
}
