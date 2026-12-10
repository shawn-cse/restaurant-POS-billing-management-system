"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowRight, Bike, CookingPot, MapPin, Minus, Plus, ReceiptText, ShoppingBag, UserRound } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { api, ApiError } from "@/lib/api";
import { formatCurrency } from "@/lib/format";
import { subtotalOf } from "@/lib/pricing-preview";
import { basketLineTotal, shopPhotoUrl, storefrontError, type DeliveryQuote, type Modifier, type ShopAccount, type ShopItem, type ShopMenu, type ShopOrder } from "@/lib/storefront";
import { ItemOptions, shopButton, shopInput } from "./item-options";
import { OrderTracking } from "./order-tracking";
import { useBasket } from "./use-basket";

const outlineButton = "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-[#e7d9cb] px-3 py-2 text-sm font-semibold hover:bg-[#f2e6da] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9d351c]";

export function StorefrontApp({ branchId, initialOrder, initialSignIn }: { branchId: string; initialOrder: string | null; initialSignIn: boolean }) {
  const base = `/storefront/${encodeURIComponent(branchId)}`;
  const queryClient = useQueryClient();
  const [view, setView] = useState<"menu" | "orders">(initialOrder || initialSignIn ? "orders" : "menu");
  const [orderId, setOrderId] = useState(initialOrder);
  const [authMode, setAuthMode] = useState<"login" | "register" | null>(initialSignIn ? "login" : null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [postalCode, setPostalCode] = useState("");
  const [cartOpen, setCartOpen] = useState(false);
  const [basketMessage, setBasketMessage] = useState("");
  const request = useRef({ payload: "", id: "" });
  const menu = useQuery({
    queryKey: ["storefront", base, "menu"],
    queryFn: () => api.get<ShopMenu>(`${base}/menu`),
    enabled: view === "menu",
    refetchInterval: 30_000,
  });
  const { basket, saveBasket, hasUnavailableItems } = useBasket(branchId, menu.data);
  const selected = menu.data?.categories.flatMap((category) => category.items).find((item) => item.id === selectedId);
  const account = useQuery({
    queryKey: ["storefront", base, "account"],
    queryFn: async () => {
      try {
        return await api.get<ShopAccount>(`${base}/account`);
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return null;
        throw error;
      }
    },
  });
  const quote = useQuery({
    queryKey: ["storefront", base, "quote", postalCode],
    queryFn: () => api.get<DeliveryQuote>(`${base}/quote?postcode=${encodeURIComponent(postalCode)}`),
    enabled: /^\d{4}$/.test(postalCode),
  });
  const auth = useMutation({
    mutationFn: (fields: Record<string, string>) => api.post<ShopAccount>(`${base}/account/${authMode}`, fields),
    onSuccess: (user) => {
      queryClient.setQueryData(["storefront", base, "account"], user);
      setAuthMode(null);
    },
  });
  const logout = useMutation({
    mutationFn: () => api.post(`${base}/account/logout`, {}),
    onSuccess: () => {
      queryClient.setQueryData(["storefront", base, "account"], null);
      queryClient.removeQueries({ queryKey: ["storefront", base, "order"] });
      queryClient.removeQueries({ queryKey: ["storefront", base, "orders"] });
      setAuthMode(null);
      selectOrder(null);
      saveBasket([]);
      setPostalCode("");
    },
  });
  const checkout = useMutation({
    mutationFn: (body: Record<string, unknown>) => api.post<ShopOrder>(`${base}/orders`, body),
    onSuccess: (order) => {
      request.current = { payload: "", id: "" };
      queryClient.setQueryData(["storefront", base, "order", order.id], order);
      selectOrder(order.id);
      saveBasket([]);
      setCartOpen(false);
      setView("orders");
      window.scrollTo({ top: 0 });
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 401) {
        void account.refetch();
        openAuth("login");
      }
    },
  });

  function selectOrder(id: string | null) {
    setOrderId(id);
    const url = new URL(window.location.href);
    url.searchParams.delete("signIn");
    if (id) url.searchParams.set("order", id);
    else url.searchParams.delete("order");
    window.history.replaceState(window.history.state, "", url);
  }

  function openAuth(mode: "login" | "register") {
    auth.reset();
    setAuthMode(mode);
  }

  function showOrders() {
    selectOrder(null);
    setView("orders");
    window.scrollTo({ top: 0 });
  }

  const totalItems = basket.reduce((sum, line) => sum + line.quantity, 0);
  function add(item: ShopItem, modifiers: Modifier[], kitchenNote?: string) {
    const key = JSON.stringify([item.id, modifiers.map((m) => m.id).sort(), kitchenNote]);
    const existing = basket.find((line) => line.key === key);
    if (totalItems >= 60 || (existing?.quantity ?? 0) >= 20 || (!existing && basket.length >= 30)) {
      setBasketMessage("This basket has reached the order limit.");
    } else {
      saveBasket(existing
        ? basket.map((line) => line.key === key ? { ...line, quantity: line.quantity + 1 } : line)
        : [...basket, { key, item, modifiers, quantity: 1, kitchenNote }]);
      setBasketMessage(`${item.name} added to your basket.`);
    }
    setSelectedId(null);
  }

  function updateQuantity(key: string, by: number) {
    saveBasket(basket.map((line) => line.key === key ? { ...line, quantity: line.quantity + by } : line)
      .filter((line) => line.quantity > 0));
  }

  function submitOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const input = {
      city: String(form.get("city") ?? "").trim(),
      delivery: { address: String(form.get("address") ?? "").trim(), phone: String(form.get("phone") ?? "").trim(), pincode: postalCode },
      notes: String(form.get("notes") ?? "").trim() || undefined,
      items: basket.map((line) => ({ menuItemId: line.item.id, modifierIds: line.modifiers.map((modifier) => modifier.id), quantity: line.quantity, kitchenNote: line.kitchenNote })),
    };
    const payload = JSON.stringify(input);
    if (request.current.payload !== payload) request.current = { payload, id: crypto.randomUUID() };
    checkout.mutate({ ...input, requestId: request.current.id });
  }

  const catalog = menu.data;
  const acceptingOrders = !!catalog?.acceptingOrders && !menu.isError;
  const quoteData = quote.data?.deliverable ? quote.data : null;
  const taxMode = catalog?.taxMode ?? "INCLUSIVE";
  const subtotal = subtotalOf(basket.map((line) => basketLineTotal(line, taxMode)));
  const minimum = Math.max(Number(catalog?.minOrderAmount ?? 0), quoteData?.minOrderAmount ?? 0);
  const showCart = cartOpen || basket.length > 0 || hasUnavailableItems;

  return (
    <main className="min-h-dvh bg-[#fbf7f1] pb-20 text-[#2b211a] lg:pb-12">
      <header className="sticky top-0 z-20 border-b border-[#eee1d4] bg-[#fbf7f1]/95 backdrop-blur">
        <div className="mx-auto flex min-h-16 max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-8">
          <Link href="/" aria-label="Restaurant home"
            className="flex min-h-10 items-center gap-2 text-left font-serif text-2xl font-bold">
            <Image src={catalog?.logoUrl?.startsWith("/api/uploads/") ? catalog.logoUrl : "/logo.png"} width={36} height={36} alt="" className="size-9 rounded-lg object-contain" />
            {catalog?.restaurantName ?? "UrbanBite"}
          </Link>
          <div className="flex items-center gap-2">
            {view === "orders" && <button type="button" className={outlineButton}
              onClick={() => { setView("menu"); selectOrder(null); window.scrollTo({ top: 0 }); }}>Menu</button>}
            <button type="button" onClick={showOrders} className={outlineButton}>
              <ReceiptText className="size-4" aria-hidden="true" /> My orders
            </button>
            {account.data
              ? <button type="button" className={outlineButton} disabled={logout.isPending} onClick={() => logout.mutate()}>Sign out</button>
              : <button type="button" className={outlineButton} onClick={() => openAuth("login")}><UserRound className="size-4" aria-hidden="true" /> Sign in</button>}
          </div>
        </div>
      </header>
      <p className="sr-only" role="status">{basketMessage}</p>
      {logout.isError && <p role="alert" className="mx-auto mt-4 max-w-7xl px-4 text-red-800">{storefrontError(logout.error)}</p>}
      {view === "orders" ? (
        <div className="mx-auto max-w-3xl px-4 py-8 sm:px-8">
          {account.data ? <OrderTracking key={orderId ?? "history"} base={base} orderId={orderId} onSelect={selectOrder} />
            : account.isPending ? <p role="status">Checking your account…</p>
              : <section className="rounded-2xl border border-[#e7d9cb] bg-white p-6">
                <h1 className="font-serif text-3xl font-semibold">Track your orders</h1>
                <p className="mb-5 mt-2 text-[#645347]">Sign in to view your order and follow its delivery.</p>
                {account.isError && <p role="alert" className="mb-3 text-red-800">{storefrontError(account.error)}</p>}
                <button type="button" className={shopButton} onClick={() => openAuth("login")}>Sign in</button>
              </section>}
        </div>
      ) : (
        <div className="mx-auto max-w-7xl px-4 pt-5 sm:px-8 sm:pt-8">
          {catalog && (
            <section className="relative isolate flex min-h-[330px] items-center overflow-hidden rounded-[1.65rem] bg-[#24160f] text-[#fff7e8] sm:min-h-[385px]">
              <Image src="/storefront-hero.webp" alt="" fill preload sizes="(min-width: 1280px) 1216px, 100vw"
                className="-z-20 object-cover object-[center_57%]" />
              <div className="absolute inset-0 -z-10 bg-linear-to-r from-[#24160f] via-[#24160f]/70 to-transparent sm:from-[#24160f]/90 sm:via-[#24160f]/35" />
              <div className="max-w-lg px-6 py-10 sm:px-12">
                <p className="flex items-center gap-2 text-sm font-semibold text-[#ffcb9d]"><MapPin className="size-4" aria-hidden="true" /> {catalog.branchName}</p>
                <h1 className="mt-4 font-serif text-5xl leading-[.98] font-semibold tracking-tight sm:text-6xl">Order from {catalog.restaurantName}</h1>
                <a href="#menu" className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#fff2df] px-4 py-2 text-sm font-semibold text-[#392116] hover:bg-white">
                  Browse the menu <ArrowDown className="size-4" aria-hidden="true" />
                </a>
              </div>
            </section>
          )}
          {menu.isPending && <p role="status" className="py-12">Loading the menu…</p>}
          {menu.isError && (
            <section className="rounded-2xl border border-[#e7d9cb] bg-white p-6">
              <h1 className="font-serif text-3xl font-semibold">Online ordering</h1>
              <p className="my-3 text-[#645347]" role="alert">{storefrontError(menu.error)}</p>
              <Link className={outlineButton} href="/shop">View other branches</Link>
            </section>
          )}
          {catalog && (
            <div className="mt-8 grid gap-7 lg:grid-cols-[minmax(0,1fr)_350px]">
              <section id="menu" aria-labelledby="menu-title" className="min-w-0 scroll-mt-24">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <h2 id="menu-title" className="font-serif text-4xl font-semibold tracking-tight">Delivery menu</h2>
                  <Link href="/shop" className="text-sm font-semibold text-[#84341d] underline underline-offset-4">Change branch</Link>
                </div>
                {!acceptingOrders && <p className="mt-3 rounded-xl border border-[#ead2b8] bg-[#fff1df] p-3 text-sm">Delivery checkout is currently unavailable.</p>}
                {catalog.sandbox && <p className="mt-3 rounded-xl border border-[#ead2b8] bg-[#fff1df] p-3 text-sm">Sandbox checkout · test payments only</p>}
                <nav aria-label="Menu categories" className="mt-4 flex flex-wrap gap-2">
                  {catalog.categories.map((category) => <a key={category.id} href={`#category-${category.id}`} className={outlineButton}>{category.name}</a>)}
                </nav>
                {catalog.categories.length === 0 && <p className="mt-6 text-[#645347]">The menu is currently empty.</p>}
                {catalog.categories.map((category) => (
                  <section key={category.id} id={`category-${category.id}`} className="mt-7 scroll-mt-24">
                    <h3 className="mb-3 font-serif text-2xl font-semibold">{category.name}</h3>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {category.items.map((item) => {
                        const photo = shopPhotoUrl(item.imageUrl);
                        return (
                        <article key={item.id} className="flex min-h-32 gap-3 overflow-hidden rounded-2xl border border-[#e7d9cb] bg-white p-3.5 sm:p-4">
                          <div className="flex min-w-0 flex-1 flex-col">
                            <h4 className="font-semibold leading-snug">{item.name}</h4>
                            {item.description && <p className="mt-1 text-sm text-[#645347]">{item.description}</p>}
                            {Array.isArray(item.allergens) && item.allergens.length > 0 && <p className="mt-1 text-xs text-[#645347]">Contains {item.allergens.join(", ")}</p>}
                            {item.isVeg && <p className="mt-1 text-xs font-medium text-[#37624b]">{item.isVegan ? "Vegan" : "Vegetarian"}</p>}
                            <p className="mt-auto pt-3 font-semibold text-[#84341d]">{formatCurrency(basketLineTotal({ key: item.id, item, modifiers: [], quantity: 1 }, taxMode))}</p>
                          </div>
                          <div className="flex shrink-0 flex-col items-end justify-between gap-2">
                            {photo && <Image src={photo} width={112} height={96} alt="" className="h-24 w-28 rounded-xl object-cover" />}
                            <button type="button" aria-label={`Add ${item.name}`} disabled={!acceptingOrders}
                              onClick={() => item.modifierGroups.length ? setSelectedId(item.id) : add(item, [])}
                              className="mt-auto grid size-10 place-items-center rounded-xl bg-[#f7e6d8] text-[#84341d] hover:bg-[#efd0ba] focus-visible:outline-2 focus-visible:outline-[#84341d] disabled:opacity-50">
                              <Plus className="size-5" aria-hidden="true" />
                            </button>
                          </div>
                        </article>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </section>
              <aside id="basket" aria-labelledby="basket-title"
                className={`self-start scroll-mt-24 rounded-2xl border border-[#e7d9cb] bg-white p-5 shadow-sm lg:sticky lg:top-24 lg:block ${showCart ? "block" : "hidden"}`}>
                <h2 id="basket-title" className="flex items-center gap-2 text-lg font-semibold"><ShoppingBag className="size-5 text-[#84341d]" aria-hidden="true" /> Your basket</h2>
                {hasUnavailableItems && <p role="status" className="mt-3 rounded-xl bg-[#fff1df] p-3 text-sm">
                  Some saved items or options are unavailable. Review your basket before ordering.
                </p>}
                {!basket.length ? <p className="mt-5 flex items-center gap-2 text-sm text-[#645347]"><CookingPot className="size-5" aria-hidden="true" /> Add dishes from the menu to start your order.</p> : (
                  <>
                    <ul className="mt-4 grid max-h-52 gap-3 overflow-y-auto">
                      {basket.map((line) => (
                        <li key={line.key} className="flex justify-between gap-2 border-b border-[#f1e9e0] pb-2 text-sm">
                          <div className="min-w-0"><p className="font-semibold">{line.item.name}</p>
                            {line.modifiers.length > 0 && <p className="text-xs text-[#645347]">{line.modifiers.map((m) => m.name).join(", ")}</p>}
                            {line.kitchenNote && <p className="text-xs text-[#645347]">{line.kitchenNote}</p>}
                            <p className="mt-1">{formatCurrency(basketLineTotal(line, taxMode))}</p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1 self-start rounded-lg border border-[#e7d9cb]">
                            <button type="button" className="grid size-8 place-items-center" aria-label={`Remove one ${line.item.name}`} onClick={() => updateQuantity(line.key, -1)}><Minus className="size-3.5" /></button>
                            <span aria-label="Quantity">{line.quantity}</span>
                            <button type="button" className="grid size-8 place-items-center disabled:opacity-40" aria-label={`Add one ${line.item.name}`}
                              disabled={line.quantity >= 20 || totalItems >= 60} onClick={() => updateQuantity(line.key, 1)}><Plus className="size-3.5" /></button>
                          </div>
                        </li>
                      ))}
                    </ul>
                    <dl className="mt-4 grid gap-2 text-sm">
                      <div className="flex justify-between"><dt>Items</dt><dd>{formatCurrency(subtotal)}</dd></div>
                      <div className="flex justify-between"><dt>Delivery</dt><dd>{quoteData ? formatCurrency(quoteData.fee) : "Enter postal code"}</dd></div>
                      <div className="flex justify-between font-semibold"><dt>{quoteData ? "Estimated total" : "Subtotal"}</dt><dd>{formatCurrency(subtotal + (quoteData?.fee ?? 0))}</dd></div>
                    </dl>
                    <form onSubmit={submitOrder} className="mt-5 grid gap-3 border-t border-[#e7d9cb] pt-4 text-sm">
                      <h3 className="flex items-center gap-2 font-semibold"><Bike className="size-5 text-[#84341d]" aria-hidden="true" /> Delivery details</h3>
                      <label>Postal code<input className={shopInput} required autoComplete="shipping postal-code" inputMode="numeric" pattern="[0-9]{4}" maxLength={4}
                        value={postalCode} onChange={(e) => setPostalCode(e.target.value.replace(/\D/g, ""))} /></label>
                      {quoteData && <p className="text-[#37624b]" role="status">{quoteData.zoneName} · approx. {quoteData.etaMinutes} min after confirmation</p>}
                      {quote.data?.deliverable === false && <p role="alert" className="text-red-800">This branch does not deliver to that postal code.</p>}
                      {quote.isError && <p role="alert" className="text-red-800">{storefrontError(quote.error)}</p>}
                      {minimum > subtotal && <p className="text-[#845022]">Minimum food order {formatCurrency(minimum)}.</p>}
                      {account.data ? (
                        <>
                          <label>Street address<input name="address" autoComplete="shipping street-address" required minLength={8} maxLength={180} className={shopInput} /></label>
                          <label>City<input name="city" autoComplete="shipping address-level2" required minLength={2} maxLength={50} className={shopInput} /></label>
                          <label>Mobile number<input name="phone" type="tel" autoComplete="tel" required pattern="(\+?880|0)1[3-9][0-9]{8}" maxLength={20} placeholder="01712345678" className={shopInput} /></label>
                          <label>Order notes <span className="text-[#645347]">(optional)</span><input name="notes" maxLength={200} className={shopInput} /></label>
                          <button type="submit" className={shopButton} disabled={!quoteData || minimum > subtotal || !acceptingOrders || checkout.isPending}>
                            {checkout.isPending ? "Saving your order…" : "Review order"} <ArrowRight className="size-4" aria-hidden="true" />
                          </button>
                        </>
                      ) : <button type="button" className={shopButton} onClick={() => openAuth("login")}>Sign in to checkout</button>}
                      {checkout.isError && <p role="alert" className="text-red-800">{storefrontError(checkout.error)}</p>}
                    </form>
                  </>
                )}
              </aside>
            </div>
          )}
        </div>
      )}
      {view === "menu" && totalItems > 0 && <a href="#basket" onClick={() => setCartOpen(true)}
        className={`${shopButton} fixed bottom-4 left-4 right-4 z-20 shadow-md lg:hidden`}>
        <ShoppingBag className="size-4" aria-hidden="true" /> View basket · {totalItems} · {formatCurrency(subtotal)}
      </a>}
      <Dialog open={!!selected && acceptingOrders} onOpenChange={(open) => { if (!open) setSelectedId(null); }}>
        <DialogContent className="sm:max-w-md">
          {selected && <ItemOptions key={selected.id} item={selected} taxMode={taxMode} onAdd={add} />}
        </DialogContent>
      </Dialog>
      <Dialog open={!!authMode && !account.isPending && !account.data} onOpenChange={(open) => { if (!open && !auth.isPending) setAuthMode(null); }}>
        <DialogContent>
          <DialogTitle className="font-serif text-2xl font-semibold">{authMode === "register" ? "Create an account" : "Sign in"}</DialogTitle>
          <DialogDescription>Use your delivery account to order and track your food.</DialogDescription>
          <form className="grid gap-3" key={authMode} onSubmit={(event) => {
            event.preventDefault();
            auth.mutate(Object.fromEntries([...new FormData(event.currentTarget)].map(([key, value]) => [key, String(value)])));
          }}>
            {authMode === "register" ? <>
              <label>Name<input name="name" autoComplete="name" required minLength={2} maxLength={60} className={shopInput} /></label>
              <label>Username <span className="text-[#645347]">(optional)</span>
                <input name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} minLength={3} maxLength={30} className={shopInput} />
              </label>
              <label>Email<input name="email" type="email" autoComplete="email" required maxLength={160} className={shopInput} /></label>
            </> : <label>Username or email<input name="email" autoComplete="username" autoCapitalize="none" spellCheck={false} required maxLength={160} className={shopInput} /></label>}
            <label>Password<input name="password" type="password" autoComplete={authMode === "register" ? "new-password" : "current-password"} required minLength={authMode === "register" ? 8 : undefined} maxLength={72} className={shopInput} /></label>
            {auth.isError && <p role="alert" className="text-red-800">{storefrontError(auth.error)}</p>}
            <button type="submit" className={shopButton} disabled={auth.isPending}>{auth.isPending ? "Please wait…" : authMode === "register" ? "Create account" : "Sign in"}</button>
            <button type="button" className="min-h-10 text-sm font-semibold text-[#84341d] underline" disabled={auth.isPending}
              onClick={() => openAuth(authMode === "register" ? "login" : "register")}>
              {authMode === "register" ? "Already have an account? Sign in" : "New customer? Create an account"}
            </button>
          </form>
        </DialogContent>
      </Dialog>
    </main>
  );
}
