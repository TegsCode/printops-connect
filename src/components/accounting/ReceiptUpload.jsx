import { useRef, useState } from "react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import { Image } from "@/components/ui/image";
import { Button } from "@/components/ui/button";
import { ImagePlus, Loader2, X } from "lucide-react";

// A photo of the slip does the job a typed reference only half does: it shows
// who paid, when, and how much, straight from the bank or the POS machine.
export default function ReceiptUpload({ value, onChange, disabled = false }) {
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState("");

  const handleFile = async (file) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Upload a photo or screenshot of the receipt.");
      return;
    }
    setBusy(true);
    try {
      const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
      const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri });
      setPreview(signed_url);
      onChange(file_uri);
    } catch (error) {
      toast.error(error?.message || "That receipt could not be uploaded.");
    } finally {
      setBusy(false);
    }
  };

  const clear = () => {
    setPreview("");
    onChange("");
  };

  return (
    <div>
      <p className="text-[11.5px] text-muted-foreground">Transaction receipt</p>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => {
          handleFile(event.target.files?.[0]);
          event.target.value = "";
        }}
      />

      {value ? (
        <div className="mt-1.5 flex items-center gap-3 rounded-lg border border-ink bg-secondary/40 p-2">
          {preview ? (
            <Image
              src={preview}
              alt="Receipt"
              className="h-14 w-14 shrink-0 rounded-md border border-ink"
              fittingType="fill"
            />
          ) : (
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-md border border-ink bg-card text-muted-foreground">
              <ImagePlus className="h-4 w-4" strokeWidth={1.8} />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-medium text-foreground">Receipt attached</p>
            <p className="text-[10.5px] text-muted-foreground">Kept with this payment.</p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={clear}
            disabled={busy || disabled}
            aria-label="Remove receipt"
          >
            <X className="h-3.5 w-3.5" />
          </Button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy || disabled}
          className="mt-1.5 flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-ink-soft bg-secondary/30 px-3 py-3 text-[12px] font-medium text-muted-foreground transition-colors hover:border-accent hover:text-foreground disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" strokeWidth={1.8} />}
          {busy ? "Uploading receipt…" : "Upload receipt photo"}
        </button>
      )}
      <p className="mt-1 text-[10.5px] text-muted-foreground">
        A photo or screenshot of the transfer, teller slip or POS printout.
      </p>
    </div>
  );
}