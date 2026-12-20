import { useState } from "react";
import { ApiError } from "@workspace/client";
import { useMutation } from "@tanstack/react-query";
import type { Task, TaskChange } from "@workspace/contracts/tasks";
import { Button } from "@workspace/ui/button";

import {
  Dialog,
  DialogContent,
  DialogTrigger,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from "@workspace/ui/dialog";
import { CalendarDays, CheckCircle2, Circle, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { requestMessage } from "../session/message";
import { useWorkspace } from "../session/workspace";
import { StatusLabel } from "./status-label";
import { taskKeys } from "./queries";
import { TaskEditor } from "./task-editor";

function DeleteTask({ task, disabled }: { task: Task; disabled: boolean }) {
  const { api, viewer, queryClient } = useWorkspace();
  const [open, setOpen] = useState(false);
  const remove = useMutation({
    mutationFn: () => api.tasks.remove(task.id),
    onSettled: (_, error) => {
      if (error && (!(error instanceof ApiError) || error.status !== 404)) return;
      setOpen(false);
      return queryClient.invalidateQueries({ queryKey: taskKeys(viewer.id) });
    },
    onSuccess: () => {
      toast.success("Task deleted");
    },
  });
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) remove.reset();
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          disabled={disabled || remove.isPending}
          aria-label={`Delete ${task.title}`}
          className="hover:text-danger"
        >
          <Trash2 />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Delete task?</DialogTitle>
        <DialogDescription className="wrap-anywhere">
          “{task.title}” will be permanently deleted.
        </DialogDescription>
        {remove.error && (
          <p role="alert" className="text-sm text-danger">
            {requestMessage(remove.error)}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <DialogClose asChild>
            <Button variant="ghost">Keep task</Button>
          </DialogClose>
          <Button variant="destructive" disabled={remove.isPending} onClick={() => remove.mutate()}>
            Delete task
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function TaskRow({ task }: { task: Task }) {
  const { api, viewer, queryClient } = useWorkspace();
  const change = useMutation({
    mutationFn: (input: TaskChange) => api.tasks.update(task.id, input),
    onError: (error) => toast.error(requestMessage(error)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: taskKeys(viewer.id) }),
  });
  // Only this row is optimistic. Once the mutation settles the latest API snapshot wins.
  const status = change.isPending ? change.variables.status : task.status;
  const done = status === "completed";
  const label = task.title.trim() || "Untitled task";
  const toggle = () =>
    change.mutate({
      status: done ? "todo" : "completed",
    });
  return (
    <li className="grid grid-cols-[auto_1fr_auto] items-center gap-x-2 gap-y-2 py-4 sm:grid-cols-[auto_1fr_auto_auto] sm:gap-4">
      <Button
        size="icon"
        variant="ghost"
        disabled={change.isPending}
        aria-label={`${done ? "Reopen" : "Complete"} ${label}`}
        onClick={toggle}
      >
        {done ? (
          <CheckCircle2 className="size-5 text-emerald-700 dark:text-emerald-300" />
        ) : (
          <Circle className="size-5 text-muted-foreground" />
        )}
      </Button>
      <div className="grid min-w-0 gap-1 wrap-anywhere">
        <strong className="text-sm font-semibold">{label}</strong>
        {task.description && (
          <p className="line-clamp-2 text-sm text-muted-foreground">{task.description}</p>
        )}
        {task.due && (
          <time
            className="flex items-center gap-1.5 text-xs text-muted-foreground"
            dateTime={task.due}
          >
            <CalendarDays size={13} />
            {task.due}
          </time>
        )}
      </div>
      <span className="col-start-2 row-start-2 sm:col-auto sm:row-auto">
        <StatusLabel status={status} />
      </span>
      <div className="col-start-3 row-start-1 flex text-muted-foreground sm:col-auto sm:row-auto">
        <TaskEditor task={task} disabled={change.isPending} />
        <DeleteTask task={task} disabled={change.isPending} />
      </div>
    </li>
  );
}
