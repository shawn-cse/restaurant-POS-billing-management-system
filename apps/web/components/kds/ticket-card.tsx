"use client";

import { ApiError } from "@/lib/api";
import { CloudOff, Flame, Globe, Printer, Star, Timer } from "lucide-react";
import { useEffect, useState } from "react";
import { StatusNote, useNoteToast } from "@/components/ui/status-note";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ContactDetailsDialog } from "@/components/contact-details-dialog";
import { useCallBuzzer } from "@/hooks/use-paging";
import {
  NEXT_STATUS,
  useReprintKot,
  useSetKotPrepTimer,
  useSetKotPriority,
  useUpdateKotStatus,
  type KotTicket,
} from "@/hooks/use-kds";
import { cn } from "@/lib/utils";

const STATUS_LABEL: Record<string, string> = {
  NEW: "Start Preparing",
  ACCEPTED: "Start Preparing",
  PREPARING: "Mark Ready",
};

// A ticket this young is new enough to draw the eye (and it stops on its own).
const FRESH_MINUTES = 2;

function useElapsedMinutes(createdAt: string) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const compute = () =>
      setElapsed(Math.max(0, Math.floor((Date.now() - new Date(createdAt).getTime()) / 60_000)));
    compute();
    const id = setInterval(compute, 30_000);
    return () => clearInterval(id);
  }, [createdAt]);
  return elapsed;
}

function customerDisplayName(order: KotTicket["order"]) {
  return order.customer?.name || order.guestName || null;
}

function customerPhone(order: KotTicket["order"]) {
  return order.customer?.phone || null;
}

export function TicketCard({ ticket, branchId }: { ticket: KotTicket; branchId: string | null }) {
  const elapsed = useElapsedMinutes(ticket.createdAt);
  const updateStatus = useUpdateKotStatus(branchId);
  const setPriority = useSetKotPriority(branchId);
  const setPrepTimer = useSetKotPrepTimer(branchId);
  const reprint = useReprintKot(branchId);
  const { note, clear: clearNote, toast } = useNoteToast();
  const nextStatus = NEXT_STATUS[ticket.status];
  const isLate = elapsed >= 15;
  const isFresh = ticket.status === "NEW" && elapsed < FRESH_MINUTES;
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [customMins, setCustomMins] = useState(() => (ticket.prepMinutes ? String(ticket.prepMinutes) : ""));
  const [tickNow, setTickNow] = useState(() => Date.now());
  useEffect(() => {
    if (!ticket.estimatedReadyAt) return;
    const id = setInterval(() => setTickNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [ticket.estimatedReadyAt]);
  const callBuzzer = useCallBuzzer(branchId);
  const remainingLabel = (() => {
    if (!ticket.estimatedReadyAt) return null;
    const diff = new Date(ticket.estimatedReadyAt).getTime() - tickNow;
    if (diff <= 0) return "00:00";
    const s = Math.ceil(diff / 1000);
    return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  })();

  return (
    <Card
      className={cn(
        "flex shrink-0 flex-col gap-3 p-4",
        (isLate || ticket.isPriority) && "border-warning/50 ring-1 ring-warning/30",
        isFresh && "border-primary ring-2 ring-primary/40 motion-safe:animate-pulse",
      )}
    >
      <StatusNote note={note} onClear={clearNote} />
      <ContactDetailsDialog
        open={detailsOpen}
        onOpenChange={setDetailsOpen}
        title={`Order #${ticket.order.orderNumber}`}
        name={customerDisplayName(ticket.order)}
        subtitle={ticket.order.table ? `Table ${ticket.order.table.number}` : ticket.order.type}
        phone={customerPhone(ticket.order)}
        waMessage={`Hi ${customerDisplayName(ticket.order) ?? ""}, this is regarding your order #${ticket.order.orderNumber}.`}
      />
      <button
        type="button"
        onClick={() => setDetailsOpen(true)}
        className="flex items-center justify-between rounded-md text-left transition hover:opacity-80"
        title="View customer details"
      >
        <div>
          <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
            #{ticket.order.orderNumber}
            {ticket.isPriority && <Star className="h-3.5 w-3.5 fill-warning text-warning" />}
            {ticket.order.channel === "ONLINE" && (
              <Globe className="h-3.5 w-3.5 text-muted-foreground" aria-label="Online / Self-order" />
            )}
            {ticket.order.status === "PAID" ? (
              <span className="rounded bg-success/15 px-1.5 py-0.5 text-[10px] font-medium text-success">
                Paid
              </span>
            ) : ticket.order.payIntent === "CASH" ? (
              <span className="rounded bg-warning/15 px-1.5 py-0.5 text-[10px] font-medium text-warning">
                Pay Cash
              </span>
            ) : null}
          </p>
          <p className="text-xs text-muted-foreground">
            {ticket.order.table ? `Table ${ticket.order.table.number}` : ticket.order.type.replaceAll("_", " ")}
            {ticket.station && ` · ${ticket.station.name}`}
            {customerDisplayName(ticket.order) && ` · ${customerDisplayName(ticket.order)}`}
            {customerPhone(ticket.order) && ` (${customerPhone(ticket.order)})`}
          </p>
        </div>
        <div
          className={cn(
            "flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium tabular-nums",
            isLate ? "bg-warning/15 text-warning" : "bg-secondary text-muted-foreground",
          )}
        >
          <Timer className="h-3 w-3" />
          {elapsed}m
        </div>
      </button>

      {ticket.savedOnPhone && (
        <p className="flex items-center gap-1.5 text-xs text-warning">
          <CloudOff className="h-3 w-3" aria-hidden /> Saved on this phone - will be sent when the connection is back
        </p>
      )}

      {ticket.order.notes && (
        <p className="flex items-start gap-1 rounded-lg bg-warning/10 px-2 py-1.5 text-xs text-warning">
          <Flame className="mt-0.5 h-3 w-3 shrink-0" /> {ticket.order.notes}
        </p>
      )}

      <div className="flex flex-col gap-2 border-t border-border pt-3">
        {ticket.items.map((item) => (
          <div key={item.id} className="text-sm">
            <p className="font-medium text-foreground">
              {item.orderItem.quantity}× {item.orderItem.nameSnapshot}
            </p>
            {item.orderItem.modifiers.length > 0 && (
              <p className="text-xs text-muted-foreground">
                {item.orderItem.modifiers.map((m) => m.nameSnapshot).join(", ")}
              </p>
            )}
            {item.orderItem.kitchenNote && (
              <p className="flex items-center gap-1 text-xs text-warning">
                <Flame className="h-3 w-3" /> {item.orderItem.kitchenNote}
              </p>
            )}
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-2">
        {ticket.status === "READY" && ticket.order.table && (
          <Button
            size="sm"
            variant="outline"
            disabled={callBuzzer.isPending}
            onClick={() =>
              callBuzzer.mutate(
                { orderId: ticket.orderId },
                {
                  onSuccess: (r) =>
                    r.call.state === "FAILED"
                      ? toast.error(`The buzzer could not be reached (${r.call.error ?? "no answer"}). Call the guest by name.`)
                      : r.deviceOnline === false
                        ? toast.error("The buzzer looks offline. The call is queued; call the guest by name too.")
                        : toast.success(r.duplicate ? "Already paging this table" : `Paging table ${ticket.order.table?.number}`),
                  onError: (e) => toast.error(e instanceof Error ? e.message : "Could not page the table"),
                },
              )
            }
          >
            Call buzzer
          </Button>
        )}
        {ticket.status === "READY" ? (
          <div className="rounded-lg border border-success/40 bg-success/10 px-3 py-2 text-center text-xs font-semibold text-success">
            Ready — Waiter notified to mark served
          </div>
        ) : nextStatus ? (
          <Button
            className="h-12 w-full text-base"
            disabled={updateStatus.isPending}
            onClick={() =>
              updateStatus.mutate(
                { id: ticket.id, status: nextStatus },
                {
                  onError: (err) =>
                    toast.error(
                      err instanceof ApiError
                        ? err.message
                        : "Could not update the ticket. Check the connection and try again.",
                    ),
                  onSuccess: (res) => {
                    if (res === null) toast.success("Saved on this phone - it will be sent when the connection is back");
                  },
                },
              )
            }
          >
            {updateStatus.isPending ? "Updating…" : STATUS_LABEL[ticket.status]}
          </Button>
        ) : null}
        {(ticket.status === "NEW" || ticket.status === "ACCEPTED" || ticket.status === "PREPARING") && (
          <div className="flex flex-col gap-1.5 rounded-lg border border-border bg-secondary/40 p-2.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1 font-medium text-foreground">
                <Timer className="h-3.5 w-3.5 text-primary" />
                Prep Timer (optional)
              </span>
              {remainingLabel ? (
                <span className="rounded bg-primary/15 px-1.5 py-0.5 font-semibold tabular-nums text-primary">
                  {remainingLabel}
                </span>
              ) : (
                <span className="text-[11px] text-muted-foreground">Not set</span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {[10, 15, 20, 30].map((m) => (
                <button
                  key={m}
                  type="button"
                  disabled={setPrepTimer.isPending}
                  onClick={() => {
                    setCustomMins(String(m));
                    setPrepTimer.mutate(
                      { id: ticket.id, prepMinutes: m },
                      {
                        onSuccess: () => toast.success(`Prep timer set to ${m} min`),
                        onError: (err) =>
                          toast.error(err instanceof ApiError ? err.message : "Could not update timer"),
                      },
                    );
                  }}
                  className={cn(
                    "rounded-md border px-2 py-1 text-[11px] font-medium tabular-nums transition-colors",
                    ticket.prepMinutes === m
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-background text-foreground hover:bg-secondary",
                  )}
                >
                  {m}m
                </button>
              ))}
              <Input
                type="number"
                min="1"
                max="180"
                placeholder="Min"
                aria-label="Custom prep minutes"
                value={customMins}
                onChange={(e) => setCustomMins(e.target.value)}
                className="h-7 w-14 px-1.5 text-center text-xs tabular-nums"
              />
              <Button
                type="button"
                size="xs"
                variant="outline"
                disabled={setPrepTimer.isPending || !customMins.trim()}
                onClick={() => {
                  const val = Math.max(1, Math.min(180, Math.round(Number(customMins) || 15)));
                  setCustomMins(String(val));
                  setPrepTimer.mutate(
                    { id: ticket.id, prepMinutes: val },
                    {
                      onSuccess: () => toast.success(`Prep timer saved (${val}m)`),
                      onError: (err) =>
                        toast.error(err instanceof ApiError ? err.message : "Could not update timer"),
                    },
                  );
                }}
              >
                Save
              </Button>
              {ticket.estimatedReadyAt && (
                <Button
                  type="button"
                  size="xs"
                  variant="ghost"
                  disabled={setPrepTimer.isPending}
                  onClick={() => {
                    setCustomMins("");
                    setPrepTimer.mutate(
                      { id: ticket.id, prepMinutes: 0 },
                      {
                        onSuccess: () => toast.success("Prep timer cleared"),
                      },
                    );
                  }}
                >
                  Clear
                </Button>
              )}
            </div>
          </div>
        )}
        <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="icon"
          className="h-12 w-12 shrink-0"
          title={ticket.isPriority ? "Unmark priority" : "Mark priority"}
          aria-label={ticket.isPriority ? "Unmark priority" : "Mark priority"}
          disabled={setPriority.isPending}
          onClick={() =>
            setPriority.mutate({ id: ticket.id, isPriority: !ticket.isPriority })
          }
        >
          <Star className={cn("h-5 w-5", ticket.isPriority && "fill-warning text-warning")} />
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="h-12 w-12 shrink-0"
          title={ticket.printedCount > 0 ? "Reprint ticket (marked REPRINT)" : "Print ticket"}
          aria-label={ticket.printedCount > 0 ? "Reprint ticket" : "Print ticket"}
          disabled={reprint.isPending}
          onClick={() =>
            reprint.mutate(
              { id: ticket.id, reprint: ticket.printedCount > 0 },
              {
                onSuccess: () =>
                  toast.success(
                    ticket.printedCount > 0 ? "Reprint sent to the kitchen printer" : "Ticket sent to the kitchen printer",
                  ),
                onError: (err) =>
                  toast.error(
                    err instanceof ApiError ? err.message : "Could not reach the server - printing needs the connection",
                  ),
              },
            )
          }
        >
          <Printer className="h-5 w-5" />
        </Button>
        </div>
      </div>
    </Card>
  );
}
