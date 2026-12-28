"use client";

import type { KotStatusDto } from "@urbanbite/types";
import { useEffect, useSyncExternalStore } from "react";
import { CloudOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { flushOutbox, outbox } from "@/lib/outbox";
import { isNativeApp } from "@/lib/native";
import { BranchNotice } from "@/components/layout/branch-notice";
import { PerformanceWidget } from "@/components/kds/performance-widget";
import { IncomingOrderCard } from "@/components/kds/incoming-order-card";
import { LiveStatus } from "@/components/kds/live-status";
import { TicketCard } from "@/components/kds/ticket-card";
import { QueryError } from "@/components/ui/query-error";
import { Skeleton } from "@/components/ui/skeleton";
import { hasPermission, useCurrentUser } from "@/hooks/use-auth";
import { useBranch } from "@/hooks/use-branch";
import { useKdsSound } from "@/hooks/use-kds-sound";
import { useKdsIncoming, useKdsStations, useKdsTickets, useKdsTicketsWithPending, type KotTicket } from "@/hooks/use-kds";
import { useKdsStationPreference } from "@/hooks/use-kds-station";
import { installAudioUnlock } from "@/lib/audio-unlock";
import { resolveStation } from "@/lib/kds-station";
import { cn } from "@/lib/utils";

const COLUMNS: { key: string; statuses: KotStatusDto[]; label: string }[] = [
  { key: "NEW", statuses: ["NEW", "ACCEPTED"], label: "New Orders" },
  { key: "PREPARING", statuses: ["PREPARING"], label: "Preparing" },
  { key: "READY", statuses: ["READY"], label: "Ready for Waiter" },
];

export default function KdsPage() {
  const { branchId } = useBranch();
  const { data: me } = useCurrentUser();
  const canAnswer = hasPermission(me?.user, "orders.accept");
  const { data: stations, isError: stationsFailed } = useKdsStations(branchId);
  // The station is a per-device choice (each kitchen screen shows its own), so
  // it is remembered in this browser per branch - see lib/kds-station.ts.
  const pref = useKdsStationPreference(branchId);
  const { active: activeStation, stale, ready } = resolveStation(pref.saved, stations, stationsFailed);
  const canFetch = pref.ready && ready;
  const tickets = useKdsTickets(branchId, activeStation, canFetch);
  const incoming = useKdsIncoming(branchId, canAnswer);
  useKdsSound(branchId);
  useEffect(() => installAudioUnlock(), []);
  useEffect(() => {
    if (stale) pref.choose("");
  }, [stale, pref]);

  const shown = useKdsTicketsWithPending(tickets.data);
  const waiting = useSyncExternalStore(outbox.subscribe, outbox.count, () => 0);
  const refused = useSyncExternalStore(outbox.subscribe, () => outbox.refused().join("\n"), () => "");
  // Fetching failed but an earlier copy is on screen: say how old it is.
  const showingSaved = tickets.isError && !!tickets.data;
  const byStatuses = (statuses: KotStatusDto[]): KotTicket[] =>
    shown.filter((t) => statuses.includes(t.status));
  const pendingOrders = incoming.data ?? [];

  return (
    <div className="flex h-[calc(100dvh-9rem)] flex-col gap-3 overflow-hidden lg:h-[calc(100dvh-7.5rem)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-[28px]">
            Kitchen Display
          </h1>
          <p className="text-xs text-muted-foreground">
            Live kitchen order tickets ({shown.length} active)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {stations && stations.length > 1 && (
            <div role="group" aria-label="Station" className="flex flex-wrap gap-1.5">
              {[{ id: "", name: "All stations" }, ...stations].map((s) => (
                <button
                  key={s.id || "all"}
                  type="button"
                  aria-pressed={s.id === activeStation}
                  onClick={() => pref.choose(s.id)}
                  className={cn(
                    "h-9 rounded-full border px-3.5 text-xs font-medium transition-colors",
                    s.id === activeStation
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border text-muted-foreground hover:bg-secondary",
                  )}
                >
                  {s.name}
                </button>
              ))}
            </div>
          )}
          <LiveStatus />
        </div>
      </div>

      {pref.saveFailed && (
        <p role="alert" className="text-xs text-destructive">
          This browser blocked saving the choice, so it will reset when the page reloads.
        </p>
      )}

      <BranchNotice />

      {isNativeApp() && (showingSaved || waiting > 0) && (
        <div role="status" className="flex flex-wrap items-center gap-2 rounded-lg bg-warning/10 px-3 py-2 text-sm text-warning">
          <CloudOff className="h-4 w-4 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1">
            {showingSaved
              ? `No connection. Showing tickets from ${new Date(tickets.dataUpdatedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit", hour12: true })}. You can keep moving tickets along; printing needs the connection.`
              : "Sending saved changes…"}
            {waiting > 0 ? ` ${waiting} change${waiting === 1 ? "" : "s"} saved on this phone.` : ""}
          </span>
          <Button
            type="button"
            variant="outline"
            className="h-9"
            onClick={() => void flushOutbox().then(() => tickets.refetch())}
          >
            Send now
          </Button>
        </div>
      )}
      {refused && (
        <div role="alert" className="flex items-start gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
          <span className="min-w-0 flex-1 whitespace-pre-line">
            The server did not accept {refused.split("\n").length === 1 ? "a saved change" : "some saved changes"}:{"\n"}
            {refused}
          </span>
          <Button type="button" variant="outline" className="h-9" onClick={() => outbox.clearRefused()}>
            Dismiss
          </Button>
        </div>
      )}

      {pendingOrders.length > 0 && (
        <section aria-label="Incoming orders" className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold text-foreground">
            Incoming - needs a decision{" "}
            <span className="ml-1 rounded-full bg-destructive px-2 py-0.5 text-xs text-white">{pendingOrders.length}</span>
          </h2>
          <div className="flex gap-3 overflow-x-auto pb-2">
            {pendingOrders.map((order) => (
              <IncomingOrderCard key={order.id} order={order} branchId={branchId} />
            ))}
          </div>
        </section>
      )}
      {canAnswer && incoming.isError && (
        <p role="alert" className="text-xs text-destructive">
          Could not check for incoming orders. They will show here once the connection is back.
        </p>
      )}

      <PerformanceWidget branchId={branchId} />

      {tickets.isError && !tickets.data ? (
        <QueryError
          error={tickets.error}
          what="the kitchen tickets"
          onRetry={() => void tickets.refetch()}
          retrying={tickets.isFetching}
        />
      ) : (
        <div className="flex min-h-0 flex-1 snap-x snap-mandatory gap-3 overflow-x-auto sm:grid sm:snap-none sm:grid-cols-3 sm:gap-4 sm:overflow-hidden">
          {COLUMNS.map((col) => {
            const list = byStatuses(col.statuses);
            return (
            <div key={col.key} className="flex min-h-0 w-[85%] shrink-0 snap-center flex-col gap-3 overflow-hidden rounded-2xl bg-secondary/40 p-3 sm:w-auto sm:shrink">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-sm font-semibold text-foreground">{col.label}</h2>
                <span className="text-xs font-medium text-muted-foreground">
                  {list.length}
                </span>
              </div>
              <div className="flex flex-1 flex-col gap-3 overflow-y-auto pb-2">
                {(tickets.isLoading || !canFetch) &&
                  Array.from({ length: 2 }).map((_, i) => (
                    <Skeleton key={i} className="h-32 rounded-2xl" />
                  ))}
                {list.map((ticket) => (
                  <TicketCard key={ticket.id} ticket={ticket} branchId={branchId} />
                ))}
                {canFetch && !tickets.isLoading && list.length === 0 && (
                  <p className="py-6 text-center text-xs text-muted-foreground">No tickets</p>
                )}
              </div>
            </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
