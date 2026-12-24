type MailHeaderRowProps = { label: string; value: string };

export function MailHeaderRow({ label, value }: MailHeaderRowProps) {
  if (!value) return null;
  return (
    <div className="flex gap-2 text-xs">
      <dt className="w-14 shrink-0 text-muted-foreground">{label}</dt>
      <dd className="min-w-0 break-words text-foreground/90">{value}</dd>
    </div>
  );
}
