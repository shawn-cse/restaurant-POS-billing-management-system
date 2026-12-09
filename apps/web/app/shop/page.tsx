import type { Metadata } from "next";
import { RestaurantHeader } from "@/components/storefront/restaurant-header";
import { ShopLocations } from "@/components/storefront/shop-locations";

export const metadata: Metadata = { title: "Choose a branch | UrbanBite", manifest: null };

export default async function ShopLocationsPage({ searchParams }: {
  searchParams: Promise<{ view?: string }>;
}) {
  const { view } = await searchParams;
  return (
    <div className="min-h-dvh bg-[#fbf7f1] text-[#2b211a]">
      <RestaurantHeader menuHref="/#menu" />
      <ShopLocations forAccount={view === "account"} />
    </div>
  );
}
