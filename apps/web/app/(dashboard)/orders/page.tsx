"use client";

import { Check, Download, Eye, Send, Trash2, X } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { toast } from "@/lib/toast";
import { ScanOrderInput } from "@/components/orders/scan-order-input";
import { DeleteOrdersDialog } from "@/components/orders/delete-orders-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { hasPermission, useCurrentUser } from "@/hooks/use-auth";
import { useBranch } from "@/hooks/use-branch";
import {
  useAcceptOrder,
  useManagedOrders,
  useMarkOrderServed,
  useRejectOrder,
  useReleaseOrder,
  type ManagedOrder,
  type OrderTab,
} from "@/hooks/use-orders";
import { formatCurrency } from "@/lib/format";
import { openEntity } from "@/lib/entity-events";
import { cn } from "@/lib/utils";

const TABS: { key: OrderTab; label: string }[] = [
  { key: "pending", label: "New (to accept)" },
  { key: "active", label: "In progress" },
  { key: "history", label: "History" },
];

const FILTERS: { key: string; label: string; type?: string }[] = [
  { key: "all", label: "All" },
  { key: "takeaway", label: "Takeaway", type: "TAKEAWAY" },
  { key: "dinein", label: "Dine-in", type: "DINE_IN" },
];

const chip = (on: boolean) =>
  cn(
    "rounded-full border px-3.5 py-1 text-xs font-medium transition-colors",
    on
      ? "border-primary bg-primary text-primary-foreground"
      : "border-border text-muted-foreground hover:bg-secondary",
  );

function fmtDateTime(iso: string) {
  const d = new Date(iso);
  return `${d.toLocaleDateString([], { month: "short", day: "numeric" })}, ${d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit", hour12: true })}`;
}

function OrdersView() {
  const { branchId } = useBranch();
  const params = useSearchParams();
  const [tab, setTab] = useState<OrderTab>(() => {
    const t = params.get("tab");
    return TABS.some((x) => x.key === t) ? (t as OrderTab) : "pending";
  });
  const [filterKey, setFilterKey] = useState(() => {
    const f = params.get("filter");
    return FILTERS.some((x) => x.key === f) ? (f as string) : "all";
  });
  const filter = FILTERS.find((f) => f.key === filterKey) ?? FILTERS[0];

  const { data: orders, isLoading } = useManagedOrders(branchId, tab, undefined, filter.type);
  const { data: pendingOrders } = useManagedOrders(branchId, "pending");
  const pendingCount = pendingOrders?.length ?? 0;

  const acceptOrder = useAcceptOrder(branchId);
  const rejectOrder = useRejectOrder(branchId);
  const release = useReleaseOrder(branchId);

  const { data: me } = useCurrentUser();
  const canDelete =
    hasPermission(me?.user, "orders.delete") &&
    ["OWNER", "ADMINISTRATOR"].includes(me?.user.roleName ?? "");
  const canAccept = hasPermission(me?.user, "orders.accept");
  const canServe = hasPermission(me?.user, "orders.edit");
  const markServed = useMarkOrderServed(branchId);
  const selectable = canDelete && tab === "history";
  const finished = (orders ?? []).filter((o) => o.status === "PAID" || o.status === "CANCELLED");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmOpen, setConfirmOpen] = useState(false);

  const visibleSelected = finished.filter((o) => selected.has(o.id)).map((o) => o.id);
  const allSelected = finished.length > 0 && visibleSelected.length === finished.length;

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const toggleAll = () =>
    setSelected(allSelected ? new Set() : new Set(finished.map((o) => o.id)));

  const exportCsv = () => {
    if (!orders || orders.length === 0) return;
    const rows = [
      ["Order #", "Source", "Type / Table", "Customer", "Phone", "Items", "Total", "Payment", "Status", "Date & Time"],
      ...orders.map((o) => [
        o.orderNumber,
        o.channel === "ONLINE" ? "Self-Order" : "Staff",
        o.table ? (o.table.name ?? `Table ${o.table.number}`) : o.type.replace("_", " "),
        o.customer?.name ?? o.guestName ?? "Walk-in",
        o.customer?.phone ?? "",
        String(o.items.reduce((s, i) => s + i.quantity, 0)),
        String(o.totalAmount),
        o.status === "PAID"
          ? "Paid"
          : o.heldForPayment
            ? "Online Pending"
            : o.payIntent === "CASH"
              ? "Cash Due"
              : "Unpaid",
        o.acceptance === "PENDING" ? "Needs Accept" : o.status,
        new Date(o.createdAt).toLocaleString(),
      ]),
    ];
    const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `urbanbite-orders-${tab}.csv`;
    a.click();
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">Orders</h1>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Live order sheet (newest to oldest) · Customer self-orders, Dine-in &amp; Takeaway
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={exportCsv} disabled={!orders?.length}>
          <Download className="mr-1.5 h-3.5 w-3.5" />
          Export Sheet (CSV)
        </Button>
      </div>

      <ScanOrderInput branchId={branchId} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                setTab(t.key);
                setSelected(new Set());
              }}
              className={chip(tab === t.key)}
            >
              {t.label}
              {t.key === "pending" && pendingCount > 0 && (
                <span className="ml-1.5 rounded-full bg-destructive px-1.5 py-0.5 text-[10px] font-semibold text-white">
                  {pendingCount}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilterKey(f.key)}
              className={chip(filterKey === f.key)}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {selectable && finished.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-secondary/40 px-3 py-2 text-xs">
          <div className="flex items-center gap-3">
            <label className="flex cursor-pointer items-center gap-2 font-medium">
              <Checkbox checked={allSelected} onCheckedChange={toggleAll} />
              Select all ({finished.length})
            </label>
            {visibleSelected.length > 0 && (
              <span className="text-muted-foreground">{visibleSelected.length} selected</span>
            )}
          </div>
          {visibleSelected.length > 0 && (
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={() => setSelected(new Set())}>
                <X className="h-3.5 w-3.5" /> Clear
              </Button>
              <Button variant="destructive" size="sm" onClick={() => setConfirmOpen(true)}>
                <Trash2 className="h-3.5 w-3.5" /> Delete {visibleSelected.length}
              </Button>
            </div>
          )}
        </div>
      )}

      <Card className="overflow-hidden border border-border">
        {isLoading ? (
          <div className="flex flex-col gap-2 p-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-10 rounded" />
            ))}
          </div>
        ) : orders && orders.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-secondary/60 font-semibold text-muted-foreground">
                  {selectable && <th className="w-8 px-3 py-2.5" />}
                  <th className="whitespace-nowrap px-3 py-2.5">Order #</th>
                  <th className="whitespace-nowrap px-3 py-2.5">Source</th>
                  <th className="whitespace-nowrap px-3 py-2.5">Type / Table</th>
                  <th className="whitespace-nowrap px-3 py-2.5">Customer &amp; Phone</th>
                  <th className="whitespace-nowrap px-3 py-2.5 text-center">Items</th>
                  <th className="whitespace-nowrap px-3 py-2.5 text-right">Amount</th>
                  <th className="whitespace-nowrap px-3 py-2.5">Payment</th>
                  <th className="whitespace-nowrap px-3 py-2.5">Status</th>
                  <th className="whitespace-nowrap px-3 py-2.5">Date &amp; Time</th>
                  <th className="whitespace-nowrap px-3 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {orders.map((o: ManagedOrder) => {
                  const canTick = selectable && (o.status === "PAID" || o.status === "CANCELLED");
                  const isPaid = o.status === "PAID";
                  const kots = o.kots ?? [];
                  const isReadyToServe = kots.length > 0 && kots.every((k) => k.status === "READY");
                  const isServed = kots.length > 0 && kots.every((k) => k.status === "SERVED");
                  const itemCount = o.items.reduce((s, i) => s + i.quantity, 0);
                  const who = o.customer?.name ?? o.guestName ?? "Walk-in";
                  const phone = o.customer?.phone;

                  return (
                    <tr
                      key={o.id}
                      onClick={() => openEntity("Order", o.id)}
                      className="cursor-pointer transition-colors hover:bg-secondary/40"
                    >
                      {selectable && (
                        <td className="px-3 py-2" onClick={(e) => e.stopPropagation()}>
                          {canTick && (
                            <Checkbox
                              checked={selected.has(o.id)}
                              onCheckedChange={() => toggle(o.id)}
                              aria-label={`Select order ${o.orderNumber}`}
                            />
                          )}
                        </td>
                      )}
                      <td className="whitespace-nowrap px-3 py-2 font-semibold tabular-nums text-foreground">
                        #{o.orderNumber}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2">
                        <Badge variant={o.channel === "ONLINE" ? "default" : "secondary"} className="text-[10px]">
                          {o.channel === "ONLINE" ? "Self-Order" : "Staff / POS"}
                        </Badge>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 font-medium text-foreground">
                        {o.table ? (o.table.name ?? `Table ${o.table.number}`) : o.type.replace("_", " ")}
                      </td>
                      <td className="max-w-[180px] truncate px-3 py-2">
                        <span className="font-medium text-foreground">{who}</span>
                        {phone && <span className="ml-1.5 text-muted-foreground tabular-nums">{phone}</span>}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-center tabular-nums text-muted-foreground">
                        {itemCount}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-right font-semibold tabular-nums text-foreground">
                        {formatCurrency(o.totalAmount)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2">
                        {isPaid ? (
                          <Badge className="bg-success/15 text-success text-[10px]">Paid</Badge>
                        ) : o.heldForPayment ? (
                          <Badge className="bg-warning/15 text-warning text-[10px]">Waiting Online Pay</Badge>
                        ) : o.payIntent === "CASH" ? (
                          <Badge variant="outline" className="text-[10px]">Cash Due</Badge>
                        ) : (
                          <Badge variant="outline" className="text-[10px]">Unpaid</Badge>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">
                        {o.acceptance === "PENDING"
                          ? "Awaiting Accept"
                          : isReadyToServe
                            ? <Badge className="bg-success/15 text-success text-[10px]">Ready to Serve</Badge>
                            : isServed && !isPaid
                              ? "Served (Unpaid)"
                              : o.status === "OPEN"
                                ? "In Kitchen"
                                : o.status === "BILLED"
                                  ? "Billed"
                                  : o.status === "PAID"
                                    ? "Completed"
                                    : "Cancelled"}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 tabular-nums text-muted-foreground">
                        {fmtDateTime(o.createdAt)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center justify-end gap-1">
                          {canServe && isReadyToServe && o.status !== "CANCELLED" && (
                            <Button
                              type="button"
                              size="xs"
                              className="bg-success text-white hover:bg-success/90"
                              disabled={markServed.isPending}
                              onClick={() =>
                                markServed.mutate(o.id, {
                                  onSuccess: () => toast.success(`Order #${o.orderNumber} marked as Served`),
                                })
                              }
                            >
                              <Check className="mr-1 h-3 w-3" />
                              Mark Served
                            </Button>
                          )}
                          {canAccept && o.acceptance === "PENDING" && (
                            <>
                              <Button
                                type="button"
                                size="xs"
                                disabled={acceptOrder.isPending}
                                onClick={() =>
                                  acceptOrder.mutate(o.id, {
                                    onSuccess: () => toast.success(`Order #${o.orderNumber} sent to Kitchen`),
                                  })
                                }
                              >
                                <Check className="mr-1 h-3 w-3" />
                                Accept
                              </Button>
                              <Button
                                type="button"
                                size="xs"
                                variant="ghost"
                                className="text-destructive hover:bg-destructive/10"
                                disabled={rejectOrder.isPending}
                                onClick={() =>
                                  rejectOrder.mutate(
                                    { orderId: o.id, reason: "Declined by counter" },
                                    { onSuccess: () => toast.success(`Order #${o.orderNumber} declined`) },
                                  )
                                }
                              >
                                <X className="h-3 w-3" />
                              </Button>
                            </>
                          )}
                          {o.heldForPayment && o.acceptance !== "PENDING" && (
                            <Button
                              type="button"
                              size="xs"
                              variant="outline"
                              disabled={release.isPending}
                              onClick={() => release.mutate(o.id)}
                            >
                              <Send className="mr-1 h-3 w-3" />
                              Send Kitchen
                            </Button>
                          )}
                          <Button
                            type="button"
                            size="xs"
                            variant="ghost"
                            onClick={() => openEntity("Order", o.id)}
                            aria-label={`View order ${o.orderNumber}`}
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="p-8 text-center text-sm text-muted-foreground">
            {tab === "pending"
              ? "No new self-orders waiting for acceptance."
              : tab === "active"
                ? "No active orders right now."
                : "No orders in the past week."}
          </p>
        )}
      </Card>

      <DeleteOrdersDialog
        branchId={branchId}
        orderIds={visibleSelected}
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        onDeleted={() => setSelected(new Set())}
      />
    </div>
  );
}

export default function OrdersPage() {
  return (
    <Suspense>
      <OrdersView />
    </Suspense>
  );
}
