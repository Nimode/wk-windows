import type { ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/cn";

type MailAccountFieldProps = {
  id: string;
  label: string;
  hint?: ReactNode;
  className?: string;
  children: ReactNode;
};

export function MailAccountField({
  id,
  label,
  hint,
  className,
  children,
}: MailAccountFieldProps) {
  return (
    <div className={cn("min-w-0 space-y-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint ? (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
