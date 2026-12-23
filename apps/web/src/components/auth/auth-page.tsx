import { type ReactNode, useEffect, useState } from "react";
import { cn } from "@/lib/cn";
import { hasAuthEntered, markAuthEntered } from "./auth-entrance";

type AuthPageProps = {
  title: string;
  description?: ReactNode;
  notice?: ReactNode;
  children?: ReactNode;
};

export function AuthPage({
  title,
  description,
  notice,
  children,
}: AuthPageProps) {
  const [isEntering] = useState(() => !hasAuthEntered());

  useEffect(markAuthEntered, []);

  return (
    <main
      className={cn(
        "h-svh w-full overflow-y-auto bg-background select-none",
        isEntering && "motion-shell-enter",
      )}
    >
      <div className="flex min-h-full flex-col items-center justify-center px-4 py-12 sm:px-6">
        <div
          className={cn(
            "flex w-full max-w-[340px] flex-col",
            isEntering && "motion-shell-rise",
          )}
        >
          <div className="flex flex-col items-center text-center gap-4 pb-7">
            <img
              src="/favicon.png"
              alt="WK"
              className="size-14 shrink-0 rounded-2xl shadow-sm"
            />
            <div className="flex flex-col gap-1">
              <h1 className="font-semibold text-[22px] text-foreground leading-7 tracking-[-0.02em]">
                {title}
              </h1>
              {description ? (
                <p className="text-muted-foreground text-sm">{description}</p>
              ) : null}
            </div>
            {notice ? <div className="w-full text-left">{notice}</div> : null}
          </div>
          {children}
        </div>
      </div>
    </main>
  );
}
