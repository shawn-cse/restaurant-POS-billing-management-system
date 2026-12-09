"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, MapPin } from "lucide-react";
import { useEffect } from "react";
import { useStorefrontLocations } from "@/hooks/use-storefront-locations";
import { shopBranchHref, storefrontError } from "@/lib/storefront";

export function ShopLocations({ forAccount }: { forAccount: boolean }) {
  const locations = useStorefrontLocations(forAccount);
  const router = useRouter();
  const singleAccountBranch = forAccount && locations.data?.length === 1 ? locations.data[0].id : null;
  useEffect(() => {
    if (singleAccountBranch && !locations.isFetching) router.replace(shopBranchHref(singleAccountBranch, true));
  }, [locations.isFetching, router, singleAccountBranch]);

  return (
    <main className="mx-auto w-full max-w-2xl px-5 py-10 sm:px-8 sm:py-14">
      <h1 className="font-serif text-4xl font-semibold sm:text-5xl">{forAccount ? "Customer sign in" : "Order delivery"}</h1>
      <p className="mt-3 text-[#645347]">{forAccount ? "Choose your branch to sign in or view your orders." : "Choose a branch to see its menu and delivery area."}</p>
      <div className="mt-7 grid gap-3">
        {locations.isPending && <p role="status" className="text-[#645347]">Finding branches…</p>}
        {locations.isError && (
          <div className="rounded-2xl border border-[#e7d9cb] bg-white p-4">
            <p role="alert" className="text-sm text-red-800">{storefrontError(locations.error)}</p>
            <button type="button" className="mt-2 min-h-10 rounded-sm text-sm font-semibold text-[#84341d] underline underline-offset-4"
              onClick={() => void locations.refetch()}>Try again</button>
          </div>
        )}
        {locations.data?.length === 0 && (
          <p className="rounded-2xl border border-[#e7d9cb] bg-white p-4 text-[#645347]">
            {forAccount ? "Customer accounts are currently unavailable." : "Online ordering is currently closed."}
          </p>
        )}
        {locations.data?.map((location) => (
          <Link key={location.id} href={shopBranchHref(location.id, forAccount)}
            className="flex items-center gap-4 rounded-2xl border border-[#e7d9cb] bg-white p-5 hover:border-[#a33b20] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9d351c]">
            <MapPin className="size-5 shrink-0 text-[#a33b20]" aria-hidden="true" />
            <div className="flex-1">
              <p className="font-semibold">{location.restaurant.name} · {location.name}</p>
              {location.address && <p className="mt-1 text-sm text-[#645347]">{location.address}</p>}
            </div>
            <ArrowRight className="size-5 shrink-0" aria-hidden="true" />
          </Link>
        ))}
      </div>
    </main>
  );
}
