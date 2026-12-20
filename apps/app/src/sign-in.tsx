import { ArrowRight } from "lucide-react";
import { Logo, Theme, Scene } from "@workspace/ui/layout";
export const screens = {
  signup: "Create account",
  login: "Sign in",
  forgot: "Recover access",
  reset: "Reset password",
  verify: "Verify your email",
  sent: "Check your inbox",
};
export function Account({
  screen,
  token,
  capture,
  disabled,
  notice,
}: {
  screen: keyof typeof screens;
  token: string;
  capture: boolean;
  disabled: boolean;
  notice: string;
}) {
  const signup = screen === "signup",
    login = screen === "login",
    forgot = screen === "forgot",
    sent = screen === "sent",
    verify = screen === "verify";
  const blocked = disabled && (signup || forgot);
  return (
    <>
      <div className="top wrap">
        <Logo />
        <Theme />
      </div>
      <main id="main" className="auth wrap">
        <section>
          <p className="kicker">Account</p>
          <h1>{screens[screen]}</h1>
          {notice && <p role="status">{notice}</p>}
          {sent ? (
            <>
              <p>
                If your account needs verification or recovery, follow the link in your email. The
                link expires in one hour.
              </p>
              {capture && (
                <a className="btn primary" href="/mail">
                  Open local inbox <ArrowRight />
                </a>
              )}
            </>
          ) : blocked ? (
            <p>Mail delivery is disabled. Ask the administrator to configure email.</p>
          ) : (
            <form action={`/${screen}`} method="post">
              {signup && (
                <label>
                  Name
                  <input name="name" autoComplete="name" required maxLength={255} />
                </label>
              )}
              {(login || signup || forgot) && (
                <label>
                  Email
                  <input name="email" autoComplete="email" type="email" required maxLength={255} />
                </label>
              )}
              {(verify || screen === "reset") && <input name="token" type="hidden" value={token} />}
              {!forgot && !verify && (
                <label>
                  Password
                  <input
                    name="password"
                    type="password"
                    autoComplete={login ? "current-password" : "new-password"}
                    required
                    minLength={login ? 1 : 12}
                    maxLength={login ? 255 : 128}
                  />
                  {!login && <small>Use at least 12 characters.</small>}
                </label>
              )}
              {login && <a href="/forgot">Forgot password?</a>}
              <button type="submit" className="primary">
                {forgot ? "Send reset link" : screens[screen]}
                <ArrowRight />
              </button>
            </form>
          )}
          <p>
            {login ? (
              <>
                New here? <a href="/signup">Create account</a>
              </>
            ) : (
              <a href="/login">Back to sign in</a>
            )}
          </p>
        </section>
        <div className="sky">
          <Scene />
        </div>
      </main>
    </>
  );
}
