"use client";

import { useState, type FormEvent } from "react";
import { DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { formatCurrency } from "@/lib/format";
import { basketLineTotal, type Modifier, type ShopItem, type ShopMenu } from "@/lib/storefront";

export const shopButton = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#9d351c] px-4 py-2 text-sm font-semibold text-white hover:bg-[#7e2916] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9d351c] disabled:cursor-not-allowed disabled:opacity-55";
export const shopInput = "mt-1 min-h-11 w-full rounded-xl border border-[#d8c7b8] bg-white px-3 py-2 text-sm text-[#2b211a] focus-visible:outline-2 focus-visible:outline-[#9d351c]";

export function ItemOptions({ item, taxMode, onAdd }: {
  item: ShopItem;
  taxMode: ShopMenu["taxMode"];
  onAdd: (item: ShopItem, modifiers: Modifier[], note?: string) => void;
}) {
  const groups = item.modifierGroups.map((group) => group.modifierGroup);
  const [chosen, setChosen] = useState(() => groups.flatMap((group) =>
    group.modifiers.filter((m) => m.isDefault).slice(0, group.maxSelect).map((m) => m.id)));
  const [error, setError] = useState("");
  const modifiers = groups.flatMap((group) => group.modifiers.filter((m) => chosen.includes(m.id)));
  const total = basketLineTotal({ key: item.id, item, modifiers, quantity: 1 }, taxMode);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    for (const group of groups) {
      const count = group.modifiers.filter((m) => chosen.includes(m.id)).length;
      if (count < Math.max(group.isRequired ? 1 : 0, group.minSelect) || count > group.maxSelect) {
        setError(`Check your selection for ${group.name}.`);
        return;
      }
    }
    const note = String(new FormData(event.currentTarget).get("note") ?? "").trim();
    onAdd(item, modifiers, note || undefined);
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <DialogTitle className="font-serif text-2xl font-semibold">{item.name}</DialogTitle>
      <DialogDescription>{item.description || "Choose your options and add this item to your order."}</DialogDescription>
      {groups.map((group) => (
        <fieldset key={group.id} className="grid gap-2 rounded-xl border border-[#e7d9cb] p-3">
          <legend className="px-1 font-medium">{group.name}</legend>
          <p className="text-xs text-[#645347]">
            {group.isRequired || group.minSelect ? `Choose ${Math.max(group.minSelect, 1)} to ${group.maxSelect}` : `Optional · up to ${group.maxSelect}`}
          </p>
          {group.modifiers.map((option) => (
            <label key={option.id} className="flex cursor-pointer items-center gap-2 py-1">
              <input type="checkbox" checked={chosen.includes(option.id)}
                className="size-4 accent-[#9d351c]"
                onChange={() => {
                  setError("");
                  setChosen((current) => {
                    if (current.includes(option.id)) return current.filter((id) => id !== option.id);
                    const ids = group.modifiers.map((m) => m.id);
                    if (group.maxSelect === 1) return [...current.filter((id) => !ids.includes(id)), option.id];
                    return current.filter((id) => ids.includes(id)).length < group.maxSelect ? [...current, option.id] : current;
                  });
                }} />
              <span className="grow">{option.name}</span>
              {!!Number(option.priceAdjustment) && <span>{formatCurrency(option.priceAdjustment)}</span>}
            </label>
          ))}
        </fieldset>
      ))}
      <label className="font-medium">Kitchen note <span className="font-normal text-[#645347]">(optional)</span>
        <input name="note" maxLength={160} className={shopInput} />
      </label>
      {error && <p role="alert" className="text-red-800">{error}</p>}
      <button className={shopButton} type="submit">Add to order · {formatCurrency(total)}</button>
    </form>
  );
}
