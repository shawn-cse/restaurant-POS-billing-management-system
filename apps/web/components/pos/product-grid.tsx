"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { QueryError } from "@/components/ui/query-error";
import { Skeleton } from "@/components/ui/skeleton";
import { ResponsiveTabs } from "@/components/ui/nav-picker";
import { UploadImage } from "@/components/ui/upload-image";
import { useMenuCosts } from "@/hooks/use-manufacturing";
import { useCategories, useMenuItems, type MenuItem } from "@/hooks/use-menu";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";

export function ProductGrid({
  branchId,
  onSelect,
}: {
  branchId: string | null;
  onSelect: (item: MenuItem) => void;
}) {
  const { data: categories } = useCategories(branchId);
  const [activeCategoryId, setActiveCategoryId] = useState<string | undefined>(undefined);
  const [search, setSearch] = useState("");
  const { data: items, isLoading, isError, error, refetch, isFetching } = useMenuItems(branchId, activeCategoryId);

  const { data: costs } = useMenuCosts(branchId);
  const costOf = new Map((costs?.items ?? []).map((c) => [c.menuItemId, c]));

  const filtered = items?.filter((i) => i.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="flex h-full min-w-0 flex-col gap-4">
      <Input
        placeholder="Search menu…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="h-11"
      />

      {categories && categories.length > 0 && (
        <ResponsiveTabs
          mobileOnly
          className="lg:hidden"
          label="Category"
          value={activeCategoryId ?? "all"}
          onChange={(id) => setActiveCategoryId(id === "all" ? undefined : id)}
          desktopListClassName="justify-start lg:h-auto lg:flex-wrap"
          items={[{ id: "all", label: "All" }, ...categories.map((c) => ({ id: c.id, label: c.name, hint: `${c._count.items} items` }))]}
        />
      )}

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row lg:gap-4">
        {categories && categories.length > 0 && (
          <nav
            aria-label="Category"
            className="hidden w-48 shrink-0 flex-col gap-1 overflow-y-auto border-r border-border pr-3 lg:flex xl:w-52"
          >
            {[
              { id: undefined as string | undefined, name: "All", count: undefined as number | undefined },
              ...categories.map((c) => ({ id: c.id as string | undefined, name: c.name, count: c._count.items as number | undefined })),
            ].map((c) => {
              const active = c.id === activeCategoryId;
              return (
                <button
                  key={c.id ?? "all"}
                  type="button"
                  aria-current={active ? "true" : undefined}
                  onClick={() => setActiveCategoryId(c.id)}
                  className={cn(
                    "flex min-h-10 items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors",
                    active
                      ? "bg-primary font-semibold text-primary-foreground shadow-sm"
                      : "font-medium text-foreground hover:bg-secondary",
                  )}
                >
                  <span className="min-w-0 truncate leading-tight" title={c.name}>
                    {c.name}
                  </span>
                  {c.count !== undefined && (
                    <span className={cn("shrink-0 text-xs tabular-nums", active ? "opacity-80" : "text-muted-foreground")}>
                      {c.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        )}

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {isError && !items ? (
            <QueryError error={error} what="the menu" onRetry={() => void refetch()} retrying={isFetching} />
          ) : (
            <div className="grid flex-1 auto-rows-min grid-cols-2 gap-3 overflow-y-auto overflow-x-hidden pr-1 pb-4 sm:grid-cols-2 xl:grid-cols-3">
              {isLoading &&
                Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-44 rounded-2xl" />)}
              {filtered?.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  title={item.name}
                  onClick={() => onSelect(item)}
                  className="flex min-w-0 flex-col justify-between gap-2 overflow-hidden rounded-2xl border border-border bg-card p-3 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md active:translate-y-0 active:scale-[0.98]"
                >
                  {item.imageUrl && (
                    <UploadImage
                      src={item.imageUrl}
                      width={240}
                      height={140}
                      className="h-24 w-full rounded-xl bg-secondary object-cover"
                    />
                  )}
                  <div className="flex w-full min-w-0 items-start gap-1.5">
                    <span
                      className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${item.isVeg ? "bg-success" : "bg-destructive"}`}
                    />
                    <span className="min-w-0 flex-1 break-words line-clamp-2 text-sm font-semibold leading-snug text-foreground">
                      {item.name}
                    </span>
                  </div>
                  <div className="flex w-full items-baseline justify-between gap-2 pt-0.5">
                    <span className="text-sm font-bold tabular-nums text-foreground">
                      {formatCurrency(item.price)}
                    </span>
                    {item.halfPrice != null && (
                      <span className="truncate text-[11px] tabular-nums text-muted-foreground">
                        Half {formatCurrency(item.halfPrice)}
                      </span>
                    )}
                  </div>
                  {costOf.get(item.id) && (() => {
                    const c = costOf.get(item.id)!;
                    return (
                      <span
                        className="w-full truncate border-t border-border/70 pt-1 text-[11px] text-muted-foreground"
                        data-testid="pos-production-cost"
                      >
                        Cost <b className="tabular-nums text-foreground">{formatCurrency(c.costPerPortion)}</b>
                      </span>
                    );
                  })()}
                </button>
              ))}
              {filtered?.length === 0 && !isLoading && (
                <p className="col-span-full py-10 text-center text-sm text-muted-foreground">
                  {search ? <>No items match &quot;{search}&quot;</> : "No items in this category yet"}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
