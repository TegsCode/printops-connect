import { useState } from "react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { Image } from "@/components/ui/image";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Loader2, ReceiptText } from "lucide-react";

// The receipt lives in private storage, so a fresh link is minted each time it
// is opened. It opens here in a board rather than a browser tab.
export default function ReceiptLink({ fileUri, label }) {
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);

  const show = async () => {
    setOpen(true);
    if (url) return;
    setBusy(true);
    try {
      const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: fileUri });
      setUrl(signed_url);
    } catch (error) {
      toast.error("That receipt could not be opened.");
      setOpen(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={show}
        aria-label="View receipt"
        title="View receipt"
        className="inline-flex h-11 w-11 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground sm:h-7 sm:w-7"
      >
        <ReceiptText className="h-4 w-4 sm:h-3.5 sm:w-3.5" strokeWidth={1.9} />
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl gap-4">
          <DialogHeader>
            <DialogTitle className="text-[17px]">Transaction receipt</DialogTitle>
            {label && <p className="text-[12px] text-muted-foreground">{label}</p>}
          </DialogHeader>
          <div className="flex max-h-[70vh] min-h-[220px] items-center justify-center overflow-auto rounded-lg border border-ink bg-secondary/40">
            {busy || !url ? (
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            ) : (
              <Image
                src={url}
                alt="Transaction receipt"
                fittingType="fit"
                className="max-h-[68vh] w-full object-contain"
              />
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}