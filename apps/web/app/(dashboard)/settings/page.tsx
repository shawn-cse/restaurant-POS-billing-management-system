"use client";

import { ImagePlus, X } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "@/lib/toast";
import { RESTAURANT_NAME_MAX_LENGTH, type TaxMode } from "@urbanbite/types";
import { SettingsTabs } from "@/components/settings/settings-tabs";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StatusNote, useNoteToast } from "@/components/ui/status-note";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useBranch } from "@/hooks/use-branch";
import {
  useSettings,
  useUpdateBranchSettings,
  useUpdateRestaurantSettings,
  useUploadRestaurantLogo,
  type BranchSettings,
  type RestaurantSettings,
} from "@/hooks/use-settings";
import { ApiError } from "@/lib/api";

export default function SettingsPage() {
  const { branchId } = useBranch();
  const { data, isLoading } = useSettings(branchId);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-[32px] font-semibold tracking-tight text-foreground">Settings</h1>
        <p className="text-sm text-muted-foreground">Restaurant, branch, and staff configuration</p>
      </div>

      <SettingsTabs />

      {isLoading || !data ? (
        <Skeleton className="h-96 max-w-2xl rounded-xl" />
      ) : (
        <GeneralSettingsForm
          key={`${data.restaurant.id}-${data.branch.id}`}
          restaurant={data.restaurant}
          branch={data.branch}
          branchId={branchId}
        />
      )}
    </div>
  );
}

function GeneralSettingsForm({
  restaurant,
  branch,
  branchId,
}: {
  restaurant: RestaurantSettings;
  branch: BranchSettings;
  branchId: string | null;
}) {
  const [name, setName] = useState(restaurant.name);
  const [logoUrl, setLogoUrl] = useState<string | null>(restaurant.logoUrl);
  const [currency, setCurrency] = useState(restaurant.currency);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const uploadLogo = useUploadRestaurantLogo();

  const [branchName, setBranchName] = useState(branch.name);
  const [address, setAddress] = useState(branch.address ?? "");
  const [phone, setPhone] = useState(branch.phone ?? "");
  const [taxMode, setTaxMode] = useState<TaxMode>(branch.taxMode);

  const updateRestaurant = useUpdateRestaurantSettings(branchId);
  const updateBranch = useUpdateBranchSettings(branchId);
  const { note: saveNote, clear: clearSaveNote, toast: saveToast } = useNoteToast();

  const isSaving = updateRestaurant.isPending || updateBranch.isPending;

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearSaveNote();
    try {
      await Promise.all([
        updateRestaurant.mutateAsync({
          name: name.trim(),
          logoUrl,
          currency: currency.trim().toUpperCase(),
          timezone: restaurant.timezone || "Asia/Dhaka",
        }),
        updateBranch.mutateAsync({
          name: branchName.trim(),
          address: address.trim(),
          phone: phone.trim(),
          country: "BD",
          taxMode,
        }),
      ]);
      saveToast.success("Settings saved");
    } catch (err) {
      saveToast.error(err instanceof ApiError ? err.message : "Could not save settings");
    }
  };

  return (
    <Card className="flex max-w-2xl flex-col gap-5 p-6">
      <h2 className="text-[18px] font-medium text-foreground">Restaurant &amp; Branch</h2>
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Label>Logo</Label>
          <div className="flex items-center gap-4">
            <input
              ref={logoInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                uploadLogo.mutate(file, {
                  onSuccess: (res) => setLogoUrl(res.url),
                  onError: (err) =>
                    toast.error(err instanceof ApiError ? err.message : "Could not upload logo"),
                });
              }}
            />
            {logoUrl ? (
              <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-border bg-secondary">
                {/* eslint-disable-next-line @next/next/no-img-element -- uploaded asset served from the backend, not a Next-optimizable remote source */}
                <img src={logoUrl} alt="" className="h-full w-full object-contain" />
                <button
                  type="button"
                  onClick={() => {
                    setLogoUrl(null);
                    if (logoInputRef.current) logoInputRef.current.value = "";
                  }}
                  className="absolute right-0.5 top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-background/80 text-foreground"
                  aria-label="Remove logo"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                disabled={uploadLogo.isPending}
                className="flex h-16 w-16 shrink-0 flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-border text-muted-foreground hover:border-primary hover:text-primary"
              >
                <ImagePlus className="h-4 w-4" />
                <span className="text-[10px]">
                  {uploadLogo.isPending ? "Uploading…" : "Upload"}
                </span>
              </button>
            )}
            <p className="text-xs text-muted-foreground">
              Square, at least 256×256px, PNG with a transparent background works best.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="r-name">Restaurant name</Label>
          <Input
            id="r-name"
            value={name}
            onChange={(e) => setName(e.target.value.slice(0, RESTAURANT_NAME_MAX_LENGTH))}
            maxLength={RESTAURANT_NAME_MAX_LENGTH}
            required
          />
          <p className="text-right text-xs text-muted-foreground">
            {name.length}/{RESTAURANT_NAME_MAX_LENGTH}
          </p>
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="r-currency">Currency</Label>
          <Input
            id="r-currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value.toUpperCase())}
            maxLength={3}
            required
          />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="b-name">Branch name</Label>
          <Input
            id="b-name"
            value={branchName}
            onChange={(e) => setBranchName(e.target.value)}
            required
          />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="b-address">Address</Label>
          <Input
            id="b-address"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="b-phone">Phone</Label>
          <Input
            id="b-phone"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="b-tax-mode">Tax</Label>
          <Select value={taxMode} onValueChange={(v) => setTaxMode(v as TaxMode)}>
            <SelectTrigger id="b-tax-mode" className="w-full">
              <SelectValue>
                {(value: string | null) =>
                  value === "INCLUSIVE"
                    ? "Tax-inclusive"
                    : value === "EXCLUSIVE"
                    ? "Tax-exclusive (tax added at checkout)"
                    : value
                }
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="INCLUSIVE">Tax-inclusive</SelectItem>
              <SelectItem value="EXCLUSIVE">Tax-exclusive (tax added at checkout)</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            Bangladesh (BD) — set the exact tax rate per item under Menu.
          </p>
        </div>

        <StatusNote note={saveNote} onClear={clearSaveNote} />
        <Button type="submit" disabled={isSaving} className="self-start">
          {isSaving ? "Saving…" : "Save settings"}
        </Button>
      </form>
    </Card>
  );
}
