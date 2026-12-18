"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const TABS = [
  { label: "Stock Items", href: "/inventory" },
  { label: "Recipes", href: "/inventory/recipes" },
  { label: "Shopping List", href: "/inventory/shopping-list" },
  { label: "Purchase Orders", href: "/inventory/purchase-orders" },
  { label: "Suppliers", href: "/inventory/suppliers" },
  { label: "Waste", href: "/inventory/waste" },
  { label: "Stock Report", href: "/inventory/stock-report" },
];

export function InventoryTabs() {
  const pathname = usePathname();

  return (
    <nav aria-label="Inventory sections" className="flex gap-1 overflow-x-auto border-b border-border">
      {TABS.map((tab) => {
        const isActive =
          tab.href === "/inventory" ? pathname === "/inventory" : pathname?.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={cn(
              "whitespace-nowrap border-b-2 px-3 pb-3 text-sm font-medium transition-colors",
              isActive
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
