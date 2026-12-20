import { AxiomWithoutBatching } from "@axiomhq/js";
import { PostHog } from "posthog-node";

export type RequestEvent = {
  requestId: string;
  operation: string;
  status: number;
  durationMs: number;
};
type Telemetry = {
  axiom?: { token: string; dataset: string } | undefined;
  posthog?: { key: string; host: string } | undefined;
};
function productEvent({ operation, status }: RequestEvent) {
  if (status >= 400) return;
  switch (operation) {
    case "POST /api/tasks":
      return "task_created";
    case "POST /api/billing/checkout":
      return "checkout_started";
  }
}
async function ingest(options: NonNullable<Telemetry["axiom"]>, event: RequestEvent) {
  const client = new AxiomWithoutBatching({
    token: options.token,
    onError() {
      throw Error("Axiom request failed.");
    },
  });
  const result = await client.ingest(options.dataset, [event]);
  if (result.failed || result.ingested !== 1) throw Error("Axiom rejected the event.");
}
async function capture(options: NonNullable<Telemetry["posthog"]>, event: string) {
  const client = new PostHog(options.key, {
    host: options.host,
    requestTimeout: 2500,
    fetchRetryCount: 0,
    disableGeoip: true,
  });
  let failed = false;
  client.on("error", () => {
    failed = true;
  });
  try {
    await client.captureImmediate({
      distinctId: crypto.randomUUID(),
      event,
      properties: { $process_person_profile: false },
    });
  } finally {
    await client.shutdown();
  }
  if (failed) throw Error("PostHog request failed.");
}
export async function observe(
  config: Telemetry,
  request: RequestEvent,
  sinks = { ingest, capture },
) {
  // Only normalized operations and correlation metadata cross the boundary.
  const { requestId, operation, status, durationMs } = request;
  const event = { requestId, operation, status, durationMs };
  if (status >= 500) console.error(JSON.stringify(event));
  const name = productEvent(event);
  const outcomes = await Promise.allSettled([
    config.axiom && sinks.ingest(config.axiom, event),
    config.posthog && name && sinks.capture(config.posthog, name),
  ]);
  outcomes.forEach((result, index) => {
    if (result.status === "rejected")
      console.error(JSON.stringify({ requestId, failed: index === 0 ? "axiom" : "posthog" }));
  });
}
