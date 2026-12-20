import type { HttpConfig } from "@workspace/config/origins";

export async function observe(
  settings: HttpConfig,
  id: string,
  status: number,
  landing: boolean,
  send = fetch,
) {
  const event = { id, status, event: "http.response" };
  if (settings.mode !== "test" || status >= 500) console.log(JSON.stringify(event));
  async function post(url: string, body: unknown, headers: Record<string, string> = {}) {
    try {
      const result = await send(url, {
        method: "POST",
        body: JSON.stringify(body),
        headers: { "Content-Type": "application/json", ...headers },
        signal: AbortSignal.timeout(2000),
      });
      if (!result.ok) throw Error();
    } catch {
      console.error(JSON.stringify({ id, event: "telemetry.failed" }));
    }
  }
  const { axiom, posthog } = settings;
  if (axiom)
    await post(`https://api.axiom.co/v1/datasets/${axiom.dataset}/ingest`, [event], {
      Authorization: `Bearer ${axiom.key}`,
    });
  if (posthog && landing)
    await post(`${posthog.host}/capture/`, {
      api_key: posthog.key,
      event: "landing_view",
      properties: { distinct_id: id, $process_person_profile: false },
    });
}
