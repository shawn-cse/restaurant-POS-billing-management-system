"use client";

import * as React from "react";
import { DatePicker } from "@/components/ui/date-picker";
import { TimePicker } from "@/components/ui/time-picker";
import { cn } from "@/lib/utils";

export interface DateTimePickerProps {
  id?: string;
  value: string;
  onValueChange: (value: string) => void;
  max?: string;
  className?: string;
}

export function DateTimePicker({
  id,
  value,
  onValueChange,
  max,
  className,
}: DateTimePickerProps) {
  const [datePart, rawTime = "12:00"] = value ? value.split("T") : ["", "12:00"];
  const timePart = /^\d{2}:\d{2}/.test(rawTime) ? rawTime.slice(0, 5) : "12:00";
  const maxDate = max ? max.split("T")[0] : undefined;

  const commit = (nextDate: string, nextTime: string) => {
    if (!nextDate) {
      onValueChange("");
      return;
    }
    onValueChange(`${nextDate}T${nextTime}`);
  };

  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      <div className="min-w-[140px] flex-1">
        <DatePicker
          id={id}
          value={datePart}
          max={maxDate}
          onValueChange={(nextDate) => commit(nextDate, timePart)}
        />
      </div>
      <div className="w-[145px]">
        <TimePicker
          aria-label="Time (AM/PM)"
          value={timePart}
          onValueChange={(nextTime) =>
            commit(datePart || new Date().toISOString().slice(0, 10), nextTime)
          }
        />
      </div>
    </div>
  );
}
