"use client";

import * as React from "react";
import { Popover } from "@base-ui/react/popover";
import { Clock } from "lucide-react";
import { cn } from "@/lib/utils";

const HOURS_12 = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const;
const MINUTE_STEPS = [
  "00",
  "05",
  "10",
  "15",
  "20",
  "25",
  "30",
  "35",
  "40",
  "45",
  "50",
  "55",
] as const;

export function parseTime24(value?: string | null): {
  hour12: number;
  minute: string;
  period: "AM" | "PM";
} {
  const match = /^(\d{1,2}):(\d{2})/.exec((value ?? "").trim());
  const rawHour = match ? Math.min(23, Math.max(0, Number(match[1]))) : 10;
  const rawMin = match ? match[2] : "00";
  const period: "AM" | "PM" = rawHour >= 12 ? "PM" : "AM";
  const hour12 = rawHour % 12 === 0 ? 12 : rawHour % 12;
  return { hour12, minute: rawMin, period };
}

export function toTime24(hour12: number, minute: string, period: "AM" | "PM"): string {
  let h24 = hour12 % 12;
  if (period === "PM") h24 += 12;
  return `${String(h24).padStart(2, "0")}:${minute}`;
}

export function formatTime12Label(value?: string | null): string {
  if (!value) return "Select time";
  const { hour12, minute, period } = parseTime24(value);
  return `${String(hour12).padStart(2, "0")}:${minute} ${period}`;
}

export interface TimePickerProps {
  id?: string;
  value?: string;
  onValueChange?: (value: string) => void;
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
}

export function TimePicker({
  id,
  value = "10:00",
  onValueChange,
  disabled = false,
  className,
  "aria-label": ariaLabel,
}: TimePickerProps) {
  const [open, setOpen] = React.useState(false);
  const { hour12, minute, period } = parseTime24(value);

  const commit = (h: number, m: string, p: "AM" | "PM") => {
    onValueChange?.(toTime24(h, m, p));
  };

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        id={id}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        className={cn(
          "flex h-10 w-full min-w-[130px] items-center justify-between gap-2 rounded-lg border border-input bg-background px-3 text-left text-sm tabular-nums transition-colors outline-none select-none",
          "hover:bg-muted/40 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
          "disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
          className,
        )}
      >
        <span className="font-medium text-foreground">{formatTime12Label(value)}</span>
        <Clock className="h-4 w-4 shrink-0 text-muted-foreground" />
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Positioner sideOffset={6} align="start" className="z-50">
          <Popover.Popup
            className={cn(
              "w-[280px] rounded-xl border border-border bg-popover p-3.5 text-popover-foreground shadow-lg ring-1 ring-foreground/5 outline-none",
              "data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95",
              "data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
            )}
          >
            {/* Current value & AM / PM toggle pills */}
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-border/70 pb-2.5">
              <span className="text-sm font-semibold tabular-nums text-foreground">
                {String(hour12).padStart(2, "0")}:{minute} {period}
              </span>
              <div className="inline-flex rounded-lg border border-border bg-muted/50 p-0.5">
                {(["AM", "PM"] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => commit(hour12, minute, p)}
                    className={cn(
                      "rounded-md px-3 py-1 text-xs font-semibold transition-colors",
                      period === p
                        ? "bg-primary text-primary-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            {/* Hours (12-hour format) */}
            <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              Hour
            </p>
            <div className="mb-3 grid grid-cols-6 gap-1">
              {HOURS_12.map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => commit(h, minute, period)}
                  className={cn(
                    "flex h-8 items-center justify-center rounded-lg text-xs font-medium tabular-nums transition-colors",
                    hour12 === h
                      ? "bg-primary font-semibold text-primary-foreground shadow-xs"
                      : "border border-transparent bg-secondary/50 text-foreground hover:bg-secondary",
                  )}
                >
                  {String(h).padStart(2, "0")}
                </button>
              ))}
            </div>

            {/* Minutes */}
            <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              Minute
            </p>
            <div className="grid grid-cols-6 gap-1">
              {MINUTE_STEPS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => commit(hour12, m, period)}
                  className={cn(
                    "flex h-8 items-center justify-center rounded-lg text-xs font-medium tabular-nums transition-colors",
                    minute === m
                      ? "bg-primary font-semibold text-primary-foreground shadow-xs"
                      : "border border-transparent bg-secondary/50 text-foreground hover:bg-secondary",
                  )}
                >
                  :{m}
                </button>
              ))}
            </div>

            <div className="mt-3 flex justify-end border-t border-border/70 pt-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-md bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground hover:opacity-90"
              >
                Done
              </button>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
