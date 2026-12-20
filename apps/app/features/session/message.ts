import { ApiError } from "@workspace/client";

export function requestMessage(error: unknown) {
  return error instanceof ApiError
    ? error.message
    : "Something went wrong. Check your connection and try again.";
}
