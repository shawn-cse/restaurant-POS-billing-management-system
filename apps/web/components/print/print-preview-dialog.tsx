"use client";

import { Download, FileText, Printer } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  closePrintPreview,
  subscribePrintPreview,
  type PrintPreviewDocument,
} from "@/lib/print";
import { cn } from "@/lib/utils";

export function PrintPreviewDialog() {
  const [doc, setDoc] = useState<PrintPreviewDocument | null>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => subscribePrintPreview(setDoc), []);

  const handleSavePdf = () => {
    const win = frameRef.current?.contentWindow;
    if (!win) return;
    try {
      win.focus();
      win.print();
    } catch {
      win.postMessage("print", "*");
    }
  };

  const handleDownload = () => {
    if (!doc) return;
    const blob = new Blob([doc.html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = doc.filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <Dialog open={!!doc} onOpenChange={(open) => !open && closePrintPreview()}>
      <DialogContent className={cn("max-h-[92vh] flex flex-col gap-3", doc?.wide ? "sm:max-w-3xl" : "sm:max-w-lg")}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <FileText className="h-4 w-4 text-primary" />
            {doc?.title ?? "Document Preview"}
          </DialogTitle>
          <p className="text-xs text-muted-foreground">
            Click <strong>Save as PDF / Print</strong> and pick <em>Save as PDF</em> in the browser dialog, or download a copy directly.
          </p>
        </DialogHeader>

        {doc && (
          <div className="min-h-0 flex-1 overflow-hidden rounded-xl border border-border bg-secondary/40 p-2 sm:p-3">
            <iframe
              key={doc.id}
              ref={frameRef}
              title={doc.title}
              srcDoc={doc.html}
              className={cn(
                "mx-auto h-[58vh] w-full rounded-lg border border-border bg-white shadow-xs",
                !doc.wide && "max-w-[380px]",
              )}
            />
          </div>
        )}

        <DialogFooter className="flex flex-wrap items-center justify-between gap-2 sm:justify-between">
          <Button type="button" variant="outline" size="sm" onClick={handleDownload}>
            <Download className="mr-1.5 h-3.5 w-3.5" />
            Download Copy
          </Button>
          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={closePrintPreview}>
              Close
            </Button>
            <Button type="button" size="sm" onClick={handleSavePdf}>
              <Printer className="mr-1.5 h-3.5 w-3.5" />
              Save as PDF / Print
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
