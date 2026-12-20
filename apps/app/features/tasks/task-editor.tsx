import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { statuses, taskInput, type Task, type TaskInput } from "@workspace/contracts/tasks";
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
import { Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { requestMessage } from "../session/message";
import { useWorkspace } from "../session/workspace";
import { labels } from "./presentation";
import { taskKeys } from "./queries";

export function TaskEditor({ task, disabled = false }: { task?: Task; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {task ? (
          <Button variant="ghost" size="icon" aria-label={`Edit ${task.title}`} disabled={disabled}>
            <Pencil />
          </Button>
        ) : (
          <Button>
            <Plus />
            New task
          </Button>
        )}
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>{task ? "Edit task" : "New task"}</DialogTitle>
        <DialogDescription>
          Give the task a name. Description and due date are optional.
        </DialogDescription>
        <EditorForm task={task} onSaved={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function EditorForm({ task, onSaved }: { task: Task | undefined; onSaved: () => void }) {
  const { api, viewer, queryClient } = useWorkspace();
  const [original] = useState(task);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<TaskInput>({
    resolver: zodResolver(taskInput),
    defaultValues: {
      title: task?.title ?? "",
      description: task?.description ?? "",
      status: task?.status ?? viewer.defaultStatus,
      due: task?.due ?? null,
    },
  });
  const save = useMutation({
    mutationFn: (input: TaskInput) =>
      original
        ? api.tasks.update(original.id, { ...input, revision: original.revision })
        : api.tasks.create(input),
    onError: () => queryClient.invalidateQueries({ queryKey: taskKeys(viewer.id) }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: taskKeys(viewer.id) });
      toast.success(task ? "Task updated" : "Task created");
    },
  });
  // The per-call callback is skipped if this editor unmounts while the write is pending.
  const submit = handleSubmit((data) => save.mutate(data, { onSuccess: onSaved }));
  const error =
    errors.title?.message ??
    errors.description?.message ??
    errors.status?.message ??
    errors.due?.message ??
    (save.error && requestMessage(save.error));
  return (
    <form
      method="post"
      onSubmit={(event) => void submit(event)}
      noValidate
      className="grid gap-4 text-sm font-medium"
    >
      <label className="grid gap-1.5">
        Title
        <Input
          {...register("title")}
          aria-invalid={Boolean(errors.title)}
          maxLength={255}
          placeholder="What needs doing?"
        />
      </label>
      <label className="grid gap-1.5">
        Description
        <textarea
          {...register("description")}
          maxLength={1000}
          rows={3}
          className="field resize-y"
        />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid min-w-0 gap-1.5">
          Status
          <select {...register("status")} className="field">
            {statuses.map((status) => (
              <option key={status} value={status}>
                {labels[status]}
              </option>
            ))}
          </select>
        </label>
        <label className="grid min-w-0 gap-1.5">
          Due date
          <Input type="date" {...register("due", { setValueAs: (date: string) => date || null })} />
        </label>
      </div>
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
      <div className="mt-1 flex justify-end gap-2">
        <DialogClose asChild>
          <Button variant="ghost">Cancel</Button>
        </DialogClose>
        <Button type="submit" disabled={save.isPending}>
          {save.isPending ? "Saving…" : task ? "Save changes" : "Create task"}
        </Button>
      </div>
    </form>
  );
}
