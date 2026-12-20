"use client";

import { Copy, ExternalLink, MonitorSmartphone, QrCode } from "lucide-react";
import { useSyncExternalStore } from "react";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function CustomerScreenPage() {
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "",
  );

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copied`);
    } catch {
      toast.error("Could not copy to clipboard");
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <Card className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <MonitorSmartphone className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-foreground">Live Customer Display</h2>
            <p className="text-xs text-muted-foreground">
              Shows live Preparing / Ready for Pickup kitchen status, self-order QR code, and active POS cart &amp; bill totals.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void copyText(`${origin}/customer-display`, "Customer display link")}
          >
            <Copy className="mr-1.5 h-3.5 w-3.5" /> Copy Display Link
          </Button>
          <a
            href="/customer-display"
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground hover:opacity-90"
          >
            <ExternalLink className="h-3.5 w-3.5" /> Open Customer Display
          </a>
        </div>
      </Card>

      <Card className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <QrCode className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-foreground">Customer Self-Order Page</h2>
            <p className="text-xs text-muted-foreground">
              Share this direct link or QR code with diners to order Dine-in or Takeaway without an account.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void copyText(`${origin}/customer/order`, "Customer self-order link")}
          >
            <Copy className="mr-1.5 h-3.5 w-3.5" /> Copy Self-Order Link
          </Button>
          <a
            href="/customer/order"
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-medium text-foreground hover:bg-secondary"
          >
            <ExternalLink className="h-3.5 w-3.5" /> Open /customer/order
          </a>
        </div>
      </Card>
    </div>
  );
}
