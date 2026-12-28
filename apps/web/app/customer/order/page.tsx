"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Leaf,
  MapPin,
  Minus,
  MonitorSmartphone,
  Plus,
  Printer,
  Search,
  ShoppingBag,
  ShoppingCart,
  Trash2,
  UtensilsCrossed,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { Logo } from "@/components/layout/logo";
import { FeedbackBubbleWidget } from "@/components/customer/feedback-bubble-widget";
import { cartLineKey, portionText, type Portion } from "@/components/pos/cart-line";
import { ModifierPickerDialog, type PickerItem } from "@/components/pos/modifier-picker-dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { UploadImage } from "@/components/ui/upload-image";
import { api, ApiError } from "@/lib/api";
import { playSuccessChime, vibrateSuccess } from "@/lib/celebrate";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";

interface SelfOrderItem extends PickerItem {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  price: string;
  halfPrice: string | null;
  isVeg: boolean;
}

interface SelfOrderCategory {
  id: string;
  name: string;
  items: SelfOrderItem[];
}

interface SelfOrderTable {
  id: string;
  number: string;
  name: string | null;
  capacity: number;
  status: string;
  floorName: string;
}

interface SelfOrderCatalog {
  restaurant: {
    id: string;
    name: string;
    logoUrl: string | null;
    currency: string;
  };
  branch: {
    id: string;
    name: string;
    address: string;
    taxMode: "INCLUSIVE" | "EXCLUSIVE";
    taxLabel: string;
  };
  categories: SelfOrderCategory[];
  tables: SelfOrderTable[];
  payments: {
    cash: boolean;
    online: boolean;
    gatewayName: string | null;
    mode: "TEST" | "LIVE" | null;
  };
}

interface SelfCartLine {
  key: string;
  menuItemId: string;
  name: string;
  unitPrice: number;
  quantity: number;
  modifierIds: string[];
  modifierLabel: string;
  portion?: Portion;
}

interface OrderStatusResponse {
  id: string;
  orderNumber: string;
  type: string;
  status: string;
  acceptance?: "PENDING" | "ACCEPTED" | "REJECTED" | "NOT_REQUIRED";
  paid: boolean;
  payIntent: "CASH" | "ONLINE" | null;
  heldForPayment: boolean;
  kitchenStatus: "WAITING_PAYMENT" | "SENT" | "NEW" | "PREPARING" | "READY" | "SERVED";
  lastPayment: "CREATED" | "SUCCEEDED" | "FAILED" | "EXPIRED" | "NEEDS_REVIEW" | null;
  lastPaymentNote: string | null;
  subtotal: number;
  discountAmount: number;
  totalAmount: number;
  couponCode: string | null;
  table: { id: string; number: string; name: string | null } | null;
  customerName: string | null;
  customerPhone: string | null;
  items: { id: string; nameSnapshot: string; quantity: number; lineTotal: number; status: string }[];
}

interface PreviewResponse {
  subtotal: number;
  taxAmount: number;
  discountAmount: number;
  couponCode: string | null;
  promotionName: string | null;
  totalDue: number;
}

const KITCHEN_STEP_LABELS: Record<OrderStatusResponse["kitchenStatus"], string> = {
  WAITING_PAYMENT: "Waiting for online payment",
  SENT: "Order submitted — awaiting counter confirmation",
  NEW: "Confirmed — queued in kitchen",
  PREPARING: "Being prepared in the kitchen",
  READY: "Ready! Please collect or ask staff",
  SERVED: "Served — enjoy your meal!",
};

export default function CustomerSelfOrderPage() {
  const queryClient = useQueryClient();
  const [activeCategoryId, setActiveCategoryId] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [vegOnly, setVegOnly] = useState(false);

  const [orderType, setOrderType] = useState<"DINE_IN" | "TAKEAWAY">("DINE_IN");
  const [tableId, setTableId] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [payChoice, setPayChoice] = useState<"CASH" | "ONLINE">("CASH");

  const [cart, setCart] = useState<SelfCartLine[]>([]);
  const [pickerItem, setPickerItem] = useState<SelfOrderItem | null>(null);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState("");
  const [couponError, setCouponError] = useState<string | null>(null);

  const [formError, setFormError] = useState<string | null>(null);
  const [payError, setPayError] = useState<string | null>(null);
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);

  const attemptRef = useRef<{ sig: string; key: string } | null>(null);

  const catalogQuery = useQuery({
    queryKey: ["public-self-order"],
    queryFn: () => api.get<SelfOrderCatalog>("/public/self-order"),
  });

  const catalog = catalogQuery.data;
  const currency = catalog?.restaurant.currency ?? "BDT";
  const money = (v: number | string) => formatCurrency(v, currency);

  const statusQuery = useQuery({
    queryKey: ["public-self-order-status", activeOrderId],
    queryFn: () =>
      api.get<OrderStatusResponse>(
        `/public/self-order/orders/${encodeURIComponent(activeOrderId!)}/status`,
      ),
    enabled: !!activeOrderId,
    refetchInterval: 4000,
    retry: false,
  });

  const visibleItems = useMemo(() => {
    if (!catalog) return [];
    const cats =
      activeCategoryId === "all"
        ? catalog.categories
        : catalog.categories.filter((c) => c.id === activeCategoryId);
    const q = search.trim().toLowerCase();
    return cats.flatMap((c) =>
      c.items
        .filter((item) => (!vegOnly || item.isVeg) && (!q || item.name.toLowerCase().includes(q)))
        .map((item) => ({ ...item, categoryName: c.name })),
    );
  }, [catalog, activeCategoryId, search, vegOnly]);

  const previewQuery = useQuery({
    queryKey: [
      "public-self-order-preview",
      cart.map((l) => `${l.menuItemId}:${l.quantity}:${l.modifierIds.join(",")}:${l.portion?.kind ?? ""}`),
      appliedCoupon,
    ],
    queryFn: () =>
      api.post<PreviewResponse>("/public/self-order/preview", {
        items: cart.map((l) => ({
          menuItemId: l.menuItemId,
          quantity: l.quantity,
          modifierIds: l.modifierIds,
          ...(l.portion && l.portion.kind !== "CUSTOM" ? { portion: l.portion.kind } : {}),
        })),
        ...(appliedCoupon ? { couponCode: appliedCoupon } : {}),
      }),
    enabled: cart.length > 0,
    retry: false,
  });

  const addLine = (
    item: SelfOrderItem,
    modifierIds: string[],
    modifierLabel: string,
    portion?: Portion,
  ) => {
    const modExtra = modifierIds.reduce((sum, id) => {
      const m = item.modifierGroups
        .flatMap((g) => g.modifierGroup.modifiers)
        .find((x) => x.id === id);
      return sum + (m ? Number(m.priceAdjustment) : 0);
    }, 0);
    const base =
      portion?.kind === "HALF" && item.halfPrice != null
        ? Number(item.halfPrice)
        : Number(item.price);
    const key = cartLineKey(item.id, modifierIds, portion);
    setCart((prev) => {
      const existing = prev.find((l) => l.key === key);
      if (existing) {
        return prev.map((l) => (l.key === key ? { ...l, quantity: l.quantity + 1 } : l));
      }
      return [
        ...prev,
        {
          key,
          menuItemId: item.id,
          name: portion ? `${item.name} (${portionText(portion)})` : item.name,
          unitPrice: base + modExtra,
          quantity: 1,
          modifierIds,
          modifierLabel,
          portion,
        },
      ];
    });
  };

  const handleSelectItem = (item: SelfOrderItem) => {
    if (item.modifierGroups.length > 0 || item.halfPrice != null) {
      setPickerItem(item);
      return;
    }
    addLine(item, [], "");
  };

  const updateQty = (key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((l) => (l.key === key ? { ...l, quantity: l.quantity + delta } : l))
        .filter((l) => l.quantity > 0),
    );
  };

  const applyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    setCouponError(null);
    if (!code) {
      setAppliedCoupon("");
      return;
    }
    if (cart.length === 0) {
      setCouponError("Add at least one food item first.");
      return;
    }
    try {
      await api.post<PreviewResponse>("/public/self-order/preview", {
        items: cart.map((l) => ({
          menuItemId: l.menuItemId,
          quantity: l.quantity,
          modifierIds: l.modifierIds,
          ...(l.portion && l.portion.kind !== "CUSTOM" ? { portion: l.portion.kind } : {}),
        })),
        couponCode: code,
      });
      setAppliedCoupon(code);
    } catch (e) {
      setAppliedCoupon("");
      setCouponError(e instanceof ApiError ? e.message : "Coupon could not be applied");
    }
  };

  const startOnlinePayment = async (orderId: string) => {
    setPayError(null);
    try {
      const res = await api.post<{ checkoutUrl: string | null }>(
        `/public/self-order/orders/${encodeURIComponent(orderId)}/pay-online`,
        { origin: window.location.origin },
      );
      if (!res.checkoutUrl) {
        throw new Error("Payment gateway did not return a checkout URL.");
      }
      window.location.href = res.checkoutUrl;
    } catch (e) {
      setPayError(
        e instanceof ApiError
          ? `${e.message} You can retry or switch to Pay Cash at Counter.`
          : "Online payment gateway could not be reached. Please pay cash at the counter instead.",
      );
      void queryClient.invalidateQueries({ queryKey: ["public-self-order-status", orderId] });
    }
  };

  const switchToCash = useMutation({
    mutationFn: (orderId: string) =>
      api.post(`/public/self-order/orders/${encodeURIComponent(orderId)}/pay-cash`),
    onSuccess: () => {
      setPayError(null);
      void queryClient.invalidateQueries({ queryKey: ["public-self-order-status", activeOrderId] });
    },
    onError: (e) => {
      setPayError(e instanceof ApiError ? e.message : "Could not switch to cash payment.");
    },
  });

  const placeOrder = useMutation({
    mutationFn: async () => {
      setFormError(null);
      setPayError(null);
      const cleanName = customerName.trim();
      const cleanPhone = customerPhone.trim();
      if (!cleanName) throw new Error("Please enter your name.");
      if (cleanPhone.length < 3 || !/^[+0-9 ()-]+$/.test(cleanPhone)) {
        throw new Error("Please enter a valid phone number (at least 3 digits).");
      }
      if (orderType === "DINE_IN" && !tableId) {
        throw new Error("Please select an available table for dine-in.");
      }
      if (cart.length === 0) {
        throw new Error("Please select at least one food item.");
      }

      const items = cart.map((l) => ({
        menuItemId: l.menuItemId,
        quantity: l.quantity,
        modifierIds: l.modifierIds,
        ...(l.portion && l.portion.kind !== "CUSTOM" ? { portion: l.portion.kind } : {}),
      }));
      const sig = JSON.stringify([orderType, tableId, cleanName, cleanPhone, items, payChoice, appliedCoupon]);
      if (!attemptRef.current || attemptRef.current.sig !== sig) {
        attemptRef.current = { sig, key: crypto.randomUUID() };
      }

      return api.post<{ id: string; orderNumber: string }>("/public/self-order/order", {
        orderType,
        tableId: orderType === "DINE_IN" ? tableId : undefined,
        customerName: cleanName,
        customerPhone: cleanPhone,
        items,
        payment: payChoice,
        ...(appliedCoupon ? { couponCode: appliedCoupon } : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        idempotencyKey: attemptRef.current.key,
      });
    },
    onSuccess: async (order) => {
      attemptRef.current = null;
      vibrateSuccess();
      playSuccessChime();
      setActiveOrderId(order.id);
      setCustomerName("");
      setCustomerPhone("");
      setTableId("");
      setNotes("");
      setCart([]);
      setAppliedCoupon("");
      setCouponInput("");
      setMobileCartOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["public-self-order"] });
      if (payChoice === "ONLINE") {
        await startOnlinePayment(order.id);
      }
    },
    onError: (e) => {
      setFormError(
        e instanceof ApiError
          ? e.message
          : e instanceof Error
            ? e.message
            : "Could not place your order. Please try again.",
      );
    },
  });

  const startAnotherOrder = () => {
    setActiveOrderId(null);
    setCustomerName("");
    setCustomerPhone("");
    setTableId("");
    setNotes("");
    setPayError(null);
    setFormError(null);
  };

  const cartCount = cart.reduce((s, l) => s + l.quantity, 0);
  const rawSubtotal = cart.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
  const displayTotal = previewQuery.data?.totalDue ?? rawSubtotal;

  if (activeOrderId && statusQuery.data) {
    const o = statusQuery.data;
    return (
      <div className="min-h-dvh bg-background">
        <header className="border-b border-border bg-card px-4 py-3">
          <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Logo size={32} />
              <div>
                <p className="text-sm font-semibold text-foreground">{catalog?.restaurant.name ?? "UrbanBite"}</p>
                <p className="text-xs text-muted-foreground">{catalog?.branch.address ?? "Road No 123, Dhaka"}</p>
              </div>
            </div>
            <Link
              href="/customer-display"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              <MonitorSmartphone className="h-3.5 w-3.5" />
              Customer Display
            </Link>
          </div>
        </header>

        <main className="mx-auto flex max-w-xl flex-col gap-5 px-4 py-8">
          <Card className="flex flex-col gap-4 p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-success/15 px-3 py-1 text-xs font-medium text-success">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Order #{o.orderNumber}
                </span>
                <h1 className="mt-2 text-2xl font-semibold text-foreground">
                  {o.acceptance === "REJECTED"
                    ? "Order declined — please contact counter"
                    : KITCHEN_STEP_LABELS[o.kitchenStatus]}
                </h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  {o.customerName} {o.customerPhone ? `(${o.customerPhone})` : ""} ·{" "}
                  {o.table ? (o.table.name ?? `Table ${o.table.number}`) : "Takeaway"}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-border bg-secondary/40 p-4 text-sm">
              <div className="flex items-center justify-between font-medium">
                <span>Payment status</span>
                <span className={o.paid ? "text-success" : "text-warning"}>
                  {o.paid
                    ? "Paid Online"
                    : o.payIntent === "CASH"
                      ? "Pay Cash at Counter"
                      : "Pending Online Payment"}
                </span>
              </div>
              {o.paid && o.acceptance === "PENDING" && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Your payment is settled. Our counter team is accepting your order to send it to the kitchen right now.
                </p>
              )}
              {!o.paid && o.payIntent === "CASH" && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Please pay <strong className="text-foreground">{money(o.totalAmount)}</strong> at the cashier counter or to your waiter.
                </p>
              )}
              {!o.paid && o.payIntent === "ONLINE" && (
                <div className="mt-3 flex flex-col gap-2">
                  {(o.lastPayment === "FAILED" || o.lastPayment === "EXPIRED") && (
                    <p className="text-xs text-destructive">
                      {o.lastPaymentNote || "Online payment was not completed."}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" onClick={() => void startOnlinePayment(o.id)}>
                      <CreditCard className="mr-1.5 h-4 w-4" />
                      {o.lastPayment === "FAILED" || o.lastPayment === "EXPIRED"
                        ? "Retry SSLCommerz Payment"
                        : "Pay Now with SSLCommerz"}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={switchToCash.isPending}
                      onClick={() => switchToCash.mutate(o.id)}
                    >
                      <Wallet className="mr-1.5 h-4 w-4" />
                      {switchToCash.isPending ? "Switching…" : "Pay Cash at Counter Instead"}
                    </Button>
                  </div>
                </div>
              )}
              {payError && (
                <div className="mt-3 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{payError}</span>
                </div>
              )}
            </div>

            <div className="flex flex-col divide-y divide-border border-t border-border pt-2">
              {o.items.map((item) => (
                <div key={item.id} className="flex items-center justify-between py-2 text-sm">
                  <span>
                    <strong className="tabular-nums">{item.quantity}×</strong> {item.nameSnapshot}
                  </span>
                  <span className="tabular-nums">{money(item.lineTotal)}</span>
                </div>
              ))}
              {o.discountAmount > 0 && (
                <div className="flex items-center justify-between py-2 text-sm text-success">
                  <span>Discount {o.couponCode ? `(${o.couponCode})` : ""}</span>
                  <span className="tabular-nums">− {money(o.discountAmount)}</span>
                </div>
              )}
              <div className="flex items-center justify-between pt-3 text-base font-semibold">
                <span>Total</span>
                <span className="tabular-nums">{money(o.totalAmount)}</span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => window.print()}>
                <Printer className="mr-1.5 h-4 w-4" />
                Print / Save Bill
              </Button>
              <Button variant="outline" className="flex-1" onClick={startAnotherOrder}>
                Place Another Order
              </Button>
              <Link
                href="/customer-display"
                className="inline-flex h-10 items-center justify-center rounded-lg border border-border px-4 text-sm font-medium hover:bg-secondary"
              >
                Customer Display
              </Link>
              <Link
                href="/"
                className="inline-flex h-10 items-center justify-center rounded-lg border border-border px-4 text-sm font-medium hover:bg-secondary"
              >
                Home
              </Link>
            </div>
          </Card>
        </main>
        <FeedbackBubbleWidget menuItemNames={catalog?.categories.flatMap((c) => c.items.map((i) => i.name))} />
      </div>
    );
  }

  const cartSidebarContent = (
    <div className="flex h-full flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-foreground">Your Order</h2>
        {cart.length > 0 && (
          <button
            type="button"
            onClick={() => setCart([])}
            className="text-xs text-muted-foreground hover:text-destructive"
          >
            Clear
          </button>
        )}
      </div>

      {/* Dine-in vs Takeaway */}
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Order type">
        <button
          type="button"
          onClick={() => setOrderType("DINE_IN")}
          className={cn(
            "flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-sm font-medium transition-colors",
            orderType === "DINE_IN"
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border text-muted-foreground hover:bg-secondary",
          )}
        >
          <UtensilsCrossed className="h-4 w-4" />
          Dine-in
        </button>
        <button
          type="button"
          onClick={() => {
            setOrderType("TAKEAWAY");
            setTableId("");
          }}
          className={cn(
            "flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-sm font-medium transition-colors",
            orderType === "TAKEAWAY"
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border text-muted-foreground hover:bg-secondary",
          )}
        >
          <ShoppingBag className="h-4 w-4" />
          Takeaway
        </button>
      </div>

      {/* Table Selector for Dine-in — Occupied & Reserved tables locked */}
      {orderType === "DINE_IN" && (
        <div className="flex flex-col gap-1.5">
          <Label className="text-xs">Select Available Table *</Label>
          <div className="grid grid-cols-4 gap-1.5">
            {(catalog?.tables ?? []).map((t) => {
              const available = t.status === "AVAILABLE";
              const selected = tableId === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  disabled={!available}
                  title={available ? `${t.name ?? `Table ${t.number}`} (${t.capacity} seats)` : `Table is ${t.status.toLowerCase()}`}
                  onClick={() => available && setTableId(t.id)}
                  className={cn(
                    "flex flex-col items-center rounded-lg border px-1.5 py-1.5 text-xs transition-colors",
                    !available
                      ? "cursor-not-allowed border-border/50 bg-secondary/40 text-muted-foreground/50 line-through"
                      : selected
                        ? "border-primary bg-primary/15 font-semibold text-foreground ring-1 ring-primary"
                        : "border-border text-muted-foreground hover:bg-secondary",
                  )}
                >
                  <span>{t.name ?? `T${t.number}`}</span>
                  <span className="text-[10px] opacity-80">
                    {available ? `${t.capacity} seats` : t.status === "RESERVED" ? "Reserved" : "Occupied"}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Customer Name first, then Phone */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
        <div className="flex flex-col gap-1">
          <Label htmlFor="cust-name" className="text-xs">
            Customer Name *
          </Label>
          <Input
            id="cust-name"
            placeholder="e.g. Asif"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            className="h-9 text-sm"
          />
        </div>
        <div className="flex flex-col gap-1">
          <Label htmlFor="cust-phone" className="text-xs">
            Phone Number *
          </Label>
          <Input
            id="cust-phone"
            type="tel"
            inputMode="tel"
            placeholder="e.g. 01712345678"
            value={customerPhone}
            onChange={(e) => setCustomerPhone(e.target.value)}
            className="h-9 text-sm"
          />
        </div>
      </div>

      {/* Cart Items */}
      <div className="min-h-[120px] flex-1 overflow-y-auto border-y border-border py-2">
        {cart.length === 0 ? (
          <div className="flex h-full min-h-[110px] flex-col items-center justify-center gap-1 text-center text-muted-foreground">
            <ShoppingCart className="h-7 w-7 opacity-40" />
            <p className="text-xs">Select food items from the menu</p>
          </div>
        ) : (
          <div className="flex flex-col divide-y divide-border">
            {cart.map((line) => (
              <div key={line.key} className="flex items-start justify-between gap-2 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-foreground">{line.name}</p>
                  {line.modifierLabel && (
                    <p className="text-xs text-muted-foreground">{line.modifierLabel}</p>
                  )}
                  <p className="mt-0.5 text-xs font-medium tabular-nums text-foreground">
                    {money(line.unitPrice * line.quantity)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => updateQty(line.key, -1)}
                  >
                    <Minus className="h-3 w-3" />
                  </Button>
                  <span className="w-5 text-center text-xs tabular-nums">{line.quantity}</span>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => updateQty(line.key, 1)}
                  >
                    <Plus className="h-3 w-3" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-muted-foreground hover:text-destructive"
                    onClick={() => setCart((p) => p.filter((x) => x.key !== line.key))}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Coupon */}
      <div className="flex flex-col gap-1.5">
        <div className="flex gap-1.5">
          <Input
            placeholder="Coupon code (e.g. URBAN10)"
            value={couponInput}
            onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
            className="h-9 text-xs"
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9"
            onClick={() => void applyCoupon()}
          >
            {appliedCoupon && !couponInput.trim() ? "Clear" : "Apply"}
          </Button>
        </div>
        {appliedCoupon && (
          <p className="flex items-center justify-between text-xs text-success">
            <span>Coupon {appliedCoupon} applied</span>
            <button
              type="button"
              className="underline"
              onClick={() => {
                setAppliedCoupon("");
                setCouponInput("");
              }}
            >
              Remove
            </button>
          </p>
        )}
        {couponError && <p className="text-xs text-destructive">{couponError}</p>}
      </div>

      {/* Optional Note */}
      <Input
        placeholder="Kitchen note (optional)"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        className="h-9 text-xs"
      />

      {/* Payment Option */}
      <div className="flex flex-col gap-1.5">
        <Label className="text-xs">Payment Method</Label>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setPayChoice("CASH")}
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-medium transition-colors",
              payChoice === "CASH"
                ? "border-primary bg-primary/10 text-foreground ring-1 ring-primary"
                : "border-border text-muted-foreground hover:bg-secondary",
            )}
          >
            <Wallet className="h-3.5 w-3.5" />
            Cash at Counter
          </button>
          {catalog?.payments.online && (
            <button
              type="button"
              onClick={() => setPayChoice("ONLINE")}
              className={cn(
                "flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-medium transition-colors",
                payChoice === "ONLINE"
                  ? "border-primary bg-primary/10 text-foreground ring-1 ring-primary"
                  : "border-border text-muted-foreground hover:bg-secondary",
              )}
            >
              <CreditCard className="h-3.5 w-3.5" />
              {catalog.payments.gatewayName ?? "Pay Online"}
            </button>
          )}
        </div>
      </div>

      {/* Totals & Submit */}
      <div className="flex flex-col gap-2 border-t border-border pt-3">
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>Subtotal</span>
          <span className="tabular-nums">{money(rawSubtotal)}</span>
        </div>
        {(previewQuery.data?.discountAmount ?? 0) > 0 && (
          <div className="flex justify-between text-xs text-success">
            <span>
              Discount{" "}
              {previewQuery.data?.couponCode
                ? `(${previewQuery.data.couponCode})`
                : previewQuery.data?.promotionName
                  ? `(${previewQuery.data.promotionName})`
                  : ""}
            </span>
            <span className="tabular-nums">− {money(previewQuery.data!.discountAmount)}</span>
          </div>
        )}
        <div className="flex justify-between text-base font-semibold text-foreground">
          <span>Total</span>
          <span className="tabular-nums">{money(displayTotal)}</span>
        </div>

        {formError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
          >
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <Button
          type="button"
          className="h-11 text-sm font-semibold"
          disabled={placeOrder.isPending || cart.length === 0}
          onClick={() => placeOrder.mutate()}
        >
          {placeOrder.isPending
            ? "Placing order…"
            : payChoice === "ONLINE"
              ? `Order & Pay ${money(displayTotal)} Online`
              : `Place Order · ${money(displayTotal)}`}
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="sticky top-0 z-20 border-b border-border bg-card/95 px-4 py-3 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link href="/" className="text-muted-foreground hover:text-foreground" title="Back to Home">
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <Logo size={34} />
            <div>
              <h1 className="text-base font-bold leading-tight text-foreground sm:text-lg">
                {catalog?.restaurant.name ?? "UrbanBite"}
              </h1>
              <p className="flex items-center gap-1 text-xs text-muted-foreground">
                <MapPin className="h-3 w-3 shrink-0" />
                {catalog?.branch.address ?? "Road No 123, Dhaka"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/customer-display"
              className="hidden items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground hover:bg-secondary hover:text-foreground sm:inline-flex"
            >
              <MonitorSmartphone className="h-3.5 w-3.5" />
              Customer Display
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              Staff Login
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 gap-6 px-4 py-5 pb-24 lg:grid-cols-[1fr_380px] lg:pb-6">
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search Thai, seafood, fruits, biryani…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-10 pl-9"
              />
            </div>
            {catalog && (
              <select
                aria-label="Filter by category"
                value={activeCategoryId}
                onChange={(e) => setActiveCategoryId(e.target.value)}
                className="h-10 rounded-xl border border-border bg-card px-3 text-xs font-medium text-foreground lg:hidden"
              >
                <option value="all">
                  All Categories ({catalog.categories.reduce((s, c) => s + c.items.length, 0)})
                </option>
                {catalog.categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name} ({cat.items.length})
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => setVegOnly((v) => !v)}
              className={cn(
                "inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors",
                vegOnly
                  ? "border-success bg-success/15 text-success"
                  : "border-border text-muted-foreground hover:bg-secondary",
              )}
            >
              <Leaf className="h-3.5 w-3.5" />
              Veg only
            </button>
          </div>

          <div className="flex min-h-0 flex-1 gap-5">
            {catalog && (
              <aside className="hidden w-52 shrink-0 flex-col gap-1 border-r border-border pr-3 lg:flex">
                <button
                  type="button"
                  onClick={() => setActiveCategoryId("all")}
                  className={cn(
                    "flex items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors",
                    activeCategoryId === "all"
                      ? "bg-primary font-semibold text-primary-foreground shadow-xs"
                      : "font-medium text-foreground hover:bg-secondary",
                  )}
                >
                  <span>All Menu</span>
                  <span className="text-xs opacity-80">
                    {catalog.categories.reduce((s, c) => s + c.items.length, 0)}
                  </span>
                </button>
                {catalog.categories.map((cat) => {
                  const active = activeCategoryId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setActiveCategoryId(cat.id)}
                      className={cn(
                        "flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors",
                        active
                          ? "bg-primary font-semibold text-primary-foreground shadow-xs"
                          : "font-medium text-foreground hover:bg-secondary",
                      )}
                    >
                      <span className="leading-snug">{cat.name}</span>
                      <span className={cn("shrink-0 text-xs tabular-nums", active ? "opacity-80" : "text-muted-foreground")}>
                        {cat.items.length}
                      </span>
                    </button>
                  );
                })}
              </aside>
            )}

            <div className="min-w-0 flex-1">
              {catalogQuery.isLoading ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {Array.from({ length: 9 }).map((_, i) => (
                    <Skeleton key={i} className="h-32 rounded-2xl" />
                  ))}
                </div>
              ) : catalogQuery.isError ? (
                <Card className="p-8 text-center">
                  <p className="text-sm font-medium text-destructive">
                    Could not load the restaurant menu. Please refresh and try again.
                  </p>
                </Card>
              ) : visibleItems.length === 0 ? (
                <Card className="p-8 text-center text-sm text-muted-foreground">
                  No food items match your filter.
                </Card>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-2 2xl:grid-cols-3">
                  {visibleItems.map((item) => {
                    const qty = cart
                      .filter((l) => l.menuItemId === item.id)
                      .reduce((s, l) => s + l.quantity, 0);
                    return (
                      <Card
                        key={item.id}
                        className="flex flex-col justify-between gap-3 p-4 transition-shadow hover:shadow-md"
                      >
                        <div className="flex items-start gap-3">
                          {item.imageUrl && (
                            <UploadImage
                              src={item.imageUrl}
                              width={56}
                              height={56}
                              className="h-14 w-14 shrink-0 rounded-xl bg-secondary object-cover"
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start gap-1.5">
                              <span
                                className={cn(
                                  "mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full",
                                  item.isVeg ? "bg-success" : "bg-destructive",
                                )}
                                title={item.isVeg ? "Vegetarian" : "Non-vegetarian"}
                              />
                              <h3 className="text-sm font-semibold leading-snug text-foreground">
                                {item.name}
                              </h3>
                            </div>
                            <p className="mt-0.5 text-[11px] text-muted-foreground">{item.categoryName}</p>
                            {item.description && (
                              <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                                {item.description}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-1">
                          <div>
                            <span className="text-sm font-bold tabular-nums text-foreground">
                              {money(item.price)}
                            </span>
                            {item.halfPrice != null && (
                              <span className="ml-2 text-[11px] text-muted-foreground">
                                Half {money(item.halfPrice)}
                              </span>
                            )}
                          </div>
                          {qty > 0 && item.modifierGroups.length === 0 && item.halfPrice == null ? (
                            <div className="flex items-center gap-1">
                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => updateQty(cartLineKey(item.id, []), -1)}
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </Button>
                              <span className="w-6 text-center text-sm font-medium tabular-nums">
                                {qty}
                              </span>
                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => handleSelectItem(item)}
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          ) : (
                            <Button
                              type="button"
                              size="sm"
                              variant={qty > 0 ? "default" : "outline"}
                              className="h-8 px-3 text-xs"
                              onClick={() => handleSelectItem(item)}
                            >
                              <Plus className="mr-1 h-3.5 w-3.5" />
                              {qty > 0 ? `Add (${qty})` : "Select"}
                            </Button>
                          )}
                        </div>
                      </Card>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        <Card className="sticky top-20 hidden h-[calc(100dvh-6.5rem)] overflow-y-auto p-5 lg:block">
          {cartSidebarContent}
        </Card>
      </div>

      {!mobileCartOpen && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 p-3 backdrop-blur-sm lg:hidden">
          <Button
            type="button"
            className="h-12 w-full justify-between px-4 text-sm font-semibold"
            onClick={() => setMobileCartOpen(true)}
          >
            <span className="flex items-center gap-2">
              <ShoppingCart className="h-4 w-4" />
              {cartCount > 0 ? `${cartCount} item${cartCount > 1 ? "s" : ""} selected` : "Open order"}
            </span>
            <span className="tabular-nums">{money(displayTotal)}</span>
          </Button>
        </div>
      )}

      {mobileCartOpen && (
        <div className="fixed inset-0 z-40 flex flex-col bg-background p-4 lg:hidden">
          <div className="mb-3 flex items-center justify-between border-b border-border pb-2">
            <button
              type="button"
              onClick={() => setMobileCartOpen(false)}
              className="flex items-center gap-1 text-sm font-medium text-muted-foreground"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to menu
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">{cartSidebarContent}</div>
        </div>
      )}

      <ModifierPickerDialog
        item={pickerItem}
        open={!!pickerItem}
        onOpenChange={(open) => !open && setPickerItem(null)}
        onConfirm={(ids, label, portion) => {
          if (!pickerItem) return;
          addLine(pickerItem, ids, label, portion);
        }}
      />
      <FeedbackBubbleWidget
        offsetBottomMobile={!mobileCartOpen}
        menuItemNames={catalog?.categories.flatMap((c) => c.items.map((i) => i.name))}
      />
    </div>
  );
}
