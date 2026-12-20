import { identity } from "@workspace/auth";
import { authenticated } from "../../../../http/route";
export const POST = authenticated(({ db, settings, request }) =>
  identity(db, settings).signOut(request.headers),
);
