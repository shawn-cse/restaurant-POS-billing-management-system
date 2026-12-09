"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowRight, Bike, CreditCard, MapPin, UtensilsCrossed } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useStorefrontLocations } from "@/hooks/use-storefront-locations";
import { api } from "@/lib/api";
import { formatCurrency } from "@/lib/format";
import { basketLineTotal, shopBranchHref, shopPhotoUrl, type ShopMenu } from "@/lib/storefront";

type MenuPreview = { id: string; name: string; label: string | null; imageUrl: string | null; price?: string };

const kitchenPhotos: MenuPreview[] = [
  { id: "butter-chicken", name: "Butter Chicken", label: "From the kitchen", imageUrl: "/demo-menu/demo-item-butter-chicken.webp" },
  { id: "margherita", name: "Margherita Pizza", label: "From the oven", imageUrl: "/demo-menu/demo-item-margherita.webp" },
  { id: "mojito", name: "Virgin Mojito", label: "Cold drinks", imageUrl: "/demo-menu/demo-item-mojito.webp" },
];

const orderSteps = [
  { title: "Choose a branch", description: "Browse its menu and check delivery to your postal code.", icon: MapPin },
  { title: "Order and pay online", description: "Sign in, review your basket, and pay at checkout.", icon: CreditCard },
  { title: "Follow your delivery", description: "See when your food is being prepared and when it’s on the way.", icon: Bike },
];

function menuPreview(menu: ShopMenu): MenuPreview[] {
  const categories = menu.categories.filter((category) => category.items.length > 0);
  const items = categories.map((category) => ({
    category: category.name,
    item: category.items.find((item) => shopPhotoUrl(item.imageUrl)) ?? category.items[0],
  }));
  if (items.length < 3) {
    const picked = new Set(items.map(({ item }) => item.id));
    for (const category of categories) {
      for (const item of category.items) {
        if (!picked.has(item.id)) items.push({ category: category.name, item });
        if (items.length === 3) break;
      }
      if (items.length === 3) break;
    }
  }
  return items.slice(0, 3).map(({ category, item }) => ({
    id: item.id,
    name: item.name,
    label: category,
    imageUrl: shopPhotoUrl(item.imageUrl),
    price: formatCurrency(basketLineTotal({ key: item.id, item, modifiers: [], quantity: 1 }, menu.taxMode)),
  }));
}

export function RestaurantHome() {
  const locations = useStorefrontLocations();
  const firstBranch = locations.data?.[0];
  const branchApi = firstBranch ? `/storefront/${encodeURIComponent(firstBranch.id)}` : null;
  const menu = useQuery({
    queryKey: ["storefront", branchApi, "menu"],
    queryFn: () => api.get<ShopMenu>(`${branchApi}/menu`),
    enabled: !!branchApi,
  });
  const orderHref = locations.data?.length === 1 && firstBranch ? shopBranchHref(firstBranch.id) : "/shop";
  const fullMenuHref = firstBranch ? shopBranchHref(firstBranch.id) : "/shop";
  const featured = menu.data ? menuPreview(menu.data) : kitchenPhotos;

  return (
    <>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 pt-5 pb-12 sm:px-8 sm:pt-8 sm:pb-16">
        <section aria-labelledby="restaurant-welcome" className="relative isolate flex min-h-[430px] items-end overflow-hidden rounded-[1.75rem] bg-[#261910] text-white sm:min-h-[500px] sm:items-center">
          <Image src="/storefront-hero.webp" alt="" fill preload sizes="(min-width: 1280px) 1216px, 100vw"
            className="-z-20 object-cover object-[57%_center] sm:object-[center_56%]" />
          <div className="absolute inset-0 -z-10 bg-linear-to-t from-[#21140d] via-[#21140d]/75 to-transparent sm:bg-linear-to-r sm:from-[#21140d] sm:via-[#21140d]/50 sm:to-transparent" />
          <div className="w-full max-w-[42rem] px-6 pt-20 pb-9 sm:px-12 sm:py-16 lg:px-16">
            <h1 id="restaurant-welcome" className="font-serif text-[clamp(2.5rem,11.5vw,3.75rem)] leading-[0.98] font-semibold tracking-[-0.045em] text-[#fff9ef] sm:text-[clamp(3.75rem,7vw,5.25rem)]">
              <span className="block">Welcome to</span>{" "}<span className="block">UrbanBite</span>
            </h1>
            <p className="mt-5 max-w-sm text-pretty text-base leading-relaxed text-[#fbeddc] sm:text-lg">
              Browse the menu, order your favourites, and follow your food from our kitchen to your door.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3 sm:mt-8">
              <Link href={orderHref} className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[#ffead3] px-5 text-sm font-bold text-[#3b2417] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
                Order food <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <a href="#menu" className="inline-flex min-h-12 items-center gap-2 rounded-full border border-white/55 px-5 text-sm font-semibold text-white hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
                Browse dishes <ArrowDown className="size-4" aria-hidden="true" />
              </a>
            </div>
          </div>
        </section>

        <section id="menu" aria-labelledby="menu-preview-title" className="mt-12 scroll-mt-6 sm:mt-16">
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
            <div>
              <h2 id="menu-preview-title" className="font-serif text-4xl leading-tight font-semibold tracking-tight sm:text-5xl">Explore the menu</h2>
              {menu.data && <p className="mt-1 text-sm text-[#69594b]">{menu.data.branchName}</p>}
            </div>
            <Link href={fullMenuHref} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-[#d9c5b1] px-4 text-sm font-semibold text-[#79361e] hover:bg-[#f1e4d7] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9d351c]">
              View full menu <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-3 sm:gap-5">
            {featured.map((dish) => (
              <article key={dish.id} className="overflow-hidden rounded-2xl border border-[#ebddd0] bg-white">
                <div className="relative aspect-[1.65] overflow-hidden bg-[#f4e5d4]">
                  {dish.imageUrl ? (
                    <Image src={dish.imageUrl} alt="" fill loading="eager" sizes="(min-width: 1280px) 390px, (min-width: 640px) 30vw, 100vw" className="object-cover" />
                  ) : (
                    <div className="grid h-full place-items-center text-[#7f512e]"><UtensilsCrossed className="size-8" aria-hidden="true" /></div>
                  )}
                </div>
                <div className="flex items-end justify-between gap-3 p-4 sm:p-5">
                  <div>
                    {dish.label && <p className="text-sm text-[#69594b]">{dish.label}</p>}
                    <h3 className="mt-1 font-serif text-xl leading-tight font-semibold sm:text-2xl">{dish.name}</h3>
                  </div>
                  {dish.price && <p className="shrink-0 text-sm font-semibold text-[#84341d]">{dish.price}</p>}
                </div>
              </article>
            ))}
          </div>
          {featured.length === 0 && <p className="mt-3 text-sm text-[#69594b]">The branch menu is currently empty.</p>}
        </section>

        <section id="how-to-order" aria-labelledby="order-guide-title" className="mt-12 scroll-mt-6 rounded-[1.5rem] bg-[#efebe0] px-6 py-7 sm:mt-16 sm:px-8 sm:py-9">
          <h2 id="order-guide-title" className="font-serif text-3xl leading-tight font-semibold tracking-tight sm:text-4xl">How to order</h2>
          <ul className="mt-5 grid gap-5 sm:grid-cols-3 sm:gap-8">
            {orderSteps.map(({ title, description, icon: Icon }) => (
              <li key={title} className="flex items-start gap-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#dce7dc] text-[#20473e]"><Icon className="size-5" aria-hidden="true" /></span>
                <div>
                  <h3 className="font-semibold">{title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-[#615246]">{description}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </main>

      <footer className="border-t border-[#e9ddd1]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-5 sm:px-8">
          <span className="font-serif text-xl font-semibold">UrbanBite</span>
          <Link href="/shop?view=account" className="rounded-sm text-sm font-semibold text-[#79361e] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-[#9d351c]">Track my order</Link>
        </div>
      </footer>
    </>
  );
}
