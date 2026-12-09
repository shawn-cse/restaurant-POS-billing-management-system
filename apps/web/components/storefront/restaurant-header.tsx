import Image from "next/image";
import Link from "next/link";

const headerLink = "inline-flex min-h-10 items-center justify-center rounded-full px-3 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9d351c] sm:px-4 sm:text-sm";

export function RestaurantHeader({ menuHref, orderGuideHref }: {
  menuHref: string;
  orderGuideHref?: string;
}) {
  return (
    <header className="border-b border-[#e9ddd1] bg-[#fbf7f1]">
      <div className="mx-auto flex min-h-[72px] max-w-7xl flex-wrap items-center justify-between gap-x-5 gap-y-2 px-4 py-3 sm:px-8">
        <Link href="/" className="flex min-h-10 items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9d351c]">
          <Image src="/logo.png" width={40} height={40} alt="" className="size-9 rounded-xl object-contain sm:size-10" />
          <span className="font-serif text-[1.55rem] leading-none font-bold tracking-tight text-[#2b211a] sm:text-[1.8rem]">UrbanBite</span>
        </Link>
        <nav aria-label="Restaurant" className="hidden items-center gap-6 text-sm font-semibold text-[#58493c] md:flex">
          <Link href={menuHref} className="rounded-sm py-2 hover:text-[#903719] focus-visible:outline-2 focus-visible:outline-[#9d351c]">Menu</Link>
          {orderGuideHref && <Link href={orderGuideHref} className="rounded-sm py-2 hover:text-[#903719] focus-visible:outline-2 focus-visible:outline-[#9d351c]">How to order</Link>}
        </nav>
        <nav aria-label="Sign in" className="ml-auto flex items-center gap-1.5 sm:gap-2">
          <Link href="/shop?view=account" className={`${headerLink} border border-[#dbc8b6] text-[#63321e] hover:bg-[#f1e4d7]`}>Customer sign in</Link>
          <Link href="/login" className={`${headerLink} bg-[#20473e] text-white hover:bg-[#15372f]`}>Staff sign in</Link>
        </nav>
      </div>
    </header>
  );
}
