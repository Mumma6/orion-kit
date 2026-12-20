import { Circle, CircleCheck, CircleDashed, CircleX } from "lucide-react";
import { labels } from "@workspace/types/tasks";
const icons = {
  todo: Circle,
  "in-progress": CircleDashed,
  completed: CircleCheck,
  cancelled: CircleX,
};
export function Status({ value }: { value: keyof typeof labels }) {
  const Icon = icons[value];
  return (
    <span className={`status ${value}`}>
      <Icon size={16} />
      {labels[value]}
    </span>
  );
}
