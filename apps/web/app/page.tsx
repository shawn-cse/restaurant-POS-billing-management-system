import type { Metadata } from "next";
import { RestaurantHeader } from "@/components/storefront/restaurant-header";
import { RestaurantHome } from "@/components/storefront/restaurant-home";

export const metadata: Metadata = {
  title: "UrbanBite Restaurant | Order food for delivery",
  description: "Explore the UrbanBite menu, order food online, and follow your delivery.",
  manifest: null,
};

export default function HomePage() {
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-[#fbf7f1] text-[#2b211a]">
      <RestaurantHeader menuHref="#menu" orderGuideHref="#how-to-order" />
      <RestaurantHome />
    </div>
  );
}
