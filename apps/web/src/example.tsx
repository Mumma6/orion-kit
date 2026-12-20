import { ListChecks } from "lucide-react";
import { Status } from "@workspace/ui/status";
export function Example() {
  return (
    <div className="example">
      <div className="row spread">
        <strong>
          <ListChecks /> My tasks
        </strong>
        <small>Example</small>
      </div>
      <ul className="tasklist">
        {(
          [
            ["Sketch the onboarding flow", "completed"],
            ["Connect PostgreSQL", "in-progress"],
            ["Invite the first tester", "todo"],
          ] as const
        ).map(([title, status]) => (
          <li key={title}>
            <strong>{title}</strong>
            <Status value={status} />
          </li>
        ))}
      </ul>
    </div>
  );
}
