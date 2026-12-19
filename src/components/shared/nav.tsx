"use client";
import { Activity, Dumbbell, Ellipsis, HardDrive, History, House, LayoutDashboard, ListChecks, Settings, TrendingUp } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { cn } from "@/lib/cn";
import { readMode } from "@/lib/db/dexie";

const active = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));

const SIDEBAR = [
  { href: "/", label: "Dashboard", Icon: LayoutDashboard },
  { href: "/progress", label: "Progress", Icon: TrendingUp },
  { href: "/exercises", label: "Exercises", Icon: Dumbbell },
  { href: "/muscles", label: "Muscles", Icon: Activity },
  { href: "/history", label: "History", Icon: History },
  { href: "/splits", label: "Splits", Icon: ListChecks },
  { href: "/settings", label: "Settings", Icon: Settings },
] as const;

const BOTTOM = [
  { href: "/", label: "Home", Icon: House },
  { href: "/progress", label: "Progress", Icon: TrendingUp },
  { href: "/history", label: "History", Icon: History },
  { href: "/exercises", label: "Exercises", Icon: Dumbbell },
  { href: "/settings", label: "More", Icon: Ellipsis }, // Splits lives under More
] as const;

export function Sidebar() {
  const path = usePathname();
  const mode = useSyncExternalStore(() => () => {}, readMode, () => "real" as const);
  return (
    <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-border bg-surface px-3 py-5 lg:flex">
      <p className="px-3 pb-6 text-lg font-bold tracking-tight">Gym<span className="text-accent-text">Buddy</span></p>
      <nav aria-label="Main" className="flex flex-1 flex-col gap-1">
        {SIDEBAR.map(({ href, label, Icon }) => (
          <Link
            key={href}
            href={href}
            aria-current={active(path, href) ? "page" : undefined}
            className={cn(
              "flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors",
              active(path, href) ? "bg-surface-2 text-text" : "text-muted hover:bg-surface-2 hover:text-text",
            )}
          >
            <Icon className={cn("size-5", active(path, href) && "text-accent-text")} aria-hidden />
            {label}
          </Link>
        ))}
      </nav>
      <p className="flex items-center gap-2 px-3 text-xs text-muted">
        <HardDrive className="size-4" aria-hidden /> {mode === "demo" ? "Demo data" : "Your data"} · stored on this device
      </p>
    </aside>
  );
}

export function BottomNav() {
  const path = usePathname();
  if (path === "/session") return null; // minimal chrome while logging
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border bg-surface/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
    >
      {BOTTOM.map(({ href, label, Icon }) => (
        <Link
          key={href}
          href={href}
          aria-current={active(path, href) ? "page" : undefined}
          className={cn("flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium", active(path, href) ? "text-text" : "text-muted")}
        >
          <span className={cn("grid h-7 w-14 place-items-center rounded-full transition-colors", active(path, href) && "bg-accent/15 text-accent-text")}>
            <Icon className="size-5" aria-hidden />
          </span>
          {label}
        </Link>
      ))}
    </nav>
  );
}
