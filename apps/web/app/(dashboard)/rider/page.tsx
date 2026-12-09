"use client";

import { Bike, MapPin, Phone } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useRiderActions, useRiderDeliveries, useRiderMe, type RiderCard, type RiderStatus } from "@/hooks/use-rider";
import { formatCurrency } from "@/lib/format";
import { storefrontError } from "@/lib/storefront";

const statusLabel: Record<RiderStatus, string> = {
  ASSIGNED: "Assigned",
  PICKED_UP: "Out for delivery",
  DELIVERED: "Delivered",
  FAILED: "Delivery unsuccessful",
};

const actionLabel = {
  PICKED_UP: "Confirm pickup",
  DELIVERED: "Mark delivered",
  FAILED: "Report unsuccessful delivery",
} as const;
type Action = { order: RiderCard; status: keyof typeof actionLabel };

export default function RiderPage() {
  const rider = useRiderMe();
  const deliveries = useRiderDeliveries(rider.isSuccess);
  const { duty, status } = useRiderActions();
  const [action, setAction] = useState<Action | null>(null);
  const [notice, setNotice] = useState("");

  function choose(order: RiderCard, next: Action["status"]) {
    status.reset();
    setNotice("");
    setAction({ order, status: next });
  }

  return (
    <div className="mx-auto grid max-w-4xl gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[32px] font-semibold tracking-tight">Rider deliveries</h1>
          {rider.data && <p className="text-sm text-muted-foreground">{rider.data.name} · {rider.data.location.name}</p>}
        </div>
        {rider.data && <Button type="button" variant={rider.data.online ? "outline" : "default"}
          disabled={duty.isPending} aria-pressed={rider.data.online}
          onClick={() => duty.mutate(!rider.data.online)}>
          <Bike className="size-4" aria-hidden="true" /> {rider.data.online ? "Go off duty" : "Go on duty"}
        </Button>}
      </header>
      {rider.isPending && <p role="status" className="text-sm text-muted-foreground">Loading your deliveries…</p>}
      {rider.isError && <p role="alert" className="text-sm text-destructive">{storefrontError(rider.error)}</p>}
      {duty.isError && <p role="alert" className="text-sm text-destructive">{storefrontError(duty.error)}</p>}
      {notice && <p role="status" className="rounded-lg border bg-muted p-3 text-sm">{notice}</p>}
      {rider.data && <div className="flex flex-wrap gap-2 text-sm">
        <Badge variant={rider.data.online ? "default" : "outline"}>{rider.data.online ? "On duty" : "Off duty"}</Badge>
        <Badge variant="secondary">{rider.data.today.active} active</Badge>
        <Badge variant="secondary">{rider.data.today.delivered} delivered today</Badge>
      </div>}
      {deliveries.isError && <p role="alert" className="text-sm text-destructive">{storefrontError(deliveries.error)}</p>}
      {deliveries.data && <>
        <section className="grid gap-3" aria-labelledby="rider-active">
          <h2 id="rider-active" className="text-lg font-semibold">Active deliveries</h2>
          {deliveries.data.active.length === 0 && <Card className="p-5 text-sm text-muted-foreground">You have no assigned deliveries.</Card>}
          {deliveries.data.active.map((order) => (
            <Card key={order.id} className="gap-4 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold">Order {order.orderNumber}</h3>
                <Badge variant="secondary">{statusLabel[order.status]}</Badge>
              </div>
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="font-medium">Pick up at</dt><dd>{order.pickup.name}</dd>
                  {order.pickup.address && <dd className="text-muted-foreground">{order.pickup.address}</dd>}
                  {order.pickup.phone && <dd><a href={`tel:${order.pickup.phone}`} className="underline">{order.pickup.phone}</a></dd>}
                </div>
                <div>
                  <dt className="font-medium">Deliver to</dt><dd>{order.customer.name || "Customer"}</dd>
                  <dd className="text-muted-foreground">{[order.address, order.city, order.pincode].filter(Boolean).join(", ")}</dd>
                  {order.location.place && <dd className="text-muted-foreground">{order.location.place}</dd>}
                </div>
              </dl>
              {order.notes && <p className="rounded-lg bg-muted p-3 text-sm">{order.notes}</p>}
              <p className="text-sm">{order.items.map((item) => `${item.quantity} × ${item.name}`).join(", ")}</p>
              <p className="text-sm font-semibold">{order.amountToCollect ? `Collect ${formatCurrency(order.amountToCollect)}` : "Paid · no collection due"}</p>
              {order.status === "ASSIGNED" && order.requiresKitchenReady &&
                <p className="text-sm text-muted-foreground">{order.foodReady ? "Ready for pickup" : "Waiting for the kitchen"}</p>}
              <div className="flex flex-wrap gap-2">
                {order.customer.phone && <a className={buttonVariants({ variant: "outline" })} href={`tel:${order.customer.phone}`}>
                  <Phone className="size-4" aria-hidden="true" /> Call customer</a>}
                {order.address && <a className={buttonVariants({ variant: "outline" })} href={order.location.mapsUrl} target="_blank" rel="noreferrer">
                  <MapPin className="size-4" aria-hidden="true" /> Directions</a>}
              </div>
              <div className="flex flex-wrap gap-2">
                {order.status === "ASSIGNED"
                  ? <Button type="button" disabled={order.requiresKitchenReady && !order.foodReady} onClick={() => choose(order, "PICKED_UP")}>{actionLabel.PICKED_UP}</Button>
                  : <Button type="button" onClick={() => choose(order, "DELIVERED")}>{actionLabel.DELIVERED}</Button>}
                <Button type="button" variant="outline" onClick={() => choose(order, "FAILED")}>Report problem</Button>
              </div>
            </Card>
          ))}
        </section>
        {deliveries.data.done.length > 0 && (
          <section className="grid gap-3" aria-labelledby="rider-done">
            <h2 id="rider-done" className="text-lg font-semibold">Today’s completed attempts</h2>
            {deliveries.data.done.map((order) => (
              <Card key={order.id} className="gap-1 p-4 text-sm">
                <p className="font-medium">Order {order.orderNumber} · {statusLabel[order.status]}</p>
                {order.failedReason && <p className="text-muted-foreground">{order.failedReason}</p>}
              </Card>
            ))}
          </section>
        )}
      </>}
      <Dialog open={!!action} onOpenChange={(open) => { if (!open && !status.isPending) setAction(null); }}>
        <DialogContent>
          {action && <>
            <DialogTitle>{actionLabel[action.status]}</DialogTitle>
            <DialogDescription>Order {action.order.orderNumber}</DialogDescription>
            <form className="grid gap-3" onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              status.mutate({ id: action.order.id, status: action.status, reason: String(data.get("reason") ?? "").trim() || undefined }, {
                onSuccess: (updated) => {
                  setAction(null);
                  setNotice(updated ? `Order ${updated.orderNumber} updated.` : "Update queued. It will be sent when you reconnect.");
                },
              });
            }}>
              {action.status === "FAILED" && <label className="grid gap-1">What happened?<Textarea required name="reason" maxLength={200} /></label>}
              {status.isError && <p role="alert" className="text-destructive">{storefrontError(status.error)}</p>}
              <Button type="submit" disabled={status.isPending}>{status.isPending ? "Saving…" : actionLabel[action.status]}</Button>
            </form>
          </>}
        </DialogContent>
      </Dialog>
    </div>
  );
}
