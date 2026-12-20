"use client";
import { useMutation } from "@tanstack/react-query";
import { brand } from "@workspace/config/brand";
import { Logo } from "@workspace/ui/brand";
import { Button } from "@workspace/ui/button";
import { cn } from "@workspace/ui/cn";
import { ThemeToggle } from "@workspace/ui/theme";
import {
  ChartNoAxesColumn,
  CreditCard,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Settings2,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { toast } from "sonner";
import { notifySessionChange } from "./lifecycle";
import { useWorkspace } from "./workspace";

const navigation = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/tasks", label: "Tasks", icon: ListChecks },
  { href: "/dashboard/analytics", label: "Insights", icon: ChartNoAxesColumn },
  { href: "/dashboard/billing", label: "Billing", icon: CreditCard },
  { href: "/dashboard/settings", label: "Settings", icon: Settings2 },
];

export function Sidebar() {
  const current = usePathname();
  const { viewer, api, queryClient } = useWorkspace();
  const logout = useMutation({
    mutationFn: () => api.auth.signOut(),
    onError: () => toast.error("Sign out failed. Try again."),
    onSuccess: () => {
      queryClient.clear();
      notifySessionChange();
      window.location.replace("/login");
    },
  });

  return (
    <aside className="flex flex-col border-b bg-card p-3 md:sticky md:top-0 md:h-dvh md:overflow-auto md:border-r md:border-b-0 md:px-4 md:py-7">
      <div className="flex items-center justify-between px-1 md:px-2">
        <Link href="/dashboard">
          <Logo name={brand.name} />
        </Link>
        <div className="flex items-center text-muted-foreground">
          <ThemeToggle />
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden"
            aria-label="Sign out"
            disabled={logout.isPending}
            onClick={() => logout.mutate()}
          >
            <LogOut />
          </Button>
        </div>
      </div>
      <nav aria-label="Workspace" className="mt-3 flex gap-1 md:mt-12 md:grid md:gap-1.5">
        {navigation.map(({ href, label, icon: Icon }) => (
          <Link
            href={href}
            key={href}
            aria-current={current === href ? "page" : undefined}
            className={cn(
              "flex min-w-0 flex-1 flex-col items-center gap-1 rounded-xl py-2 text-[0.68rem] font-medium transition-colors md:flex-row md:gap-3 md:px-3 md:py-3 md:text-sm",
              current === href
                ? "bg-accent text-accent-foreground"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Icon aria-hidden size={18} />
            {label}
          </Link>
        ))}
      </nav>
      <div className="mt-auto hidden items-center gap-3 border-t px-1 pt-5 md:flex">
        <span
          aria-hidden
          className="grid size-9 shrink-0 place-items-center rounded-full bg-accent font-bold text-accent-foreground"
        >
          {viewer.name.slice(0, 1).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{viewer.name}</p>
          <p className="truncate text-xs text-muted-foreground">{viewer.email}</p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Sign out"
          disabled={logout.isPending}
          onClick={() => logout.mutate()}
        >
          <LogOut />
        </Button>
      </div>
    </aside>
  );
}
