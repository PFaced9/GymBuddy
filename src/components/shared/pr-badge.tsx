import { Trophy } from "lucide-react";
import { cn } from "@/lib/cn";

/** Personal record. Gold is reserved for this, so it never reads as the action colour or as growth. */
export function PRBadge({ className, label = "PR" }: { className?: string; label?: string }) {
  return (
    <span
      className={cn("inline-flex items-center gap-1 rounded-md bg-gold px-1.5 py-0.5 text-xs font-bold text-gold-fg", className)}
      aria-label="Personal record"
    >
      <Trophy className="size-3" aria-hidden />
      {label}
    </span>
  );
}
