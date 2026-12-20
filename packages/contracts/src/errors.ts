type Status = 400 | 401 | 403 | 404 | 409 | 422 | 429 | 503;
export function problem(status: Status, message: string, code?: "ACCOUNT_CHANGED") {
  return Object.assign(new Error(message), { status, code, name: "PublicProblem" as const });
}
export function isProblem(error: unknown): error is ReturnType<typeof problem> {
  return (
    error instanceof Error &&
    error.name === "PublicProblem" &&
    "status" in error &&
    typeof error.status === "number"
  );
}
