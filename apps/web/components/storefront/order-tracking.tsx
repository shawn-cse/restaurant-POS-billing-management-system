"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, Circle, CreditCard, MapPin } from "lucide-react";
import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { api } from "@/lib/api";
import { formatCurrency } from "@/lib/format";
import { refundLabel, stageLabel, storefrontError, type ShopOrder } from "@/lib/storefront";
import { shopButton, shopInput } from "./item-options";

const milestones = [
  { stages: ["AWAITING_PAYMENT", "PAYMENT_REVIEW"], label: "Payment" },
  { stages: ["AWAITING_CONFIRMATION", "CONFIRMED"], label: "Restaurant confirmation" },
  { stages: ["PREPARING", "READY"], label: "Kitchen" },
  { stages: ["OUT_FOR_DELIVERY"], label: "Delivery" },
  { stages: ["DELIVERED"], label: "Delivered" },
];
const dateFormat = new Intl.DateTimeFormat("en-BD", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" });

export function OrderTracking({ base, orderId, onSelect }: {
  base: string;
  orderId: string | null;
  onSelect: (id: string | null) => void;
}) {
  const client = useQueryClient();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState("");
  const history = useQuery({
    queryKey: ["storefront", base, "orders"],
    queryFn: () => api.get<ShopOrder[]>(`${base}/orders`),
    enabled: !orderId,
    refetchInterval: 10_000,
  });
  const detail = useQuery({
    queryKey: ["storefront", base, "order", orderId],
    queryFn: () => api.get<ShopOrder>(`${base}/orders/${orderId}`),
    enabled: !!orderId,
    refetchInterval: (query) => {
      const order = query.state.data;
      const settled = order?.stage === "DELIVERED" || (order?.stage === "CANCELLED" && order.refundStatus === "REFUNDED");
      return settled ? false : 5000;
    },
  });
  const pay = useMutation({
    mutationFn: () => api.post<{ url: string }>(`${base}/orders/${orderId}/pay`, {}),
    onSuccess: ({ url }) => window.location.assign(url),
    onError: () => void detail.refetch(),
  });
  const cancel = useMutation({
    mutationFn: () => api.post<ShopOrder>(`${base}/orders/${orderId}/cancel`, { reason: reason.trim() }),
    onSuccess: (order) => {
      client.setQueryData(["storefront", base, "order", orderId], order);
      void client.invalidateQueries({ queryKey: ["storefront", base, "orders"] });
      setCancelOpen(false);
      setReason("");
    },
    onError: () => void detail.refetch(),
  });
  const current = orderId ? detail : history;
  if (current.isPending) return <p role="status" className="py-8">Loading orders…</p>;
  if (!orderId) {
    return (
      <section aria-labelledby="history-title">
        <h1 id="history-title" className="font-serif text-4xl font-semibold">My orders</h1>
        {history.isError && <p role="alert" className="mt-3 text-red-800">{storefrontError(history.error)}</p>}
        {history.data?.length === 0 && <p className="mt-4 text-[#645347]">Your delivery orders will appear here.</p>}
        <div className="mt-5 grid gap-3">
          {history.data?.map((order) => (
            <button type="button" key={order.id} onClick={() => onSelect(order.id)}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e7d9cb] bg-white p-4 text-left hover:border-[#9d351c]">
              <span><strong>Order {order.orderNumber}</strong><span className="mt-1 block text-sm text-[#645347]">{dateFormat.format(new Date(order.createdAt))}</span></span>
              <span className="text-right"><span className="block font-semibold">{formatCurrency(order.total)}</span><span className="text-sm text-[#645347]">{refundLabel[order.refundStatus] || stageLabel[order.stage]}</span></span>
            </button>
          ))}
        </div>
      </section>
    );
  }
  const order = detail.data;
  const progress = order ? milestones.findIndex((step) => step.stages.includes(order.stage)) : -1;
  return (
    <section aria-label="Track order" className="grid gap-4">
      <button type="button" className="flex w-fit items-center gap-2 py-2 text-sm font-semibold text-[#84341d]"
        onClick={() => onSelect(null)}><ArrowLeft className="size-4" aria-hidden="true" /> My orders</button>
      {detail.isError && <p role="alert" className="text-red-800">{storefrontError(detail.error)}</p>}
      {order && (
        <>
          <div className="rounded-2xl border border-[#e7d9cb] bg-white p-5 sm:p-7">
            <p className="text-sm font-medium text-[#645347]">Order {order.orderNumber} · {dateFormat.format(new Date(order.createdAt))}</p>
            <h1 aria-live="polite" className="mt-2 font-serif text-3xl font-semibold sm:text-4xl">{stageLabel[order.stage]}</h1>
            {order.cancelReason && <p className="mt-2 text-[#645347]">{order.cancelReason}</p>}
            {order.refundStatus !== "NONE" && <p role="status" className="mt-3 font-medium text-[#84341d]">{refundLabel[order.refundStatus]}</p>}
            {order.stage === "AWAITING_CONFIRMATION" && <p className="mt-2 text-sm text-[#645347]">Payment received. The restaurant is checking your order.</p>}
            {order.stage === "PAYMENT_REVIEW" && <p className="mt-2 text-sm text-[#645347]">The restaurant is reviewing the payment before preparing your food.</p>}
            {order.stage === "DELIVERY_FAILED" && <p className="mt-2 text-sm text-[#645347]">The delivery could not be completed. Check here for the next update.</p>}
            {order.stage === "AWAITING_PAYMENT" && order.paymentStatus === "STARTING" && <p className="mt-2 text-sm text-[#645347]">We’re checking the payment session. This page updates automatically.</p>}
            {progress >= 0 && (
              <ol className="mt-6 grid gap-3 text-sm sm:grid-cols-5 sm:gap-2">
                {milestones.map((step, index) => (
                  <li key={step.label} aria-current={index === progress ? "step" : undefined}
                    className={`flex items-center gap-2 sm:flex-col sm:items-start ${index <= progress ? "font-semibold text-[#84341d]" : "text-[#645347]"}`}>
                    {index < progress ? <Check className="size-4" aria-hidden="true" /> : <Circle className={`size-4 ${index === progress ? "fill-current" : ""}`} aria-hidden="true" />}
                    {step.label}
                  </li>
                ))}
              </ol>
            )}
          </div>
          <div className="rounded-2xl border border-[#e7d9cb] bg-white p-5 sm:p-7">
            <h2 className="text-lg font-semibold">Order summary</h2>
            <ul className="mt-3 grid gap-3">
              {order.items.map((item) => (
                <li key={item.id} className="flex justify-between gap-3 text-sm">
                  <div>{item.quantity} × {item.name}{item.modifiers.length > 0 && <p className="text-[#645347]">{item.modifiers.join(", ")}</p>}{item.note && <p className="text-[#645347]">{item.note}</p>}</div>
                  <span className="shrink-0">{formatCurrency(item.total)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-4 grid gap-2 border-t border-[#e7d9cb] pt-4 text-sm">
              <div className="flex justify-between"><dt>Delivery</dt><dd>{formatCurrency(order.deliveryFee)}</dd></div>
              <div className="flex justify-between font-semibold"><dt>Total</dt><dd>{formatCurrency(order.total)}</dd></div>
              {Number(order.tax) > 0 && <div className="flex justify-between text-[#645347]"><dt>Tax included</dt><dd>{formatCurrency(order.tax)}</dd></div>}
            </dl>
            <div className="mt-5 flex gap-2 rounded-xl bg-[#fbf7f1] p-3 text-sm">
              <MapPin className="mt-0.5 size-4 shrink-0 text-[#84341d]" aria-hidden="true" />
              <div>{order.address}, {order.city} {order.pincode}
                {order.notes && <p className="mt-1 text-[#645347]">{order.notes}</p>}
                {order.riderName && <p className="mt-1 font-medium">Rider {order.riderName}</p>}
                {order.etaAt && !["DELIVERED", "CANCELLED", "DELIVERY_FAILED", "AWAITING_PAYMENT"].includes(order.stage) &&
                  <p className="mt-1 text-[#645347]">Estimated arrival {dateFormat.format(new Date(order.etaAt))}</p>}
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-3">
              {order.canPay && <button type="button" className={shopButton} disabled={pay.isPending || pay.isSuccess} onClick={() => pay.mutate()}>
                <CreditCard className="size-4" aria-hidden="true" /> {pay.isPending || pay.isSuccess ? "Opening checkout…" : "Pay with SSLCOMMERZ"}
              </button>}
              {order.canCancel && <button type="button" className="min-h-11 rounded-xl border border-[#d8c7b8] px-4 text-sm font-semibold text-[#84341d] hover:bg-[#fbf7f1]"
                onClick={() => { cancel.reset(); setCancelOpen(true); }}>Cancel order</button>}
            </div>
            {pay.isError && <p role="alert" className="mt-3 text-sm text-red-800">{storefrontError(pay.error)}</p>}
            {order.canPay && <p className="mt-3 text-xs text-[#645347]">You can cancel for a full refund until the kitchen starts preparing your order.</p>}
          </div>
        </>
      )}
      <Dialog open={cancelOpen} onOpenChange={(open) => { if (!cancel.isPending) setCancelOpen(open); }}>
        <DialogContent>
          <DialogTitle>Cancel this order?</DialogTitle>
          <DialogDescription>Any verified payment will be refunded through SSLCOMMERZ if preparation has yet to begin.</DialogDescription>
          <form className="grid gap-3" onSubmit={(event) => { event.preventDefault(); cancel.mutate(); }}>
            <label>Reason<input className={shopInput} required minLength={2} maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} /></label>
            {cancel.isError && <p role="alert" className="text-red-800">{storefrontError(cancel.error)}</p>}
            <button className={shopButton} disabled={cancel.isPending} type="submit">{cancel.isPending ? "Cancelling…" : "Confirm cancellation"}</button>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
}
