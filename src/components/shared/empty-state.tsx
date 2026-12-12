import { AlertTriangle, Dumbbell, History, Users } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/cn";

const ICONS = { dumbbell: Dumbbell, history: History, users: Users, alert: AlertTriangle } as const;

interface Props {
  icon?: keyof typeof ICONS;
  title: string;
  body?: string;
  action?: { label: string; onClick?: () => void; href?: string };
  className?: string;
}

export function EmptyState({ icon = "dumbbell", title, body, action, className }: Props) {
  const Icon = ICONS[icon];
  const btn = "mt-4 inline-flex min-h-11 items-center rounded-xl bg-accent px-5 text-sm font-semibold text-accent-fg";
  return (
    <div className={cn("mx-auto flex max-w-sm flex-col items-center rounded-2xl border border-border bg-surface p-8 text-center", className)}>
      <Icon className="mb-3 size-7 text-muted" aria-hidden />
      <h2 className="text-base font-semibold">{title}</h2>
      {body && <p className="mt-1 text-sm text-muted">{body}</p>}
      {action?.href && <Link href={action.href} className={btn}>{action.label}</Link>}
      {action && !action.href && <button type="button" onClick={action.onClick} className={btn}>{action.label}</button>}
    </div>
  );
}
