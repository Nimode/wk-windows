import type { ReactNode } from "react";
import { DragHandle } from "@/components/project/sortable/drag-handle";
import { useSortableRow } from "@/components/project/sortable/use-sortable-row";
import { cn } from "@/lib/cn";

type MailAccountSortableItemProps = {
  id: string;
  /** Names the drag handle for assistive technology. */
  handleLabel: string;
  disabled?: boolean;
  children: ReactNode;
};

/** A settings row that can be dragged (or moved by keyboard) into place. */
export function MailAccountSortableItem({
  id,
  handleLabel,
  disabled = false,
  children,
}: MailAccountSortableItemProps) {
  const { rowRef, rowStyle, isDragging, handleProps } = useSortableRow(
    id,
    disabled,
  );

  return (
    <div
      ref={rowRef}
      style={rowStyle}
      className={cn(
        "group/row flex items-center bg-card ps-3",
        isDragging && "relative z-10 shadow-sm",
      )}
    >
      <DragHandle
        label={handleLabel}
        handleProps={handleProps}
        disabled={disabled}
      />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
