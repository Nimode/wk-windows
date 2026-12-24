import { Dialog, DialogPopup } from "@/components/ui/dialog";
import type { MailAccount } from "@/types/mail";
import { MailAccountForm } from "./mail-account-form";

type MailAccountDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  account?: MailAccount;
};

export function MailAccountDialog({
  open,
  onOpenChange,
  account,
}: MailAccountDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup className="sm:max-w-lg">
        {/* Remount per account so the form starts from that account. */}
        <MailAccountForm
          key={account?.id ?? "new"}
          account={account}
          onClose={() => onOpenChange(false)}
        />
      </DialogPopup>
    </Dialog>
  );
}
