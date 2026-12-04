"use client";

import * as React from "react";
import { Popover } from "@base-ui/react/popover";
import { CalendarIcon, ChevronLeft, ChevronRight, X } from "lucide-react";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"] as const;
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

function parseYmd(value?: string | null): Date | null {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const d = new Date(year, month, day);
  if (
    d.getFullYear() !== year ||
    d.getMonth() !== month ||
    d.getDate() !== day
  ) {
    return null;
  }
  return d;
}

function formatYmd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDisplay(date: Date): string {
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function todayYmd(): string {
  return formatYmd(new Date());
}

export interface DatePickerProps {
  id?: string;
  name?: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  onChange?: (event: { target: { value: string; name?: string } }) => void;
  placeholder?: string;
  min?: string;
  max?: string;
  disabled?: boolean;
  required?: boolean;
  allowClear?: boolean;
  className?: string;
  "aria-label"?: string;
}

export function DatePicker({
  id,
  name,
  value,
  defaultValue,
  onValueChange,
  onChange,
  placeholder = "Select date",
  min,
  max,
  disabled = false,
  required = false,
  allowClear = !required,
  className,
  "aria-label": ariaLabel,
}: DatePickerProps) {
  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = React.useState(defaultValue ?? "");
  const currentValue = isControlled ? value : internalValue;
  const selectedDate = React.useMemo(() => parseYmd(currentValue), [currentValue]);

  const [open, setOpen] = React.useState(false);
  const [viewDate, setViewDate] = React.useState<Date>(() => {
    return selectedDate ?? new Date();
  });

  // Sync calendar month when opening or when controlled value changes
  React.useEffect(() => {
    if (open) {
      setViewDate(selectedDate ?? new Date());
    }
  }, [open, selectedDate]);

  const commit = React.useCallback(
    (next: string) => {
      if (!isControlled) {
        setInternalValue(next);
      }
      onValueChange?.(next);
      onChange?.({ target: { value: next, name } });
    },
    [isControlled, name, onChange, onValueChange],
  );

  const viewYear = viewDate.getFullYear();
  const viewMonth = viewDate.getMonth();

  const days = React.useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const startOffset = firstOfMonth.getDay();
    const gridStart = new Date(viewYear, viewMonth, 1 - startOffset);
    const cells: { date: Date; ymd: string; inMonth: boolean }[] = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(
        gridStart.getFullYear(),
        gridStart.getMonth(),
        gridStart.getDate() + i,
      );
      cells.push({
        date: d,
        ymd: formatYmd(d),
        inMonth: d.getMonth() === viewMonth,
      });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const todayStr = todayYmd();

  const isDisabledDay = (ymd: string) => {
    if (min && ymd < min) return true;
    if (max && ymd > max) return true;
    return false;
  };

  const yearOptions = React.useMemo(() => {
    const currentYear = new Date().getFullYear();
    const minYear = min ? Number(min.slice(0, 4)) : currentYear - 10;
    const maxYear = max ? Number(max.slice(0, 4)) : currentYear + 5;
    const start = Math.min(minYear, viewYear);
    const end = Math.max(maxYear, viewYear);
    const list: number[] = [];
    for (let y = start; y <= end; y++) list.push(y);
    return list;
  }, [min, max, viewYear]);

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <div className={cn("relative inline-flex items-center", className)}>
        <Popover.Trigger
          id={id}
          type="button"
          disabled={disabled}
          aria-label={ariaLabel}
          className={cn(
            "flex h-8 w-full min-w-[140px] items-center justify-between gap-2 rounded-lg border border-input bg-transparent px-2.5 text-left text-sm transition-colors outline-none select-none",
            "hover:bg-muted/40 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
            "disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50",
            "dark:bg-input/30 dark:hover:bg-input/50",
            allowClear && currentValue ? "pr-14" : "pr-8",
            !selectedDate && "text-muted-foreground",
          )}
        >
          <span className="truncate">
            {selectedDate ? formatDisplay(selectedDate) : placeholder}
          </span>
        </Popover.Trigger>

        {allowClear && currentValue && !disabled ? (
          <button
            type="button"
            tabIndex={-1}
            aria-label="Clear date"
            onClick={(e) => {
              e.stopPropagation();
              commit("");
            }}
            className="absolute right-7 flex size-5 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="size-3.5" />
          </button>
        ) : null}

        <CalendarIcon className="pointer-events-none absolute right-2.5 size-4 text-muted-foreground" />
      </div>

      <Popover.Portal>
        <Popover.Positioner sideOffset={6} align="start" className="z-50">
          <Popover.Popup
            className={cn(
              "w-[280px] rounded-xl border border-border bg-popover p-3 text-popover-foreground shadow-lg ring-1 ring-foreground/5 outline-none",
              "data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95",
              "data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95",
            )}
          >
            {/* Header: Month / Year + Prev / Next */}
            <div className="mb-2.5 flex items-center justify-between gap-1">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() =>
                  setViewDate(new Date(viewYear, viewMonth - 1, 1))
                }
                className="flex size-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <ChevronLeft className="size-4" />
              </button>

              <div className="flex items-center gap-1">
                <select
                  aria-label="Month"
                  value={viewMonth}
                  onChange={(e) =>
                    setViewDate(new Date(viewYear, Number(e.target.value), 1))
                  }
                  className="cursor-pointer rounded-md bg-transparent px-1.5 py-0.5 text-sm font-semibold text-foreground outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {MONTHS.map((label, idx) => (
                    <option key={label} value={idx} className="bg-popover text-popover-foreground">
                      {label}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Year"
                  value={viewYear}
                  onChange={(e) =>
                    setViewDate(new Date(Number(e.target.value), viewMonth, 1))
                  }
                  className="cursor-pointer rounded-md bg-transparent px-1.5 py-0.5 text-sm font-semibold text-foreground outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {yearOptions.map((y) => (
                    <option key={y} value={y} className="bg-popover text-popover-foreground">
                      {y}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                aria-label="Next month"
                onClick={() =>
                  setViewDate(new Date(viewYear, viewMonth + 1, 1))
                }
                className="flex size-7 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <ChevronRight className="size-4" />
              </button>
            </div>

            {/* Weekday header */}
            <div className="mb-1 grid grid-cols-7 text-center">
              {WEEKDAYS.map((day) => (
                <span
                  key={day}
                  className="py-1 text-[11px] font-medium text-muted-foreground"
                >
                  {day}
                </span>
              ))}
            </div>

            {/* Days grid */}
            <div className="grid grid-cols-7 gap-0.5">
              {days.map(({ date, ymd, inMonth }) => {
                const isSelected = currentValue === ymd;
                const isToday = todayStr === ymd;
                const dayDisabled = isDisabledDay(ymd);
                return (
                  <button
                    key={ymd}
                    type="button"
                    disabled={dayDisabled}
                    onClick={() => {
                      commit(ymd);
                      setOpen(false);
                    }}
                    className={cn(
                      "flex h-8 w-full items-center justify-center rounded-lg text-xs transition-colors outline-none",
                      "focus-visible:ring-2 focus-visible:ring-ring",
                      dayDisabled && "pointer-events-none opacity-35",
                      !isSelected &&
                        !inMonth &&
                        "text-muted-foreground/45 hover:bg-muted/60 hover:text-muted-foreground",
                      !isSelected &&
                        inMonth &&
                        "text-foreground hover:bg-muted",
                      isToday &&
                        !isSelected &&
                        "border border-primary/40 font-semibold text-primary",
                      isSelected &&
                        "bg-primary font-semibold text-primary-foreground shadow-xs",
                    )}
                  >
                    {date.getDate()}
                  </button>
                );
              })}
            </div>

            {/* Footer */}
            <div className="mt-2.5 flex items-center justify-between border-t border-border/70 pt-2">
              {allowClear ? (
                <button
                  type="button"
                  onClick={() => {
                    commit("");
                    setOpen(false);
                  }}
                  className="rounded-md px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  Clear
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                disabled={isDisabledDay(todayStr)}
                onClick={() => {
                  commit(todayStr);
                  setOpen(false);
                }}
                className="rounded-md px-2 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary/10 disabled:pointer-events-none disabled:opacity-40"
              >
                Today
              </button>
            </div>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
