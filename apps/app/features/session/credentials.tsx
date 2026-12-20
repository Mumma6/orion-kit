"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { createClient } from "@workspace/client";
import {
  forgotInput,
  resetInput,
  signInInput,
  signUpInput,
  verifyInput,
} from "@workspace/contracts/account";
import { Button } from "@workspace/ui/button";
import { Input } from "@workspace/ui/input";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { notifySessionChange } from "./lifecycle";
import { requestMessage } from "./message";

const credentials = z.discriminatedUnion("mode", [
  signInInput.extend({ mode: z.literal("login") }),
  signUpInput.extend({ mode: z.literal("signup") }),
  forgotInput.extend({ mode: z.literal("forgot") }),
  resetInput.extend({ mode: z.literal("reset") }),
  verifyInput.extend({ mode: z.literal("verify") }),
]);

type Credentials = z.infer<typeof credentials>;
const titles = {
  login: "Sign in",
  signup: "Create account",
  verify: "Verify your email",
  forgot: "Recover access",
  reset: "Reset password",
};
const { auth } = createClient({ baseUrl: "" });

async function submit(data: Credentials) {
  switch (data.mode) {
    case "login":
      await auth.signIn({ email: data.email, password: data.password });
      notifySessionChange();
      return "/dashboard";
    case "signup":
      await auth.signUp({ name: data.name, email: data.email, password: data.password });
      return "/sent";
    case "forgot":
      await auth.forgot({ email: data.email });
      return "/sent";
    case "reset":
      await auth.reset({ token: data.token, password: data.password });
      notifySessionChange();
      return "/login?notice=reset";
    case "verify":
      await auth.verify({ token: data.token });
      return "/login?notice=verified";
  }
}

export function CredentialsForm({
  mode,
  token,
  restricted = false,
}: {
  mode: Credentials["mode"];
  token?: string;
  restricted?: boolean;
}) {
  const { register, handleSubmit, getFieldState, formState, setError } = useForm<Credentials>({
    defaultValues: mode === "verify" || mode === "reset" ? { mode, token: token ?? "" } : { mode },
    resolver: zodResolver(credentials),
  });
  const send = handleSubmit(async (values) => {
    try {
      window.location.replace(await submit(values));
    } catch (error) {
      setError("root", { message: requestMessage(error) });
    }
  });
  const nameError = getFieldState("name", formState).error;
  const emailError = getFieldState("email", formState).error;
  const passwordError = getFieldState("password", formState).error;
  const error =
    formState.errors.root?.message ??
    nameError?.message ??
    emailError?.message ??
    passwordError?.message ??
    (getFieldState("token", formState).error && "Open the full link from your email to continue.");

  return (
    <>
      <h1 className="title">{titles[mode]}</h1>
      {restricted && (
        <p role="status" className="rounded-xl border bg-muted p-4 text-sm">
          <strong className="block mb-1">Email is in test mode</strong>
          Only the email service account owner can receive{" "}
          {mode === "signup" ? "verification" : "password reset"} links.
        </p>
      )}
      <form method="post" onSubmit={(event) => void send(event)} className="grid gap-5" noValidate>
        {mode === "signup" && (
          <label className="grid gap-2 text-sm font-medium">
            Name
            <Input
              {...register("name")}
              aria-invalid={Boolean(nameError)}
              autoComplete="name"
              maxLength={255}
            />
          </label>
        )}
        {(mode === "signup" || mode === "login" || mode === "forgot") && (
          <label className="grid gap-2 text-sm font-medium">
            Email
            <Input
              {...register("email")}
              aria-invalid={Boolean(emailError)}
              type="email"
              autoComplete="email"
              maxLength={255}
            />
          </label>
        )}
        {(mode === "signup" || mode === "login" || mode === "reset") && (
          <label className="grid gap-2 text-sm font-medium">
            Password
            <Input
              {...register("password")}
              aria-invalid={Boolean(passwordError)}
              aria-describedby={mode === "login" ? undefined : "password-hint"}
              type="password"
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              maxLength={mode === "login" ? 255 : 128}
            />
          </label>
        )}
        {(mode === "signup" || mode === "reset") && (
          <p id="password-hint" className="-mt-3 text-sm text-muted-foreground">
            Use at least 12 characters.
          </p>
        )}
        {mode === "verify" && (
          <p className="text-muted-foreground">
            Confirm your email address to activate your account.
          </p>
        )}
        {mode === "login" && (
          <Link className="link text-sm" href="/forgot">
            Forgot password?
          </Link>
        )}
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        <Button type="submit" disabled={formState.isSubmitting}>
          {formState.isSubmitting
            ? "Please wait…"
            : mode === "forgot"
              ? "Send reset link"
              : titles[mode]}{" "}
          <ArrowRight />
        </Button>
      </form>
      <p className="text-sm text-muted-foreground">
        {mode === "login" ? (
          <>
            New here?{" "}
            <Link href="/signup" className="link">
              Create account
            </Link>
          </>
        ) : (
          <Link href="/login" className="link">
            Back to sign in
          </Link>
        )}
      </p>
    </>
  );
}
