"use client";
import { useState } from "react";
import { Check, ListChecks } from "lucide-react";
const items = ["Create your workspace", "Connect PostgreSQL", "Invite a teammate"];
export function Example() {
  const [done, setDone] = useState<string[]>(["Create your workspace"]);
  function toggle(label: string) {
    setDone((previous) =>
      previous.includes(label) ? previous.filter((item) => item !== label) : [...previous, label],
    );
  }
  return (
    <section
      aria-label="Interactive task example"
      className="rounded-2xl border border-white/25 bg-card p-4 text-foreground shadow-2xl shadow-black/30 sm:p-6"
    >
      <div className="flex items-center justify-between">
        <h2 className="inline-flex items-center gap-2 font-display text-lg font-bold">
          <ListChecks className="text-accent-foreground" size={20} />
          My tasks
        </h2>
        <span className="text-xs text-muted-foreground" aria-live="polite">
          {done.length} / {items.length} complete
        </span>
      </div>
      <div className="mt-3 mb-2 flex gap-1" aria-hidden>
        {items.map((label, i) => (
          <div
            key={label}
            className={`h-1 flex-1 rounded-full transition-colors ${i < done.length ? "bg-primary" : "bg-muted"}`}
          />
        ))}
      </div>
      {items.map((label) => {
        const checked = done.includes(label);
        return (
          <label
            key={label}
            className="flex min-h-11 cursor-pointer items-center gap-3 border-b text-sm last:border-0"
          >
            <input
              type="checkbox"
              className="peer sr-only"
              checked={checked}
              onChange={() => toggle(label)}
            />
            <span className="grid size-5 place-items-center rounded-full border border-input peer-checked:border-primary peer-checked:bg-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring">
              {checked && <Check size={14} className="text-white" />}
            </span>
            <span className="peer-checked:text-muted-foreground peer-checked:line-through">
              {label}
            </span>
          </label>
        );
      })}
    </section>
  );
}
