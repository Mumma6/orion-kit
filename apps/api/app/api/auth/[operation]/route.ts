import { identity } from "@workspace/auth";
import {
  forgotInput,
  resetInput,
  signInInput,
  signUpInput,
  verifyInput,
} from "@workspace/contracts/account";
import { problem } from "@workspace/contracts/errors";
import { throttle } from "../../../../features/account/throttle";
import { route } from "../../../../http/route";
import { body } from "../../../../http/body";
export const POST = route<{ operation: string }>(
  async ({ db, request, settings, requestId, params: { operation } }) => {
    const service = identity(db, settings, (code) =>
      console.error(JSON.stringify({ requestId, code })),
    );
    const { headers } = request;
    switch (operation) {
      case "sign-up": {
        const input = await body(request, signUpInput);
        await throttle(db, operation, input.email, settings.secret);
        return service.signUp(input, headers);
      }
      case "sign-in": {
        const input = await body(request, signInInput);
        await throttle(db, operation, input.email, settings.secret);
        return service.signIn(input, headers);
      }
      case "forgot": {
        const input = await body(request, forgotInput);
        await throttle(db, operation, input.email, settings.secret);
        return service.forgot(input, headers);
      }
      case "reset":
        return service.reset(await body(request, resetInput), headers);
      case "verify":
        return service.verify(await body(request, verifyInput), headers);

      default:
        throw problem(404, "Unknown authentication operation.");
    }
  },
);
