import { throttle } from "../../../features/account/throttle";
import { identity } from "@workspace/auth";
import { billing } from "@workspace/payment";
import { profileInput, passwordInput } from "@workspace/contracts/account";
import { body } from "../../../http/body";
import { authenticated } from "../../../http/route";
import { profile, saveProfile } from "../../../features/account/profile";
export const GET = authenticated(async ({ db, actor }) => Response.json(await profile(db, actor)));
export const PATCH = authenticated(async ({ db, actor, request }) => {
  const input = await body(request, profileInput);
  return Response.json(await saveProfile(db, actor, input));
});
export const DELETE = authenticated(async ({ db, request, settings, actor }) => {
  const input = await body(request, passwordInput);
  await throttle(db, "delete-account", actor.id, settings.secret);
  const guard = billing(db, settings.stripe).guardDeletion;
  return identity(db, settings).deleteAccount(input, request.headers, guard);
});
