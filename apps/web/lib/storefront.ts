import { ApiError } from "@/lib/api";
import { lineTotal, round2 } from "@/lib/pricing-preview";

export type ShopLocation = { id: string; name: string; address: string | null; restaurant: { name: string } };

export function shopBranchHref(id: string, signIn = false) {
  return `/shop/${encodeURIComponent(id)}${signIn ? "?signIn=1" : ""}`;
}

export function shopPhotoUrl(url: string | null) {
  return url?.startsWith("/api/uploads/") || url?.startsWith("/demo-menu/") ? url : null;
}

export type Modifier = { id: string; name: string; priceAdjustment: string; isDefault: boolean };
export type ShopItem = {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  price: number;
  taxRatePercent: string;
  isVeg: boolean;
  isVegan: boolean;
  allergens: string[];
  modifierGroups: { modifierGroup: { id: string; name: string; minSelect: number; maxSelect: number; isRequired: boolean; modifiers: Modifier[] } }[];
};
export type ShopMenu = {
  branchName: string;
  restaurantName: string;
  logoUrl: string | null;
  taxMode: "INCLUSIVE" | "EXCLUSIVE";
  minOrderAmount: string;
  acceptingOrders: boolean;
  sandbox: boolean;
  categories: { id: string; name: string; items: ShopItem[] }[];
};
export type ShopAccount = { name: string; email: string; username: string | null };
export type DeliveryQuote = { deliverable: false } | {
  deliverable: true;
  zoneName: string;
  fee: number;
  minOrderAmount: number;
  etaMinutes: number;
};
export type BasketLine = { key: string; item: ShopItem; modifiers: Modifier[]; quantity: number; kitchenNote?: string };
export type OrderStage = "AWAITING_PAYMENT" | "PAYMENT_REVIEW" | "AWAITING_CONFIRMATION" | "CONFIRMED" |
  "PREPARING" | "READY" | "OUT_FOR_DELIVERY" | "DELIVERED" | "CANCELLED" | "DELIVERY_FAILED";
export type ShopOrder = {
  id: string;
  orderNumber: string;
  createdAt: string;
  cancelledAt: string | null;
  cancelReason: string | null;
  acceptedAt: string | null;
  deliveredAt: string | null;
  pickedUpAt: string | null;
  address: string | null;
  city: string;
  pincode: string | null;
  notes: string | null;
  etaAt: string | null;
  stage: OrderStage;
  riderName: string | null;
  paymentStatus: "UNPAID" | "STARTING" | "PENDING" | "PAID" | "REVIEW";
  refundStatus: "NONE" | "QUEUED" | "SUBMITTING" | "PROCESSING" | "REFUNDED" | "REVIEW";
  items: { id: string; name: string; quantity: number; total: string; modifiers: string[]; note: string | null }[];
  subtotal: string;
  tax: string;
  deliveryFee: string;
  total: string;
  canPay: boolean;
  canCancel: boolean;
};

export const stageLabel: Record<OrderStage, string> = {
  AWAITING_PAYMENT: "Awaiting payment",
  PAYMENT_REVIEW: "Payment under review",
  AWAITING_CONFIRMATION: "Awaiting restaurant confirmation",
  CONFIRMED: "Confirmed",
  PREPARING: "Preparing your food",
  READY: "Ready for pickup",
  OUT_FOR_DELIVERY: "Out for delivery",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
  DELIVERY_FAILED: "Delivery unsuccessful",
};

export const refundLabel: Record<ShopOrder["refundStatus"], string> = {
  NONE: "",
  QUEUED: "Refund requested",
  SUBMITTING: "Sending refund request",
  PROCESSING: "Refund processing with SSLCOMMERZ",
  REFUNDED: "Refund confirmed",
  REVIEW: "Refund under review",
};

export function basketLineTotal(line: BasketLine, taxMode: ShopMenu["taxMode"]) {
  const base = line.item.price + line.modifiers.reduce((sum, modifier) => sum + Number(modifier.priceAdjustment), 0);
  const factor = taxMode === "EXCLUSIVE" ? 1 + Number(line.item.taxRatePercent) / 100 : 1;
  return lineTotal(round2(base * factor), line.quantity);
}

export function storefrontError(error: unknown) {
  if (error instanceof ApiError && Array.isArray(error.issues)) {
    const first = error.issues[0] as { path?: string[]; message?: string } | undefined;
    if (first?.message) return first.message;
  }
  return error instanceof Error ? error.message : "The request could not be completed. Please try again.";
}
