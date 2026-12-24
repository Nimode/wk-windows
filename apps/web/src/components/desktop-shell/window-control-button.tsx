import { cn } from "@/lib/cn";

type WindowControlButtonProps = {
  label: string;
  // Segoe Fluent Icons (Windows 11) / Segoe MDL2 Assets (Windows 10) glyph,
  // so the buttons match the native caption buttons.
  glyph: string;
  onClick: () => void;
  variant?: "default" | "close";
};

export function WindowControlButton({
  label,
  glyph,
  onClick,
  variant = "default",
}: WindowControlButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={cn(
        "flex h-full w-[46px] items-center justify-center text-[10px] text-foreground/80 outline-none transition-colors duration-100 focus-visible:ring-2 focus-visible:ring-ring/50 focus-visible:ring-inset",
        variant === "close"
          ? "hover:bg-[#c42b1c] hover:text-white active:bg-[#c42b1c]/90 active:text-white"
          : "hover:bg-foreground/[0.06] active:bg-foreground/[0.1]",
      )}
      style={{ fontFamily: '"Segoe Fluent Icons", "Segoe MDL2 Assets"' }}
    >
      <span aria-hidden="true">{glyph}</span>
    </button>
  );
}
