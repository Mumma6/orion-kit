"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { profileInput, type ProfileInput } from "@workspace/contracts/account";
import { statuses } from "@workspace/contracts/tasks";
import { Button } from "@workspace/ui/button";
import { Input } from "@workspace/ui/input";
import { useTheme } from "@workspace/ui/theme";
import { CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { requestMessage } from "../session/message";
import { useWorkspace } from "../session/workspace";
import { labels } from "../tasks/presentation";

function editable({ name, theme, timezone, defaultStatus }: ProfileInput) {
  return { name, theme, timezone, defaultStatus };
}

export function ProfileForm({ timezones }: { timezones: string[] }) {
  const { viewer, api } = useWorkspace();
  const router = useRouter();
  const { setTheme } = useTheme();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<ProfileInput>({
    resolver: zodResolver(profileInput),
    defaultValues: editable(viewer),
  });
  const save = useMutation({
    mutationFn: api.account.update,
    onSuccess: (updated) => {
      reset(editable(updated));
      setTheme(updated.theme);
      router.refresh();
    },
  });
  const submit = handleSubmit((data) => save.mutate(data));
  const error = Object.values(errors)[0]?.message ?? (save.error && requestMessage(save.error));
  return (
    <form
      method="post"
      className="panel grid min-w-0 gap-6 p-5 sm:p-7"
      noValidate
      onSubmit={(event) => void submit(event)}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="section-title">Your profile</h2>
          <p className="mt-1 text-sm text-muted-foreground wrap-anywhere">{viewer.email}</p>
        </div>
        <Link className="link text-sm" href="/forgot">
          Reset password
        </Link>
      </div>
      <fieldset
        disabled={save.isPending}
        className="grid min-w-0 gap-5 text-sm font-medium lg:grid-cols-2"
      >
        <label className="grid gap-2">
          Display name
          <Input
            {...register("name")}
            maxLength={255}
            aria-invalid={Boolean(errors.name)}
            autoComplete="name"
          />
        </label>
        <label className="grid min-w-0 gap-2">
          Time zone
          <select {...register("timezone")} className="field">
            {timezones.map((zone) => (
              <option key={zone} value={zone}>
                {zone.replaceAll("_", " ")}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-2">
          Theme
          <select {...register("theme")} className="field">
            <option value="system">System</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </label>
        <label className="grid gap-2">
          Default status
          <select {...register("defaultStatus")} className="field">
            {statuses.map((status) => (
              <option key={status} value={status}>
                {labels[status]}
              </option>
            ))}
          </select>
        </label>
      </fieldset>
      <div className="flex flex-wrap items-center gap-4 border-t pt-5">
        <Button type="submit" disabled={!isDirty || save.isPending}>
          {save.isPending ? "Saving…" : "Save settings"}
        </Button>
        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}
        {save.isSuccess && !isDirty && (
          <p
            role="status"
            className="flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-300"
          >
            <CheckCircle2 size={16} /> Changes saved.
          </p>
        )}
      </div>
    </form>
  );
}
