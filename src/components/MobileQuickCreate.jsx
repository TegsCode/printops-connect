import { Link } from "@tanstack/react-router";
import { Banknote, Briefcase, ChevronRight, ReceiptText, UserPlus } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";

const ROW =
  "flex w-full items-center gap-3 rounded-xl border border-ink bg-card px-3.5 py-3.5 text-left transition-colors active:bg-secondary";

function IconBox({ icon: Icon }) {
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent/12 text-accent">
      <Icon className="h-[18px] w-[18px]" strokeWidth={2} />
    </span>
  );
}

function Row({ icon, title, hint, onClick, to }) {
  const body = (
    <>
      <IconBox icon={icon} />
      <span className="min-w-0 flex-1">
        <span className="block text-[13.5px] font-semibold text-foreground">{title}</span>
        <span className="block text-[11px] leading-snug text-muted-foreground">{hint}</span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
    </>
  );
  if (to) {
    return (
      <Link to={to} onClick={onClick} className={ROW}>
        {body}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className={ROW}>
      {body}
    </button>
  );
}

export default function MobileQuickCreate({ open, onOpenChange, onPayment, onExpense }) {
  const close = () => onOpenChange(false);
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="rounded-t-2xl px-4 pb-[calc(env(safe-area-inset-bottom)_+_1rem)] pt-4"
      >
        <SheetHeader className="pr-10 text-left">
          <SheetTitle className="text-[17px]">Add something</SheetTitle>
        </SheetHeader>
        <p className="-mt-1 text-[12px] leading-snug text-muted-foreground">
          The four things the shop does most. One tap to start.
        </p>
        <div className="mt-3 space-y-2">
          <Row to="/jobs/new" onClick={close} icon={Briefcase} title="New job" hint="Book work for a customer" />
          <Row
            icon={Banknote}
            title="Record a payment"
            hint="Money a customer has paid"
            onClick={() => {
              close();
              onPayment();
            }}
          />
          <Row
            icon={ReceiptText}
            title="Record an expense"
            hint="Paper, transport, a vendor bill"
            onClick={() => {
              close();
              onExpense();
            }}
          />
          <Row to="/clients/new" onClick={close} icon={UserPlus} title="New client" hint="Add a customer profile" />
        </div>
      </SheetContent>
    </Sheet>
  );
}