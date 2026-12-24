export function MailNotice({ children }: { children: string }) {
  return (
    <p className="rounded-lg bg-muted/50 px-3 py-2 text-muted-foreground text-xs">
      {children}
    </p>
  );
}
