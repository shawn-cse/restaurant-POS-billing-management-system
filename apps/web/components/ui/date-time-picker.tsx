"use client";

import * as React from "react";
import { Clock } from "lucide-react";
import { DatePicker } from "@/components/ui/date-picker";
import { cn } from "@/lib/utils";

export interface DateTimePickerProps {
  id?: string;
  value: string;
  onValueChange: (value: string) => void;
  max?: string;
  className?: string;
}

const HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
const MINUTES = ["00", "15", "30", "45"];

export function DateTimePicker({
  id,
  value,
  onValueChange,
  max,
  className,
}: DateTimePickerProps) {
  const [datePart, rawTime = "12:00"] = value ? value.split("T") : ["", "12:00"];
  const [rawH = "12", rawM = "00"] = rawTime.slice(0, 5).split(":");
  const hour = HOURS.includes(rawH) ? rawH : "12";
  const minute = /^\d{2}$/.test(rawM) ? rawM : "00";
  const minuteChoices = MINUTES.includes(minute)
    ? MINUTES
    : [...MINUTES, minute].sort();

  const maxDate = max ? max.split("T")[0] : undefined;

  const commit = (nextDate: string, nextHour: string, nextMinute: string) => {
    if (!nextDate) {
      onValueChange("");
      return;
    }
    onValueChange(`${nextDate}T${nextHour}:${nextMinute}`);
  };

  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      <div className="min-w-[140px] flex-1">
        <DatePicker
          id={id}
          value={datePart}
          max={maxDate}
          onValueChange={(nextDate) => commit(nextDate, hour, minute)}
        />
      </div>
      <div className="flex h-10 items-center gap-1 rounded-lg border border-input bg-background px-2 text-sm shadow-xs">
        <Clock className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden />
        <select
          aria-label="Hour"
          value={hour}
          onChange={(e) => commit(datePart || new Date().toISOString().slice(0, 10), e.target.value, minute)}
          className="bg-transparent py-1 text-sm tabular-nums outline-none"
        >
          {HOURS.map((h) => {
            const hNum = Number(h);
            const suffix = hNum >= 12 ? "PM" : "AM";
            const h12 = hNum % 12 === 0 ? 12 : hNum % 12;
            return (
              <option key={h} value={h} className="bg-card text-foreground">
                {String(h12).padStart(2, "0")} {suffix}
              </option>
            );
          })}
        </select>
        <span className="text-muted-foreground">:</span>
        <select
          aria-label="Minute"
          value={minute}
          onChange={(e) => commit(datePart || new Date().toISOString().slice(0, 10), hour, e.target.value)}
          className="bg-transparent py-1 text-sm tabular-nums outline-none"
        >
          {minuteChoices.map((m) => (
            <option key={m} value={m} className="bg-card text-foreground">
              {m}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
