import { cn } from "./cn";

export function Logo({ name = "Orion Kit", className }: { name?: string; className?: string }) {
  return (
    <span
      className={cn(
        "logo inline-flex items-center gap-2.5 font-display text-xl font-bold tracking-tight",
        className,
      )}
    >
      <svg
        aria-hidden="true"
        width="32"
        height="32"
        viewBox="0 0 32 32"
        fill="none"
        className="text-accent-foreground"
      >
        <circle cx="16" cy="16" r="11" stroke="currentColor" strokeWidth="2.3" />
        <ellipse
          cx="16"
          cy="16"
          rx="16.5"
          ry="5.5"
          transform="rotate(-37 16 16)"
          stroke="currentColor"
          strokeWidth="2"
        />
        <circle cx="16" cy="16" r="3" fill="currentColor" />
        <circle
          cx="26"
          cy="5"
          r="3"
          fill="currentColor"
          className="stroke-background"
          strokeWidth="1.5"
        />
      </svg>
      {name}
    </span>
  );
}
