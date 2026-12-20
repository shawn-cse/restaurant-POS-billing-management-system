"use client";

import { ArrowLeft, CheckCircle2, Clock, XCircle } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

type State = "CREATED" | "SUCCEEDED" | "FAILED" | "EXPIRED" | "NEEDS_REVIEW" | "UNKNOWN";

// Where a customer lands after the provider's payment page.
function Return() {
  const gp = useSearchParams().get("gp");
  const [state, setState] = useState<State>("CREATED");
  const [orderNumber, setOrderNumber] = useState<string | null>(null);

  useEffect(() => {
    if (!gp) return;
    let stop = false;
    let tries = 0;
    const tick = async () => {
      try {
        const r = await fetch(`/api/v1/payment-gateways/return-status/${encodeURIComponent(gp)}`);
        if (!r.ok) throw new Error();
        const j = (await r.json()) as {
          status: State;
          orderNumber?: string | null;
        };
        if (stop) return;
        setState(j.status);
        if (j.orderNumber) setOrderNumber(j.orderNumber);
        if (j.status !== "CREATED" && j.status !== "NEEDS_REVIEW") return;
      } catch {
        if (!stop) setState("UNKNOWN");
        return;
      }
      if (++tries < 30 && !stop) setTimeout(tick, 4000);
    };
    void tick();
    return () => {
      stop = true;
    };
  }, [gp]);

  const view =
    state === "SUCCEEDED"
      ? {
          Icon: CheckCircle2,
          title: "Payment received",
          body: orderNumber
            ? `Order #${orderNumber} is paid and sent to the kitchen.`
            : "Your payment is confirmed and your order has been sent to the kitchen.",
        }
      : state === "FAILED" || state === "EXPIRED"
        ? {
            Icon: XCircle,
            title: "Payment was not completed",
            body: "Online payment did not complete or the gateway was unavailable. Please pay cash at the counter or retry.",
          }
        : state === "UNKNOWN" || !gp
          ? {
              Icon: XCircle,
              title: "We could not find this payment",
              body: "Please check with the cashier or return to the order page to pay cash at the counter.",
            }
          : {
              Icon: Clock,
              title: "Confirming your payment…",
              body: "This can take a few seconds. Please keep this page open.",
            };

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      <view.Icon className="h-12 w-12" aria-hidden />
      <h1 className="text-2xl font-semibold" role="status" aria-live="polite">{view.title}</h1>
      <p className="text-sm text-muted-foreground">{view.body}</p>
      {orderNumber && (
        <div className="rounded-lg border border-border bg-card px-4 py-2 text-sm font-medium text-foreground">
          Order #{orderNumber}
        </div>
      )}
      <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
        <Link
          href="/customer/order"
          className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:opacity-90"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          {state === "SUCCEEDED" ? "Back to Self-Order" : "Return & Pay Cash at Counter"}
        </Link>
        <Link
          href="/customer-display"
          className="inline-flex h-10 items-center rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-secondary"
        >
          Order Status Board
        </Link>
      </div>
    </main>
  );
}

export default function PayReturnPage() {
  return (
    <Suspense fallback={null}>
      <Return />
    </Suspense>
  );
}
