"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { ShopLocation } from "@/lib/storefront";

export function useStorefrontLocations(forAccount = false) {
  return useQuery({
    queryKey: ["storefront", "locations", forAccount ? "account" : "order"],
    queryFn: () => api.get<ShopLocation[]>(forAccount ? "/storefront/locations?view=account" : "/storefront/locations"),
  });
}
