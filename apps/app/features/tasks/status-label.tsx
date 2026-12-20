import type { Status } from "@workspace/contracts/tasks";
import { cn } from "@workspace/ui/cn";
import { CheckCircle2, Circle, CircleDashed, XCircle } from "lucide-react";
import { labels } from "./presentation";
const indicators = {
  todo: { icon: Circle, style: "text-muted-foreground" },
  "in-progress": { icon: CircleDashed, style: "text-amber-800 dark:text-amber-300" },
  completed: { icon: CheckCircle2, style: "text-emerald-700 dark:text-emerald-300" },
  cancelled: { icon: XCircle, style: "text-muted-foreground" },
} satisfies Record<Status, { icon: typeof Circle; style: string }>;

export function StatusLabel({ status }: { status: Status }) {
  const { icon: Icon, style } = indicators[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap",
        style,
      )}
    >
      <Icon aria-hidden size={15} />
      {labels[status]}
    </span>
  );
}
