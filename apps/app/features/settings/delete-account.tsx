"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { passwordInput } from "@workspace/contracts/account";
import { Button } from "@workspace/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTrigger,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from "@workspace/ui/dialog";
import { Input } from "@workspace/ui/input";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { notifySessionChange } from "../session/lifecycle";
import { requestMessage } from "../session/message";
import { useWorkspace } from "../session/workspace";

export function DeleteAccount() {
  return (
    <section className="panel flex flex-wrap items-center justify-between gap-5 p-5 sm:p-7">
      <div className="grid gap-2">
        <h2 className="section-title">Delete account</h2>
        <p className="max-w-md text-sm text-muted-foreground">
          This permanently removes your account and tasks. End any active subscription before
          deleting your account.
        </p>
      </div>
      <Dialog>
        <DialogTrigger asChild>
          <Button variant="outline" className="text-danger">
            Delete account
          </Button>
        </DialogTrigger>
        <DialogContent>
          <DialogTitle>Delete account?</DialogTitle>
          <DialogDescription>
            Enter your password to remove your account and all tasks. This cannot be undone.
          </DialogDescription>
          <ConfirmationForm />
        </DialogContent>
      </Dialog>
    </section>
  );
}

function ConfirmationForm() {
  const { api, queryClient } = useWorkspace();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<z.infer<typeof passwordInput>>({ resolver: zodResolver(passwordInput) });
  const remove = useMutation({
    mutationFn: api.account.remove,
    onSuccess: () => {
      queryClient.clear();
      notifySessionChange();
      window.location.replace("/login?notice=deleted");
    },
  });
  const submit = handleSubmit((data) => remove.mutate(data));
  const error = errors.password?.message ?? (remove.error && requestMessage(remove.error));
  return (
    <form
      method="post"
      className="grid gap-4 text-sm"
      noValidate
      onSubmit={(event) => void submit(event)}
    >
      <label className="grid gap-2 font-medium">
        Confirm your password
        <Input
          {...register("password")}
          type="password"
          autoComplete="current-password"
          maxLength={255}
          aria-invalid={Boolean(errors.password)}
        />
      </label>
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <DialogClose asChild>
          <Button variant="ghost">Cancel</Button>
        </DialogClose>
        <Button type="submit" variant="destructive" disabled={remove.isPending}>
          {remove.isPending ? "Deleting…" : "Permanently delete account"}
        </Button>
      </div>
    </form>
  );
}
