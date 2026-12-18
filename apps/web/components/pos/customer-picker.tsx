"use client";

import { Phone, UserRound, X } from "lucide-react";
import { useState } from "react";
import { AddCustomerDialog } from "@/components/customers/add-customer-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCustomers, type Customer } from "@/hooks/use-customers";

export interface CustomerDraft {
  phone: string;
  name: string;
}

export function CustomerPicker({
  branchId,
  customer,
  onSelect,
  draft,
  onDraftChange,
}: {
  branchId: string | null;
  customer: Customer | null;
  onSelect: (customer: Customer | null) => void;
  draft?: CustomerDraft;
  onDraftChange?: (draft: CustomerDraft) => void;
}) {
  const [search, setSearch] = useState("");
  const queryText = draft?.phone.trim().length ? draft.phone.trim() : search;
  const { data: matches } = useCustomers(branchId, queryText.length >= 2 ? queryText : undefined);

  const exactPhoneMatch = draft?.phone.trim()
    ? matches?.find((m) => (m.phone ?? "").trim() === draft.phone.trim())
    : undefined;

  if (customer) {
    return (
      <div className="flex flex-col gap-2 rounded-lg border border-border px-3 py-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm">
            <UserRound className="h-4 w-4 text-muted-foreground" />
            <span className="font-medium text-foreground">{customer.name ?? customer.phone}</span>
            {customer.phone && <span className="text-xs text-muted-foreground">({customer.phone})</span>}
            <span className="text-xs text-primary">{customer.loyaltyPoints} pts</span>
          </div>
          <button
            type="button"
            onClick={() => onSelect(null)}
            className="text-muted-foreground hover:text-destructive"
            aria-label="Clear selected customer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {onDraftChange && (
          <div className="flex items-center gap-2">
            <Input
              placeholder="Update name on this bill (optional)…"
              value={draft?.name ?? ""}
              onChange={(e) =>
                onDraftChange({
                  phone: customer.phone ?? draft?.phone ?? "",
                  name: e.target.value,
                })
              }
              className="h-8 text-xs"
            />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border bg-card/50 p-3">
      {onDraftChange ? (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <Label htmlFor="pos-cust-phone" className="flex items-center gap-1 text-xs text-muted-foreground">
              <Phone className="h-3 w-3" /> Customer phone (identity)
            </Label>
            <Input
              id="pos-cust-phone"
              type="tel"
              placeholder="e.g. 8123 or 017..."
              value={draft?.phone ?? ""}
              onChange={(e) => onDraftChange({ phone: e.target.value, name: draft?.name ?? "" })}
              className="h-9"
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="pos-cust-name" className="text-xs text-muted-foreground">
              Customer name
            </Label>
            <div className="flex gap-1.5">
              <Input
                id="pos-cust-name"
                placeholder="Updates existing profile by phone"
                value={draft?.name ?? ""}
                onChange={(e) => onDraftChange({ phone: draft?.phone ?? "", name: e.target.value })}
                className="h-9 flex-1"
              />
              <AddCustomerDialog branchId={branchId} onCreated={(c) => onSelect(c)} />
            </div>
          </div>
        </div>
      ) : (
        <div className="relative flex items-center gap-2">
          <Input
            placeholder="Attach customer (name or phone)…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="flex-1"
          />
          <AddCustomerDialog branchId={branchId} onCreated={(c) => onSelect(c)} />
        </div>
      )}

      {exactPhoneMatch && (
        <div className="flex items-center justify-between rounded bg-secondary/70 px-2.5 py-1.5 text-xs">
          <span className="text-foreground">
            Saved phone match: <strong>{exactPhoneMatch.name ?? "Unnamed"}</strong> ({exactPhoneMatch.loyaltyPoints} pts)
            {draft?.name.trim() && draft.name.trim() !== exactPhoneMatch.name
              ? ` → will update name to "${draft.name.trim()}"`
              : ""}
          </span>
          <button
            type="button"
            className="font-medium text-primary hover:underline"
            onClick={() => {
              onSelect(exactPhoneMatch);
              if (!draft?.name.trim() && onDraftChange) {
                onDraftChange({
                  phone: exactPhoneMatch.phone ?? draft?.phone ?? "",
                  name: exactPhoneMatch.name ?? "",
                });
              }
            }}
          >
            Link
          </button>
        </div>
      )}

      {!exactPhoneMatch && queryText.length >= 2 && matches && matches.length > 0 && (
        <div className="max-h-36 overflow-y-auto rounded-md border border-border bg-card shadow-sm">
          {matches.slice(0, 5).map((m) => (
            <button
              key={m.id}
              type="button"
              className="flex w-full items-center justify-between px-3 py-1.5 text-left text-xs hover:bg-secondary"
              onClick={() => {
                onSelect(m);
                setSearch("");
                if (onDraftChange) {
                  onDraftChange({ phone: m.phone ?? "", name: m.name ?? "" });
                }
              }}
            >
              <span className="font-medium text-foreground">{m.name ?? "Unnamed"}</span>
              <span className="text-muted-foreground">{m.phone} · {m.loyaltyPoints} pts</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
