"use client";

import { useState, useSyncExternalStore } from "react";
import { z } from "zod";
import type { BasketLine, ShopMenu } from "@/lib/storefront";

const savedBasket = z.array(z.object({
  menuItemId: z.string(),
  modifierIds: z.array(z.string()),
  quantity: z.number().int().min(1).max(20),
  kitchenNote: z.string().max(160).optional(),
})).max(30).refine((lines) => lines.reduce((sum, line) => sum + line.quantity, 0) <= 60);

type SavedBasket = z.infer<typeof savedBasket>;

const subscribe = () => () => {};
const emptySnapshot = () => "";

export function useBasket(branchId: string, menu: ShopMenu | undefined) {
  const storageKey = `urbanbite:basket:${branchId}`;
  const snapshot = useSyncExternalStore(subscribe, () => {
    try {
      return sessionStorage.getItem(storageKey) ?? "";
    } catch {
      return "";
    }
  }, emptySnapshot);
  const [draft, setDraft] = useState<SavedBasket | null>(null);

  let saved = draft ?? [];
  if (!draft && snapshot) {
    try {
      saved = savedBasket.safeParse(JSON.parse(snapshot)).data ?? [];
    } catch {
      // A corrupt entry is treated as an empty basket.
    }
  }

  const items = new Map(menu?.categories.flatMap((category) => category.items.map((item) => [item.id, item] as const)));
  const basket: BasketLine[] = [];
  for (const line of saved) {
    const item = items.get(line.menuItemId);
    if (!item) continue;

    const selected = new Set(line.modifierIds);
    const groups = item.modifierGroups.map(({ modifierGroup }) => modifierGroup);
    const options = groups.map((group) => group.modifiers.filter((modifier) => selected.has(modifier.id)));
    const modifiers = options.flat();
    if (modifiers.length !== selected.size || groups.some((group, index) => {
      const count = options[index].length;
      return count < Math.max(group.minSelect, group.isRequired ? 1 : 0) || count > group.maxSelect;
    })) continue;

    const key = JSON.stringify([item.id, [...selected].sort(), line.kitchenNote]);
    basket.push({ key, item, modifiers, quantity: line.quantity, kitchenNote: line.kitchenNote });
  }

  function saveBasket(lines: BasketLine[]) {
    const next = lines.map((line) => ({
      menuItemId: line.item.id,
      modifierIds: line.modifiers.map((modifier) => modifier.id),
      quantity: line.quantity,
      kitchenNote: line.kitchenNote,
    }));
    setDraft(next);
    try {
      if (next.length) sessionStorage.setItem(storageKey, JSON.stringify(next));
      else sessionStorage.removeItem(storageKey);
    } catch {
      // The basket remains usable in memory when storage is unavailable.
    }
  }

  return { basket, saveBasket, hasUnavailableItems: !!menu && basket.length < saved.length };
}
