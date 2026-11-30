"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Calendar, ChevronLeft, ChevronRight, Clock, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function toLocalInputValue(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function parseLocalValue(value: string): Date | null {
  if (!value) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!m) {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]));
  return Number.isNaN(d.getTime()) ? null : d;
}

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function formatScheduledLabel(d: Date): string {
  const now = new Date();
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const timeStr = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  if (sameDay(d, now)) return `Today, ${timeStr}`;
  if (sameDay(d, tomorrow)) return `Tomorrow, ${timeStr}`;
  const dateStr = d.toLocaleDateString([], { month: "short", day: "numeric" });
  return `${dateStr}, ${timeStr}`;
}

function defaultFutureTime(): Date {
  const d = new Date(Date.now() + 30 * 60_000);
  const mins = Math.ceil(d.getMinutes() / 5) * 5;
  d.setMinutes(mins, 0, 0);
  return d;
}

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"] as const;
const QUICK_OFFSETS = [
  { label: "+15m", minutes: 15 },
  { label: "+30m", minutes: 30 },
  { label: "+1h", minutes: 60 },
  { label: "+2h", minutes: 120 },
] as const;

export function SchedulePicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  const selectedDate = useMemo(() => parseLocalValue(value), [value]);
  const [viewMonth, setViewMonth] = useState<Date>(() => {
    const base = selectedDate ?? new Date();
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });

  useEffect(() => {
    if (!open) return;
    const base = selectedDate ?? new Date();
    setViewMonth(new Date(base.getFullYear(), base.getMonth(), 1));
  }, [open, selectedDate]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const today = new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());

  const calendarDays = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: (Date | null)[] = [];
    for (let i = 0; i < firstWeekday; i++) cells.push(null);
    for (let day = 1; day <= daysInMonth; day++) {
      cells.push(new Date(year, month, day));
    }
    return cells;
  }, [viewMonth]);

  const activeDate = selectedDate ?? defaultFutureTime();
  const hours24 = activeDate.getHours();
  const isPm = hours24 >= 12;
  const hour12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const minute = activeDate.getMinutes();

  const commitDate = (d: Date) => {
    onChange(toLocalInputValue(d));
  };

  const handleDaySelect = (day: Date) => {
    const base = selectedDate ?? defaultFutureTime();
    const next = new Date(day.getFullYear(), day.getMonth(), day.getDate(), base.getHours(), base.getMinutes());
    commitDate(next);
  };

  const handleTimeUpdate = (nextHour12: number, nextMinute: number, nextIsPm: boolean) => {
    const base = selectedDate ?? defaultFutureTime();
    let h24 = nextHour12 % 12;
    if (nextIsPm) h24 += 12;
    const next = new Date(base.getFullYear(), base.getMonth(), base.getDate(), h24, nextMinute);
    commitDate(next);
  };

  const handleQuickOffset = (minutes: number) => {
    const next = new Date(Date.now() + minutes * 60_000);
    commitDate(next);
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="mb-1 text-xs text-muted-foreground">Schedule for later (optional)</div>

      <div className="relative flex items-center">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-haspopup="dialog"
          className={cn(
            "flex h-9 w-full items-center justify-between gap-2 rounded-lg border border-input bg-transparent px-3 text-left text-sm transition-colors outline-none hover:bg-muted/40 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
            selectedDate ? "pr-8 font-medium text-foreground" : "text-muted-foreground",
          )}
        >
          <span className="flex min-w-0 items-center gap-2 truncate">
            <Calendar className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <span className="truncate">
              {selectedDate ? formatScheduledLabel(selectedDate) : "Send now (tap to schedule)"}
            </span>
          </span>
        </button>

        {selectedDate && (
          <button
            type="button"
            aria-label="Clear scheduled time"
            onClick={(e) => {
              e.stopPropagation();
              onChange("");
              setOpen(false);
            }}
            className="absolute right-2 flex h-5 w-5 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {open && (
        <div
          role="dialog"
          aria-label="Schedule order date and time"
          className="absolute left-0 right-0 top-full z-50 mt-1.5 rounded-xl border border-border bg-popover p-3 text-popover-foreground shadow-lg"
        >
          {/* Quick time presets */}
          <div className="mb-2.5 grid grid-cols-4 gap-1.5">
            {QUICK_OFFSETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => handleQuickOffset(preset.minutes)}
                className="rounded-md border border-border bg-muted/40 py-1 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-primary/10 hover:text-primary"
              >
                {preset.label}
              </button>
            ))}
          </div>

          {/* Month navigation */}
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-semibold text-foreground">
              {viewMonth.toLocaleDateString([], { month: "long", year: "numeric" })}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() =>
                  setViewMonth((m) => new Date(m.getFullYear(), m.getMonth() - 1, 1))
                }
                className="flex h-6 w-6 items-center justify-center rounded-md border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="Next month"
                onClick={() =>
                  setViewMonth((m) => new Date(m.getFullYear(), m.getMonth() + 1, 1))
                }
                className="flex h-6 w-6 items-center justify-center rounded-md border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Weekday headers */}
          <div className="mb-1 grid grid-cols-7 text-center text-[11px] font-medium text-muted-foreground">
            {WEEKDAYS.map((day) => (
              <div key={day} className="py-0.5">
                {day}
              </div>
            ))}
          </div>

          {/* Calendar grid */}
          <div className="grid grid-cols-7 gap-0.5">
            {calendarDays.map((day, idx) => {
              if (!day) return <div key={`empty-${idx}`} className="h-7" />;
              const isPast = day < todayStart;
              const isSelected = selectedDate ? sameDay(day, selectedDate) : false;
              const isToday = sameDay(day, todayStart);
              return (
                <button
                  key={day.toISOString()}
                  type="button"
                  disabled={isPast}
                  onClick={() => handleDaySelect(day)}
                  className={cn(
                    "flex h-7 w-full items-center justify-center rounded-md text-xs tabular-nums transition-colors",
                    isPast && "cursor-not-allowed text-muted-foreground/35",
                    !isPast && !isSelected && "hover:bg-muted",
                    isToday && !isSelected && "border border-primary/40 font-semibold text-primary",
                    isSelected && "bg-primary font-semibold text-primary-foreground",
                  )}
                >
                  {day.getDate()}
                </button>
              );
            })}
          </div>

          {/* Time picker row */}
          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-border pt-2.5">
            <span className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
              <Clock className="h-3.5 w-3.5" />
              Time
            </span>
            <div className="flex items-center gap-1">
              <select
                aria-label="Hour"
                value={hour12}
                onChange={(e) => handleTimeUpdate(Number(e.target.value), minute, isPm)}
                className="h-7 rounded-md border border-input bg-background px-1.5 text-xs font-medium tabular-nums text-foreground outline-none focus:border-ring"
              >
                {Array.from({ length: 12 }, (_, i) => i + 1).map((h) => (
                  <option key={h} value={h}>
                    {pad(h)}
                  </option>
                ))}
              </select>
              <span className="text-xs font-semibold text-muted-foreground">:</span>
              <select
                aria-label="Minute"
                value={minute}
                onChange={(e) => handleTimeUpdate(hour12, Number(e.target.value), isPm)}
                className="h-7 rounded-md border border-input bg-background px-1.5 text-xs font-medium tabular-nums text-foreground outline-none focus:border-ring"
              >
                {Array.from({ length: 60 }, (_, m) => m).map((m) => (
                  <option key={m} value={m}>
                    {pad(m)}
                  </option>
                ))}
              </select>
              <div className="ml-0.5 flex overflow-hidden rounded-md border border-input">
                <button
                  type="button"
                  onClick={() => handleTimeUpdate(hour12, minute, false)}
                  className={cn(
                    "h-7 px-2 text-xs font-medium transition-colors",
                    !isPm ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:bg-muted",
                  )}
                >
                  AM
                </button>
                <button
                  type="button"
                  onClick={() => handleTimeUpdate(hour12, minute, true)}
                  className={cn(
                    "h-7 px-2 text-xs font-medium transition-colors",
                    isPm ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:bg-muted",
                  )}
                >
                  PM
                </button>
              </div>
            </div>
          </div>

          {/* Footer actions */}
          <div className="mt-2.5 flex items-center justify-between border-t border-border pt-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs text-muted-foreground"
              onClick={() => {
                onChange("");
                setOpen(false);
              }}
            >
              Clear
            </Button>
            <Button
              type="button"
              size="sm"
              className="h-7 px-3 text-xs"
              onClick={() => {
                if (!selectedDate) commitDate(defaultFutureTime());
                setOpen(false);
              }}
            >
              Done
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
