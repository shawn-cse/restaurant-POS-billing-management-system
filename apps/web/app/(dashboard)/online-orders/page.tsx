"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, Bike, ClipboardCopy, RefreshCw, Store } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { StorefrontDeliveryZones } from "@/components/storefront/delivery-zones";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { hasPermission, useCurrentUser } from "@/hooks/use-auth";
import { useBranch } from "@/hooks/use-branch";
import { api } from "@/lib/api";
import { formatCurrency } from "@/lib/format";
import { refundLabel, stageLabel, storefrontError, type ShopOrder } from "@/lib/storefront";

type StaffOrder = ShopOrder & {
  customerName: string | null;
  phone: string | null;
  riderId: string | null;
  deliveryFailedReason: string | null;
  merchantTransactionId: string;
  bankReference: string | null;
  refundReference: string | null;
};
type StorefrontSettings = {
  enabled: boolean;
  paymentConfigured: boolean;
  deliveryConfigured: boolean;
  sandbox: boolean;
  autoConfirm: boolean;
  publicOrigin: string | null;
};
type Rider = { id: string; name: string; riderOnline: boolean; activeDeliveries: number };
type Action = { kind: "accept" | "cancel" | "rider" | "reconcile-refund" | "retry-delivery"; order: StaffOrder };
const actionTitle: Record<Action["kind"], string> = {
  accept: "Confirm order",
  cancel: "Cancel and refund",
  rider: "Assign rider",
  "reconcile-refund": "Reconcile refund",
  "retry-delivery": "Reopen delivery",
};
const dateFormat = new Intl.DateTimeFormat("en-BD", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" });

export default function OnlineOrdersPage() {
  const { branchId } = useBranch();
  const { data: me } = useCurrentUser();
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-[32px] font-semibold tracking-tight">Online Orders</h1>
        <p className="text-sm text-muted-foreground">Confirm paid storefront orders, manage refunds, and dispatch deliveries.</p>
      </div>
      {branchId && <OnlineOrderQueue key={branchId} branchId={branchId} canConfigure={hasPermission(me?.user, "settings.manage")} canManageMenu={hasPermission(me?.user, "menu.manage")} />}
      {branchId && hasPermission(me?.user, "delivery.manage") && <StorefrontDeliveryZones key={branchId} branchId={branchId} />}
    </div>
  );
}

function OnlineOrderQueue({ branchId, canConfigure, canManageMenu }: { branchId: string; canConfigure: boolean; canManageMenu: boolean }) {
  const client = useQueryClient();
  const base = `/staff/storefront/${encodeURIComponent(branchId)}`;
  const key = ["staff-storefront", branchId];
  const [queue, setQueue] = useState<"active" | "history">("active");
  const [action, setAction] = useState<Action | null>(null);
  const [copyState, setCopyState] = useState("");
  const orders = useQuery({
    queryKey: [...key, "orders", queue],
    queryFn: () => api.get<StaffOrder[]>(`${base}/orders?queue=${queue}`),
    refetchInterval: 10_000,
  });
  const settings = useQuery({
    queryKey: [...key, "settings"],
    queryFn: () => api.get<StorefrontSettings>(`${base}/settings`),
  });
  const riders = useQuery({
    queryKey: [...key, "riders"],
    queryFn: () => api.get<Rider[]>(`${base}/riders`),
    enabled: action?.kind === "rider",
  });
  const update = useMutation({
    mutationFn: (settings: { enabled?: boolean; autoConfirm?: boolean }) => api.patch<StorefrontSettings>(`${base}/settings`, settings),
    onSuccess: (value) => client.setQueryData([...key, "settings"], value),
  });
  const manage = useMutation({
    mutationFn: ({ selected, body }: { selected: Action; body?: Record<string, string> }) =>
      api.post(`${base}/orders/${selected.order.id}/${selected.kind}`, body ?? {}),
    onSuccess: () => setAction(null),
    onSettled: () => void client.invalidateQueries({ queryKey: key }),
  });
  const config = settings.data;
  const shopPath = `/shop/${encodeURIComponent(branchId)}`;
  const shopLink = config?.publicOrigin ? `${config.publicOrigin}${shopPath}` : shopPath;
  const select = (kind: Action["kind"], order: StaffOrder) => {
    manage.reset();
    setAction({ kind, order });
  };

  return (
    <>
      {config && (
        <Card className="gap-3 p-4">
          <div className="flex flex-wrap items-center gap-3">
            <Store className="size-5 text-muted-foreground" aria-hidden="true" />
            <h2 className="text-base font-semibold">Customer storefront</h2>
            <Badge variant={config.enabled ? "default" : "outline"}>{config.enabled ? "Open" : "Closed"}</Badge>
            {config.sandbox && <Badge variant="outline">Sandbox</Badge>}
            {canConfigure && <Button type="button" variant="outline" size="sm" className="ml-auto"
              disabled={update.isPending || (!config.enabled && !config.paymentConfigured)}
              onClick={() => update.mutate({ enabled: !config.enabled })}>{config.enabled ? "Close storefront" : "Open storefront"}</Button>}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted-foreground">
            {canConfigure ? <label className="flex items-center gap-2">
              <input type="checkbox" checked={config.autoConfirm} disabled={update.isPending}
                onChange={(event) => update.mutate({ autoConfirm: event.target.checked })} /> Automatically confirm paid orders
              </label> : <span>{config.autoConfirm ? "Automatic confirmation enabled" : "Staff confirmation required"}</span>}
            {!config.paymentConfigured && <span>SSLCOMMERZ configuration required</span>}
            {!config.deliveryConfigured && <span>Set up at least one active delivery zone</span>}
          </div>
          {config.enabled && (
            <div className="flex flex-wrap items-center gap-2">
              <Link className={buttonVariants({ variant: "outline", size: "sm" })} href={shopLink} target="_blank" rel="noopener noreferrer">
                Open customer menu <ArrowUpRight className="size-4" />
              </Link>
              <Button type="button" size="sm" variant="ghost" onClick={async () => {
                try {
                  await navigator.clipboard.writeText(new URL(shopLink, window.location.origin).toString());
                  setCopyState("Link copied.");
                } catch {
                  setCopyState(new URL(shopLink, window.location.origin).toString());
                }
              }}><ClipboardCopy className="size-4" /> Copy link</Button>
              <span role="status" className="break-all text-sm text-muted-foreground">{copyState}</span>
            </div>
          )}
          <p className="text-sm text-muted-foreground">Active dishes in active categories marked Show on website appear in the customer menu. {canManageMenu && <Link href="/menu" className="font-medium underline underline-offset-4">Manage menu</Link>}</p>
          {update.isError && <p role="alert" className="text-sm text-destructive">{storefrontError(update.error)}</p>}
        </Card>
      )}
      {settings.isError && <p role="alert" className="text-sm text-destructive">{storefrontError(settings.error)}</p>}
      <div className="flex flex-wrap items-center gap-2" aria-label="Order queue">
        <Button type="button" variant={queue === "active" ? "default" : "outline"} aria-pressed={queue === "active"} onClick={() => setQueue("active")}>Needs attention</Button>
        <Button type="button" variant={queue === "history" ? "default" : "outline"} aria-pressed={queue === "history"} onClick={() => setQueue("history")}>History</Button>
        <Button type="button" variant="ghost" size="icon" aria-label="Refresh orders" disabled={orders.isFetching} onClick={() => void orders.refetch()}><RefreshCw /></Button>
      </div>
      {orders.isPending && <p role="status" className="text-sm text-muted-foreground">Loading online orders…</p>}
      {orders.isError && <p role="alert" className="text-sm text-destructive">{storefrontError(orders.error)}</p>}
      {orders.data?.length === 0 && <Card className="p-6 text-sm text-muted-foreground">{queue === "active" ? "No online orders awaiting action or delivery." : "No completed or cancelled storefront orders."}</Card>}
      <div className="grid gap-4 xl:grid-cols-2">
        {orders.data?.map((order) => {
          const assignable = !!order.acceptedAt && ["CONFIRMED", "PREPARING", "READY"].includes(order.stage);
          return (
            <Card key={order.id} className="gap-4 p-4">
              <div className="flex flex-wrap justify-between gap-2">
                <div>
                  <h2 className="font-semibold">Order {order.orderNumber}</h2>
                  <p className="text-xs text-muted-foreground">{dateFormat.format(new Date(order.createdAt))}</p>
                </div>
                <p className="font-semibold">{formatCurrency(order.total)}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge variant="secondary">{stageLabel[order.stage]}</Badge>
                {order.refundStatus !== "NONE" && <Badge variant="outline">{refundLabel[order.refundStatus]}</Badge>}
              </div>
              {order.paymentStatus === "REVIEW" && !order.bankReference && <p role="alert" className="text-sm text-destructive">
                The gateway response did not match this order. Check the payment in the merchant dashboard using {order.merchantTransactionId}.
              </p>}
              <div className="grid gap-1 text-sm">
                <p className="font-medium">{order.customerName} {order.phone && <a href={`tel:${order.phone}`} className="ml-2 font-normal underline">{order.phone}</a>}</p>
                <p className="text-muted-foreground">{order.address}, {order.city} {order.pincode}</p>
                {order.notes && <p>{order.notes}</p>}
                {order.riderName && <p className="mt-1 flex items-center gap-2 text-muted-foreground"><Bike className="size-4" aria-hidden="true" /> {order.riderName}</p>}
                {order.deliveryFailedReason && <p className="text-destructive">{order.deliveryFailedReason}</p>}
                {order.cancelReason && <p className="text-muted-foreground">{order.cancelReason}</p>}
              </div>
              <ul className="grid gap-2 rounded-lg border p-3 text-sm">
                {order.items.map((item) => <li key={item.id} className="flex justify-between gap-2">
                  <span>{item.quantity} × {item.name}
                    {!!item.modifiers.length && <span className="block text-xs text-muted-foreground">{item.modifiers.join(", ")}</span>}
                    {item.note && <span className="block text-xs text-muted-foreground">{item.note}</span>}
                  </span><span className="shrink-0">{formatCurrency(item.total)}</span>
                </li>)}
                <li className="flex justify-between gap-2 text-muted-foreground"><span>Delivery fee</span><span>{formatCurrency(order.deliveryFee)}</span></li>
              </ul>
              {order.bankReference && <details className="text-xs text-muted-foreground">
                <summary className="cursor-pointer">SSLCOMMERZ references</summary>
                <dl className="mt-2 grid gap-1 break-all">
                  <div><dt className="inline font-medium">Transaction </dt><dd className="inline">{order.merchantTransactionId}</dd></div>
                  <div><dt className="inline font-medium">Bank </dt><dd className="inline">{order.bankReference}</dd></div>
                  {order.refundReference && <div><dt className="inline font-medium">Refund </dt><dd className="inline">{order.refundReference}</dd></div>}
                </dl>
              </details>}
              <div className="flex flex-wrap gap-2">
                {order.stage === "AWAITING_CONFIRMATION" && <Button size="sm" type="button" onClick={() => select("accept", order)}>Confirm and send to kitchen</Button>}
                {assignable && <Button size="sm" type="button" variant="outline" onClick={() => select("rider", order)}>{order.riderId ? "Change rider" : "Assign rider"}</Button>}
                {order.canCancel && <Button size="sm" type="button" variant="outline" onClick={() => select("cancel", order)}>Cancel and refund</Button>}
                {order.refundStatus === "REVIEW" && <Button size="sm" type="button" variant="outline" onClick={() => select("reconcile-refund", order)}>Reconcile refund</Button>}
                {order.stage === "DELIVERY_FAILED" && <Button size="sm" type="button" variant="outline" onClick={() => select("retry-delivery", order)}>Reopen delivery</Button>}
              </div>
            </Card>
          );
        })}
      </div>
      <Dialog open={!!action} onOpenChange={(open) => { if (!open && !manage.isPending) setAction(null); }}>
        <DialogContent className="sm:max-w-md">
          {action && <>
            <DialogTitle>{actionTitle[action.kind]}</DialogTitle>
            <DialogDescription>Order {action.order.orderNumber} · {formatCurrency(action.order.total)}</DialogDescription>
            <form key={action.kind + action.order.id} className="grid gap-3" onSubmit={(event) => {
              event.preventDefault();
              const body = Object.fromEntries([...new FormData(event.currentTarget)].map(([name, value]) => [name, String(value).trim()]));
              manage.mutate({ selected: action, body });
            }}>
              {action.kind === "accept" && <p className="text-muted-foreground">Confirmation deducts tracked stock and sends the order to the kitchen.</p>}
              {action.kind === "cancel" && <p className="text-muted-foreground">Before preparation, the order is withdrawn, stock is restored, and paid funds are returned through SSLCOMMERZ.</p>}
              {(action.kind === "cancel" || action.kind === "retry-delivery" || (action.kind === "rider" && action.order.riderId)) &&
                <label className="grid gap-1">Reason<Textarea name="reason" required minLength={2} maxLength={200} /></label>}
              {action.kind === "rider" && (
                <div className="grid gap-1">
                  <label htmlFor="storefront-rider">Rider</label>
                  <select id="storefront-rider" name="driverId" className="min-h-10 rounded-lg border bg-background px-2" required defaultValue="">
                    <option value="" disabled>{riders.isLoading ? "Loading riders…" : "Choose a rider"}</option>
                    {riders.data?.filter((rider) => rider.id !== action.order.riderId).map((rider) => <option key={rider.id} value={rider.id}>
                      {rider.name} · {rider.riderOnline ? "On duty" : "Off duty"} · {rider.activeDeliveries} active
                    </option>)}
                  </select>
                </div>
              )}
              {action.kind === "rider" && riders.isError && <p role="alert" className="text-destructive">{storefrontError(riders.error)}</p>}
              {action.kind === "rider" && riders.data?.filter((rider) => rider.id !== action.order.riderId).length === 0 && <p className="text-muted-foreground">No other active riders are assigned to this branch.</p>}
              {action.kind === "reconcile-refund" && <>
                <p className="text-muted-foreground">Check the full refund amount in the SSLCOMMERZ merchant dashboard, then enter its refund reference. The app verifies the reference against this payment.</p>
                <label className="grid gap-1">Refund reference<Input name="reference" required maxLength={50} defaultValue={action.order.refundReference ?? ""} /></label>
              </>}
              {manage.isError && <p role="alert" className="text-destructive">{storefrontError(manage.error)}</p>}
              <Button type="submit" disabled={manage.isPending}>{manage.isPending ? "Saving…" : actionTitle[action.kind]}</Button>
            </form>
          </>}
        </DialogContent>
      </Dialog>
    </>
  );
}
