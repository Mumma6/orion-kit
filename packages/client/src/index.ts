import { z } from "zod";
import {
  type ProfileInput,
  type forgotInput,
  type passwordInput,
  type resetInput,
  type signInInput,
  type signUpInput,
  type verifyInput,
  emailDelivery,
  inbox,
  success,
  viewer,
} from "@workspace/contracts/account";
import { billingSummary, type checkoutInput } from "@workspace/contracts/billing";
import {
  taskPage,
  taskSchema,
  type TaskChange,
  type TaskInput,
  type TaskQuery,
} from "@workspace/contracts/tasks";

export class ApiError extends Error {
  readonly code: string | undefined;
  readonly status: number;
  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
    this.name = "ApiError";
  }
}
type Config = { baseUrl: string; headers?: HeadersInit; actor?: string };
const redirect = z.strictObject({ url: z.url({ protocol: /^https$/ }) });
const failure = z.object({ error: z.string(), code: z.string().optional() });

export function createClient({ baseUrl, headers, actor }: Config) {
  async function request<T>(
    path: string,
    schema: z.ZodType<T>,
    method = "GET",
    body?: unknown,
    signal?: AbortSignal,
  ): Promise<T> {
    const fields = new Headers(headers);
    if (actor) fields.set("x-orion-actor", actor);
    if (body !== undefined) fields.set("content-type", "application/json");
    const response = await fetch(`${baseUrl}/api/${path}`, {
      method,
      headers: fields,
      credentials: "same-origin",
      cache: "no-store",
      redirect: "error",
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      ...(signal ? { signal } : {}),
    });
    const data: unknown = await response.json().catch(() => null);
    if (!response.ok) {
      const reason = failure.safeParse(data);
      throw new ApiError(
        response.status,
        reason.success ? reason.data.error : "Request failed. Please try again.",
        reason.data?.code,
      );
    }
    const parsed = schema.safeParse(data);
    if (!parsed.success) throw new ApiError(502, "Unexpected API response.");
    return parsed.data;
  }
  const submit = (path: string, body: unknown) => request("auth/" + path, success, "POST", body);
  return {
    auth: {
      signUp: (body: z.infer<typeof signUpInput>) => submit("sign-up", body),
      signIn: (body: z.infer<typeof signInInput>) => submit("sign-in", body),
      signOut: () => submit("sign-out", {}),
      verify: (body: z.infer<typeof verifyInput>) => submit("verify", body),
      forgot: (body: z.infer<typeof forgotInput>) => submit("forgot", body),
      reset: (body: z.infer<typeof resetInput>) => submit("reset", body),
      delivery: (signal?: AbortSignal) =>
        request("auth/delivery", emailDelivery, "GET", undefined, signal),
      inbox: () => request("auth/inbox", inbox),
    },
    account: {
      me: () => request("account", viewer),
      update: (body: ProfileInput) => request("account", viewer, "PATCH", body),
      remove: (body: z.infer<typeof passwordInput>) => request("account", success, "DELETE", body),
    },
    tasks: {
      list: ({ page, q, status }: TaskQuery, signal?: AbortSignal) =>
        request(
          "tasks?" + new URLSearchParams({ page: String(page), q, status }).toString(),
          taskPage,
          "GET",
          undefined,
          signal,
        ),
      create: (body: TaskInput) => request("tasks", taskSchema, "POST", body),
      update: (id: number, body: TaskChange) => request(`tasks/${id}`, taskSchema, "PATCH", body),
      remove: (id: number) => request(`tasks/${id}`, success, "DELETE", {}),
    },
    billing: {
      summary: () => request("billing", billingSummary),
      checkout: (plan: z.infer<typeof checkoutInput>["plan"]) =>
        request("billing/checkout", redirect, "POST", { plan }),
      portal: () => request("billing/portal", redirect, "POST", {}),
    },
  };
}
