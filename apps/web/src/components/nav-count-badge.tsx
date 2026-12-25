import { cn } from "@/lib/cn";

type NavCountBadgeProps = {
  count?: number;
  /** A filled pill for counts that ask for attention, like unread items. */
  emphasize?: boolean;
  className?: string;
};

/** The count at the end of a sidebar item; nothing when it is zero. */
export function NavCountBadge({
  count,
  emphasize = false,
  className,
}: NavCountBadgeProps) {
  if (!count) return null;

  return (
    <span
      className={cn(
        "ml-auto flex h-4.5 min-w-4.5 shrink-0 items-center justify-center rounded-full px-1 text-[11px] tabular-nums",
        emphasize
          ? "bg-foreground font-semibold text-background"
          : "font-medium text-muted-foreground",
        className,
      )}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}
