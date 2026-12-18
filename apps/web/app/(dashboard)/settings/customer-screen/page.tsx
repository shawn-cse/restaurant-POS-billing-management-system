"use client";

import { Copy, ExternalLink, MonitorSmartphone, Plus, RefreshCw, Trash2, Upload } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useBranch } from "@/hooks/use-branch";
import { useAds, useDisplayActions, useTerminals } from "@/hooks/use-display";
import { ApiError } from "@/lib/api";

const errMsg = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong");

export default function CustomerScreenPage() {
  const { branchId } = useBranch();
  const terminals = useTerminals(branchId);
  const ads = useAds(branchId);
  const actions = useDisplayActions(branchId);

  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "",
  );

  const [termName, setTermName] = useState("");
  const [adTitle, setAdTitle] = useState("");
  const [adUrl, setAdUrl] = useState("");
  const [adKind, setAdKind] = useState<"IMAGE" | "VIDEO">("IMAGE");

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copied`);
    } catch {
      toast.error("Could not copy to clipboard");
    }
  };

  const addTerminal = () => {
    if (!termName.trim()) return;
    actions.createTerminal.mutate(
      { name: termName.trim() },
      {
        onSuccess: () => {
          setTermName("");
          toast.success("Display terminal created");
        },
        onError: (e) => toast.error(errMsg(e)),
      },
    );
  };

  const handleFileUpload = (file: File) => {
    actions.upload.mutate(file, {
      onSuccess: (res) => {
        actions.createAd.mutate(
          {
            kind: res.kind,
            url: res.url,
            title: adTitle.trim() || file.name,
            isActive: true,
          },
          {
            onSuccess: () => {
              setAdTitle("");
              toast.success("Advert uploaded and added");
            },
            onError: (e) => toast.error(errMsg(e)),
          },
        );
      },
      onError: (e) => toast.error(errMsg(e)),
    });
  };

  const addUrlAd = () => {
    if (!adUrl.trim()) return;
    actions.createAd.mutate(
      {
        kind: adKind,
        url: adUrl.trim(),
        title: adTitle.trim() || "Promo slide",
        isActive: true,
      },
      {
        onSuccess: () => {
          setAdUrl("");
          setAdTitle("");
          toast.success("Advert added");
        },
        onError: (e) => toast.error(errMsg(e)),
      },
    );
  };

  return (
    <div className="flex flex-col gap-6">
      <Card className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <MonitorSmartphone className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-foreground">Live Customer Display &amp; Self-Order Kiosk</h2>
            <p className="text-xs text-muted-foreground">
              Shows live Preparing / Ready kitchen status, the self-order QR code, and mirrors active POS carts and payment QRs.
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

      <Card className="flex flex-col gap-4 p-5">
        <div>
          <h3 className="text-base font-semibold">Dedicated Display Terminals</h3>
          <p className="text-xs text-muted-foreground">
            Create separate kiosk tokens for counter tablets or TVs (e.g. Front Counter, Pickup Screen).
          </p>
        </div>
        <div className="flex gap-2">
          <Input
            placeholder="Screen name (e.g. Pickup Counter TV)"
            value={termName}
            onChange={(e) => setTermName(e.target.value)}
            className="max-w-sm"
          />
          <Button onClick={addTerminal} disabled={!termName.trim() || actions.createTerminal.isPending}>
            <Plus className="mr-1.5 h-4 w-4" /> Add screen
          </Button>
        </div>

        {terminals.isLoading ? (
          <Skeleton className="h-20" />
        ) : terminals.data && terminals.data.length > 0 ? (
          <div className="divide-y divide-border rounded-lg border border-border">
            {terminals.data.map((t) => {
              const link = `${origin}/customer-display?t=${encodeURIComponent(t.token)}`;
              return (
                <div key={t.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
                  <div>
                    <p className="font-medium text-foreground">{t.name}</p>
                    <p className="text-xs text-muted-foreground">
                      Idle after {t.idleSeconds}s · Ad slide {t.adSlideSeconds}s · Fit: {t.adFit}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button size="sm" variant="outline" onClick={() => void copyText(link, `${t.name} link`)}>
                      <Copy className="mr-1.5 h-3.5 w-3.5" /> Copy URL
                    </Button>
                    <a
                      href={link}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-8 items-center gap-1 rounded-md border border-border px-2.5 text-xs hover:bg-secondary"
                    >
                      <ExternalLink className="h-3.5 w-3.5" /> Open
                    </a>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        actions.rotate.mutate(t.id, {
                          onSuccess: () => toast.success("Screen token rotated"),
                          onError: (e) => toast.error(errMsg(e)),
                        })
                      }
                      title="Rotate screen URL token"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        confirm(`Delete terminal "${t.name}"?`) &&
                        actions.removeTerminal.mutate(t.id, {
                          onSuccess: () => toast.success("Terminal deleted"),
                          onError: (e) => toast.error(errMsg(e)),
                        })
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5 text-destructive" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            No dedicated terminal tokens yet. The default <code>/customer-display</code> route works immediately without a token.
          </p>
        )}
      </Card>

      <Card className="flex flex-col gap-4 p-5">
        <div>
          <h3 className="text-base font-semibold">Idle Screen Adverts &amp; Promos</h3>
          <p className="text-xs text-muted-foreground">
            Shown on token-paired screens when no order is active on that terminal.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col gap-1">
            <Label htmlFor="ad-title" className="text-xs">Title</Label>
            <Input id="ad-title" placeholder="Weekend Seafood Platter" value={adTitle} onChange={(e) => setAdTitle(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="ad-kind" className="text-xs">Kind</Label>
            <select
              id="ad-kind"
              value={adKind}
              onChange={(e) => setAdKind(e.target.value as "IMAGE" | "VIDEO")}
              className="h-10 rounded-lg border border-border bg-background px-2 text-sm"
            >
              <option value="IMAGE">Image</option>
              <option value="VIDEO">Video</option>
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="ad-url" className="text-xs">Media URL</Label>
            <Input id="ad-url" placeholder="https://..." value={adUrl} onChange={(e) => setAdUrl(e.target.value)} />
          </div>
          <div className="flex items-end gap-2">
            <Button onClick={addUrlAd} disabled={!adUrl.trim() || actions.createAd.isPending} className="flex-1">
              Add URL
            </Button>
            <label className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-medium hover:bg-secondary">
              <Upload className="h-3.5 w-3.5" />
              Upload
              <input
                type="file"
                accept="image/*,video/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileUpload(file);
                }}
              />
            </label>
          </div>
        </div>

        {ads.isLoading ? (
          <Skeleton className="h-16" />
        ) : ads.data && ads.data.length > 0 ? (
          <div className="divide-y divide-border rounded-lg border border-border">
            {ads.data.map((ad) => (
              <div key={ad.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                <div>
                  <p className="font-medium text-foreground">{ad.title ?? ad.kind}</p>
                  <p className="max-w-md truncate text-xs text-muted-foreground">{ad.url}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      actions.updateAd.mutate(
                        { id: ad.id, data: { isActive: !ad.isActive } },
                        { onError: (e) => toast.error(errMsg(e)) },
                      )
                    }
                  >
                    {ad.isActive ? "Hide" : "Show"}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      actions.removeAd.mutate(ad.id, {
                        onSuccess: () => toast.success("Advert removed"),
                        onError: (e) => toast.error(errMsg(e)),
                      })
                    }
                  >
                    <Trash2 className="h-3.5 w-3.5 text-destructive" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">No adverts uploaded yet.</p>
        )}
      </Card>
    </div>
  );
}
