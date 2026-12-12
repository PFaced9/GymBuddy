import { Trophy } from "lucide-react";
import { cn } from "@/lib/cn";

export function PRBadge({ className, label = "PR" }: { className?: string; label?: string }) {
  return (
    <span
      className={cn("inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-xs font-bold text-accent-fg", className)}
      aria-label="Personal record"
    >
      <Trophy className="size-3" aria-hidden />
      {label}
    </span>
  );
}
