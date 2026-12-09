"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useZoneActions, useZones, type DeliveryZone } from "@/hooks/use-delivery";
import { formatCurrency } from "@/lib/format";
import { storefrontError } from "@/lib/storefront";

export function StorefrontDeliveryZones({ branchId }: { branchId: string }) {
  const client = useQueryClient();
  const zones = useZones(branchId);
  const { create, update } = useZoneActions(branchId);
  const [editing, setEditing] = useState<DeliveryZone | "new" | null>(null);
  const [error, setError] = useState("");
  const zone = editing === "new" ? null : editing;
  const busy = create.isPending || update.isPending;

  return (
    <Card className="gap-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">Delivery zones</h2>
        <Button type="button" size="sm" variant="outline" onClick={() => { setError(""); setEditing("new"); }}>Add zone</Button>
      </div>
      {zones.isError && <p role="alert" className="text-sm text-destructive">{storefrontError(zones.error)}</p>}
      {zones.data?.length === 0 && <p className="text-sm text-muted-foreground">Add the postal codes this branch serves, along with the delivery fee and estimated time.</p>}
      {zones.data?.map((item) => (
        <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 border-t py-2 text-sm">
          <div className="min-w-0">
            <span className="font-medium">{item.name}</span>
            {!item.isActive && <Badge variant="outline" className="ml-2">Inactive</Badge>}
            <p className="break-words text-muted-foreground">{item.pincodes.join(", ")} · {formatCurrency(item.fee)} · {item.etaMinutes} min</p>
          </div>
          <Button type="button" size="sm" variant="ghost" onClick={() => { setError(""); setEditing(item); }}>Edit zone</Button>
        </div>
      ))}
      <Dialog open={!!editing} onOpenChange={(open) => { if (!open && !busy) setEditing(null); }}>
        <DialogContent>
          <DialogTitle>{zone ? "Edit delivery zone" : "Add delivery zone"}</DialogTitle>
          <DialogDescription>Customers can order delivery to active zones in this branch.</DialogDescription>
          <form className="grid gap-3" key={zone?.id ?? "new"} onSubmit={async (event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            const pincodes = [...new Set(String(data.get("postcodes") ?? "").trim().split(/[,\s]+/))];
            if (pincodes.some((code) => !/^\d{4}$/.test(code))) {
              setError("Enter four-digit postal codes, separated by commas.");
              return;
            }
            const dto = {
              name: String(data.get("name") ?? "").trim(), pincodes,
              fee: String(data.get("fee")), minOrderAmount: String(data.get("minimum")),
              etaMinutes: Number(data.get("eta")), isActive: data.get("active") === "on",
            };
            try {
              if (zone) await update.mutateAsync({ id: zone.id, dto });
              else await create.mutateAsync(dto);
              void client.invalidateQueries({ queryKey: ["staff-storefront", branchId, "settings"] });
              setEditing(null);
            } catch (err) {
              setError(storefrontError(err));
            }
          }}>
            <label className="grid gap-1">Name<Input name="name" required maxLength={60} defaultValue={zone?.name} /></label>
            <label className="grid gap-1">Postal codes<Input name="postcodes" required defaultValue={zone?.pincodes.join(", ")} placeholder="1205, 1207" /></label>
            <label className="grid gap-1">Delivery fee (Tk.)<Input name="fee" type="number" required min="0" step=".01" defaultValue={zone?.fee ?? "0"} /></label>
            <label className="grid gap-1">Minimum food order (Tk.)<Input name="minimum" type="number" required min="0" step=".01" defaultValue={zone?.minOrderAmount ?? "0"} /></label>
            <label className="grid gap-1">Estimated minutes<Input name="eta" type="number" required min="5" max="240" defaultValue={zone?.etaMinutes ?? 45} /></label>
            <label className="flex items-center gap-2"><input type="checkbox" name="active" defaultChecked={zone?.isActive ?? true} /> Active</label>
            {error && <p role="alert" className="text-destructive">{error}</p>}
            <Button type="submit" disabled={busy}>{busy ? "Saving…" : "Save zone"}</Button>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
