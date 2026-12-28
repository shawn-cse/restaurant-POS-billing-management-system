"use client";

import { Download } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DatePicker } from "@/components/ui/date-picker";
import { Skeleton } from "@/components/ui/skeleton";
import { formatTime12Label } from "@/components/ui/time-picker";
import { hasPermission, useCurrentUser } from "@/hooks/use-auth";
import { useAttendance, useClock, useMyShift } from "@/hooks/use-attendance";
import { useBranch } from "@/hooks/use-branch";
import { useHrActions, useMyLeave, useWeeklySchedule } from "@/hooks/use-hr";
import { toast } from "@/lib/toast";
import { ApiError } from "@/lib/api";

const DAY_SHORT: Record<number, string> = { 0: "Sun", 1: "Mon", 2: "Tue", 3: "Wed", 4: "Thu", 5: "Fri", 6: "Sat" };

const time = (iso: string) =>
  new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit", hour12: true });

function duration(from: string, to: string | null) {
  const mins = Math.max(0, Math.round(((to ? new Date(to) : new Date()).getTime() - new Date(from).getTime()) / 60000));
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
}

function LeaveRequestCard({ branchId }: { branchId: string | null }) {
  const { data: mine } = useMyLeave();
  const { requestLeave } = useHrActions(branchId);
  const today = new Date().toISOString().slice(0, 10);
  const [f, setF] = useState({ type: "ANNUAL", startDate: today, endDate: today, reason: "" });
  return (
    <Card className="flex flex-col gap-3 p-5">
      <p className="text-sm font-medium text-foreground">Request leave</p>
      <div className="flex flex-wrap gap-2">
        <select
          aria-label="Leave type"
          value={f.type}
          onChange={(e) => setF({ ...f, type: e.target.value })}
          className="rounded-lg border border-border bg-background px-2 py-1.5 text-sm"
        >
          <option value="ANNUAL">Annual</option>
          <option value="SICK">Sick</option>
          <option value="UNPAID">Unpaid</option>
          <option value="OTHER">Other</option>
        </select>
        <DatePicker value={f.startDate} onValueChange={(v) => setF({ ...f, startDate: v })} className="w-40" />
        <DatePicker value={f.endDate} onValueChange={(v) => setF({ ...f, endDate: v })} className="w-40" />
        <input placeholder="Reason (optional)" value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} className="min-w-40 flex-1 rounded-lg border border-border bg-background px-2 py-1.5 text-sm" />
        <Button
          size="sm"
          disabled={!branchId || requestLeave.isPending}
          onClick={() =>
            requestLeave.mutate(
              { ...f, reason: f.reason || undefined },
              {
                onSuccess: () => toast.success("Leave requested"),
                onError: (e) => toast.error(e instanceof ApiError ? e.message : "Could not request leave"),
              },
            )
          }
        >
          Request
        </Button>
      </div>
      {mine && mine.length > 0 && (
        <ul className="flex flex-col gap-1 text-xs text-muted-foreground">
          {mine.slice(0, 5).map((l) => (
            <li key={l.id}>
              {l.startDate.slice(0, 10)} → {l.endDate.slice(0, 10)} · {l.type.toLowerCase()} · {l.status.toLowerCase()}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export default function AttendancePage() {
  const { branchId } = useBranch();
  const { data: me } = useCurrentUser();
  const canManage = hasPermission(me?.user, "attendance.manage");
  const { data: shift, isLoading: shiftLoading } = useMyShift();
  const { clockIn, clockOut } = useClock(branchId);
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const { data: records, isLoading } = useAttendance(branchId, date, canManage);
  const { data: weekly } = useWeeklySchedule(branchId);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[32px] font-semibold tracking-tight text-foreground">Attendance</h1>
          <p className="text-sm text-muted-foreground">
            {weekly
              ? `Office Hours: ${formatTime12Label(weekly.officeStartTime)} – ${formatTime12Label(weekly.officeEndTime)} (${weekly.workDays.map((d) => DAY_SHORT[d]).join(", ")})`
              : "Clock in and out during office hours"}
          </p>
        </div>
        {canManage && (
          <Link
            href="/team?tab=schedule"
            className="inline-flex h-9 items-center rounded-lg border border-border px-3 text-xs font-medium text-foreground hover:bg-secondary"
          >
            Configure Office Schedule
          </Link>
        )}
      </div>

      <Card className="flex items-center justify-between gap-4 p-5">
        {shiftLoading ? (
          <Skeleton className="h-10 w-48" />
        ) : shift ? (
          <>
            <div>
              <p className="text-sm font-medium text-foreground">On shift since {time(shift.clockInAt)}</p>
              <p className="text-xs text-muted-foreground">{duration(shift.clockInAt, null)} so far</p>
            </div>
            <Button variant="outline" disabled={clockOut.isPending} onClick={() => clockOut.mutate()}>
              Clock out
            </Button>
          </>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">You are not clocked in.</p>
            <Button disabled={!branchId || clockIn.isPending} onClick={() => clockIn.mutate()}>
              Clock in
            </Button>
          </>
        )}
      </Card>

      <LeaveRequestCard branchId={branchId} />

      {canManage && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <DatePicker
                value={date}
                onValueChange={setDate}
                aria-label="Date"
                className="w-44"
              />
              <span className="text-xs text-muted-foreground">
                Showing {records?.length ?? 0} staff log{(records?.length ?? 0) === 1 ? "" : "s"}
              </span>
            </div>
            {records && records.length > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  const rows = [
                    ["Staff Member", "Date", "Office Window", "Clock In", "Clock Out", "Status", "Worked Hours", "Note"],
                    ...records.map((r) => [
                      r.user.name,
                      date,
                      `${formatTime12Label(r.officeStartTime ?? weekly?.officeStartTime ?? "10:00")} - ${formatTime12Label(r.officeEndTime ?? weekly?.officeEndTime ?? "22:00")}`,
                      time(r.clockInAt),
                      r.clockOutAt ? time(r.clockOutAt) : "On shift",
                      r.punctuality === "LATE" ? `Late ${r.lateMinutes ?? 0}m` : r.punctuality === "OFF_DAY" ? "Off-day" : "On Time",
                      duration(r.clockInAt, r.clockOutAt),
                      r.note ?? "",
                    ]),
                  ];
                  const csv = rows
                    .map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
                    .join("\n");
                  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = `attendance-${date}.csv`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
              >
                <Download className="mr-1.5 h-3.5 w-3.5" />
                Export Sheet (CSV)
              </Button>
            )}
          </div>

          <Card className="overflow-hidden border border-border">
            {isLoading ? (
              <div className="p-4">
                <Skeleton className="h-24 rounded-lg" />
              </div>
            ) : records && records.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="bg-muted/60 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    <tr className="border-b border-border">
                      <th className="border-r border-border px-3 py-2.5 text-center w-10">#</th>
                      <th className="border-r border-border px-3 py-2.5">Staff Member</th>
                      <th className="border-r border-border px-3 py-2.5">Date</th>
                      <th className="border-r border-border px-3 py-2.5">Office Window</th>
                      <th className="border-r border-border px-3 py-2.5">Clock In</th>
                      <th className="border-r border-border px-3 py-2.5">Clock Out</th>
                      <th className="border-r border-border px-3 py-2.5">Punctuality</th>
                      <th className="border-r border-border px-3 py-2.5">Hours</th>
                      <th className="px-3 py-2.5">Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {records.map((r, idx) => (
                      <tr key={r.id} className="hover:bg-secondary/35">
                        <td className="border-r border-border px-3 py-2 text-center tabular-nums text-muted-foreground">
                          {idx + 1}
                        </td>
                        <td className="border-r border-border px-3 py-2 font-medium text-foreground whitespace-nowrap">
                          {r.user.name}
                        </td>
                        <td className="border-r border-border px-3 py-2 tabular-nums text-muted-foreground whitespace-nowrap">
                          {date}
                        </td>
                        <td className="border-r border-border px-3 py-2 tabular-nums text-muted-foreground whitespace-nowrap">
                          {formatTime12Label(r.officeStartTime ?? weekly?.officeStartTime ?? "10:00")} –{" "}
                          {formatTime12Label(r.officeEndTime ?? weekly?.officeEndTime ?? "22:00")}
                        </td>
                        <td className="border-r border-border px-3 py-2 tabular-nums font-medium text-foreground whitespace-nowrap">
                          {time(r.clockInAt)}
                        </td>
                        <td className="border-r border-border px-3 py-2 tabular-nums text-muted-foreground whitespace-nowrap">
                          {r.clockOutAt ? time(r.clockOutAt) : "On shift"}
                        </td>
                        <td className="border-r border-border px-3 py-2 whitespace-nowrap">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${
                              r.punctuality === "LATE"
                                ? "bg-warning/15 text-warning"
                                : r.punctuality === "OFF_DAY"
                                  ? "bg-secondary text-muted-foreground"
                                  : "bg-success/15 text-success"
                            }`}
                          >
                            {r.punctuality === "LATE"
                              ? `Late ${r.lateMinutes ?? 0}m`
                              : r.punctuality === "OFF_DAY"
                                ? "Off-day"
                                : "On Time"}
                          </span>
                        </td>
                        <td className="border-r border-border px-3 py-2 tabular-nums font-medium whitespace-nowrap">
                          {duration(r.clockInAt, r.clockOutAt)}
                        </td>
                        <td className="px-3 py-2 text-muted-foreground max-w-[220px] truncate" title={r.note ?? ""}>
                          {r.note ?? "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="p-6 text-center text-sm text-muted-foreground">No attendance records for this day.</p>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
