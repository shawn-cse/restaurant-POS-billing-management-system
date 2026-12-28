"use client";

import { type AdItem, screenFor } from "@urbanbite/types";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { Suspense, useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { playPaymentReceived } from "@/lib/celebrate";
import { subscribeDisplay, type DisplayState } from "@/lib/customer-display";
import { formatCurrency } from "@/lib/format";

interface View {
  terminal: { id: string; name: string; idleSeconds: number; thankYouSeconds: number; adSlideSeconds: number; adFit: "contain" | "cover" };
  state: DisplayState;
  stateAt: number | null;
  serverTime: number;
  currency: string;
  ads: AdItem[];
}

/**
 * Customer-facing screen.
 *   /customer-display            same browser as the till (a second monitor): follows the POS window next to it.
 *   /customer-display?t=TOKEN    its own device (tablet, mini-PC): reads its state from the server by token and
 *                                plays the business's adverts while idle.
 * Rules (unit-tested in display-machine.spec.ts): an order in progress shows the instant it exists and adverts are
 * removed from the page, never layered over it; an order left alone returns to adverts after the idle time; a
 * payment QR stays up at least three minutes; "thank you" shows for a few seconds.
 */
export default function CustomerDisplayPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-black" />}>
      <Router />
    </Suspense>
  );
}

function Router() {
  const t = useSearchParams().get("t");
  return t ? <ServerDisplay token={t} /> : <LocalDisplay />;
}

// ---- the live order, payment and thank-you pictures (shared) --------------------------------------

interface DisplayBoardOrder {
  orderNumber: string;
  type: string;
  tableName: string | null;
  customerName?: string | null;
  prepMinutes?: number | null;
  estimatedReadyAt?: string | null;
}

interface DisplayBoard {
  restaurantName: string;
  branchName: string;
  address: string;
  currency: string;
  preparing: DisplayBoardOrder[];
  ready: DisplayBoardOrder[];
}

function remainingPrepLabel(o: DisplayBoardOrder, nowMs: number): string | null {
  if (!o.estimatedReadyAt) return null;
  const diffMs = new Date(o.estimatedReadyAt).getTime() - nowMs;
  if (diffMs <= 0) return "00:00";
  const totalSecs = Math.ceil(diffMs / 1000);
  const mins = Math.floor(totalSecs / 60);
  const secs = totalSecs % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function useDisplayBoard(enabled: boolean) {
  const [board, setBoard] = useState<DisplayBoard | null>(null);
  const [connectionState, setConnectionState] = useState<"connecting" | "live" | "offline">("connecting");
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    const load = async () => {
      try {
        const res = await fetch("/api/v1/public/display-board", { cache: "no-store" });
        if (!res.ok) {
          if (active) setConnectionState("offline");
          return;
        }
        const json = (await res.json()) as DisplayBoard;
        if (active) {
          setBoard(json);
          setConnectionState("live");
        }
      } catch {
        if (active) setConnectionState("offline");
      }
    };
    void load();
    const timer = setInterval(() => void load(), 4000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [enabled]);
  return { board, connectionState };
}

function Welcome({
  board,
  connectionState = "live",
}: {
  board: DisplayBoard | null;
  connectionState?: "connecting" | "live" | "offline";
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "",
  );
  const orderUrl = origin ? `${origin}/customer/order` : "";

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-5 py-1">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {board?.restaurantName ?? "UrbanBite"}
          </h1>
          <span className="text-sm text-muted-foreground">
            {board?.address ?? "Rd no. 324 Dhaka"}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${
              connectionState === "live"
                ? "border-success/40 bg-success/10 text-success"
                : connectionState === "offline"
                  ? "border-warning/40 bg-warning/10 text-warning"
                  : "border-border bg-secondary text-muted-foreground"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                connectionState === "live"
                  ? "bg-success"
                  : connectionState === "offline"
                    ? "bg-warning"
                    : "bg-muted-foreground"
              }`}
            />
            {connectionState === "live"
              ? "Live"
              : connectionState === "offline"
                ? "Reconnecting"
                : "Connecting…"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/customer/order"
            className="inline-flex h-9 items-center rounded-lg bg-primary px-3.5 text-xs font-medium text-primary-foreground hover:opacity-95"
          >
            Order Food
          </Link>
          <Link
            href="/"
            className="inline-flex h-9 items-center rounded-lg border border-border px-3 text-xs font-medium text-foreground hover:bg-secondary"
          >
            Home
          </Link>
        </div>
      </div>

      <div className="grid flex-1 grid-cols-1 gap-4 lg:grid-cols-[1fr_1fr_270px]">
        <section className="flex flex-col rounded-2xl border border-border bg-card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-warning">Preparing</h2>
            <span className="rounded-full bg-warning/10 px-2 py-0.5 text-xs font-medium text-warning">
              {board?.preparing.length ?? 0}
            </span>
          </div>
          {board && board.preparing.length > 0 ? (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {board.preparing.map((o) => {
                const eta = remainingPrepLabel(o, nowMs);
                return (
                  <div
                    key={o.orderNumber}
                    className="flex flex-col gap-1 rounded-xl border border-border bg-secondary/40 px-3.5 py-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="whitespace-nowrap text-base font-bold tabular-nums text-foreground">
                        #{o.orderNumber}
                      </span>
                      {eta && (
                        <span className="rounded-full bg-warning/15 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-warning">
                          {eta}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span className="truncate font-medium">
                        {o.customerName || "Guest"}
                      </span>
                      <span className="shrink-0">
                        {o.tableName ?? o.type.replaceAll("_", " ")}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="m-auto text-sm text-muted-foreground">No orders currently preparing</p>
          )}
        </section>

        <section className="flex flex-col rounded-2xl border border-success/40 bg-success/5 p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-success">Ready to Collect</h2>
            <span className="rounded-full bg-success/15 px-2 py-0.5 text-xs font-medium text-success">
              {board?.ready.length ?? 0}
            </span>
          </div>
          {board && board.ready.length > 0 ? (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {board.ready.map((o) => (
                <div
                  key={o.orderNumber}
                  className="flex flex-col gap-1 rounded-xl border border-success/40 bg-success/15 px-3.5 py-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="whitespace-nowrap text-base font-bold tabular-nums text-success">
                      #{o.orderNumber}
                    </span>
                    <span className="rounded-full bg-success/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-success">
                      Ready
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs text-foreground/80">
                    <span className="truncate font-medium">
                      {o.customerName || "Guest"}
                    </span>
                    <span className="shrink-0">
                      {o.tableName ?? o.type.replaceAll("_", " ")}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="m-auto text-sm text-muted-foreground">Waiting for ready orders</p>
          )}
        </section>

        <aside className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-border bg-card p-5 text-center">
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">
            Order From Your Phone
          </p>
          {orderUrl ? (
            <div className="rounded-xl border border-border bg-white p-3 shadow-xs">
              <QRCodeSVG value={orderUrl} size={156} level="M" marginSize={1} />
            </div>
          ) : (
            <div className="h-[180px] w-[180px] rounded-xl bg-secondary" />
          )}
          <div>
            <p className="text-xs font-medium text-foreground">Scan QR or visit</p>
            <p className="mt-0.5 break-all font-mono text-[11px] text-muted-foreground">
              {orderUrl || "/customer/order"}
            </p>
          </div>
          <p className="text-[11px] text-muted-foreground">
            Dine-in &amp; Takeaway · Online Pay or Cash
          </p>
        </aside>
      </div>
    </div>
  );
}

function OrderScreen({
  state,
  currency,
  board,
  connectionState,
}: {
  state: DisplayState;
  currency: string;
  board: DisplayBoard | null;
  connectionState?: "connecting" | "live" | "offline";
}) {
  const money = (v: number) => formatCurrency(v, currency);
  if (state.kind === "cart") {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col" data-screen="order">
        <p className="mb-6 text-2xl font-semibold">Your order</p>
        <ul className="flex flex-1 flex-col divide-y divide-border">
          {state.lines.map((l, i) => (
            <li key={i} className="flex items-baseline justify-between gap-6 py-4 text-3xl">
              <span>
                <span className="mr-4 text-muted-foreground">{l.quantity}×</span>
                {l.name}
              </span>
              <span className="tabular-nums">{money(l.total)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-6 flex items-baseline justify-between border-t-2 border-foreground pt-6 text-5xl font-semibold">
          <span>Total</span>
          <span className="tabular-nums">{money(state.subtotal)}</span>
        </div>
      </div>
    );
  }
  if (state.kind === "upi") {
    return (
      <div className="m-auto flex flex-col items-center text-center" data-screen="pay">
        <p className="text-3xl text-muted-foreground">Scan to pay</p>
        <p className="mt-2 text-7xl font-semibold tabular-nums tracking-tight">{money(state.total)}</p>
        <div className="mt-8 rounded-3xl bg-white p-6 shadow-xl">
          <QRCodeSVG value={state.uri} size={320} level="M" marginSize={1} />
        </div>
        <p className="mt-6 text-xl text-muted-foreground">Pay {state.payee ? `to ${state.payee} ` : ""}with GPay, PhonePe, Paytm or any UPI app</p>
      </div>
    );
  }
  if (state.kind === "paid") {
    return (
      <div className="m-auto text-center" data-screen="thanks">
        <p className="text-6xl font-semibold tracking-tight">Thank you!</p>
        <p className="mt-4 text-3xl tabular-nums text-muted-foreground">{money(state.total)} paid</p>
      </div>
    );
  }
  return <Welcome board={board} connectionState={connectionState} />;
}

// ---- same browser as the till ---------------------------------------------------------------------------

function LocalDisplay() {
  const [state, setState] = useState<DisplayState>({ kind: "idle" });
  useEffect(() => subscribeDisplay(setState), []);
  const { board, connectionState } = useDisplayBoard(state.kind === "idle");
  const currency = board?.currency ?? "BDT";

  // Chime when the payment lands. Browsers only allow audio after a click on the page.
  const [soundOn, setSoundOn] = useState(false);
  useEffect(() => {
    if (state.kind === "paid" && soundOn) playPaymentReceived(formatCurrency(state.total, currency));
  }, [state, soundOn, currency]);

  // After "paid", fall back to the welcome screen for the next guest.
  useEffect(() => {
    if (state.kind !== "paid") return;
    const t = setTimeout(() => setState({ kind: "idle" }), 8000);
    return () => clearTimeout(t);
  }, [state]);

  return (
    <main className="relative flex min-h-screen flex-col bg-background p-6 text-foreground sm:p-10" onClick={() => setSoundOn(true)}>
      {!soundOn && <p className="fixed right-4 bottom-4 rounded-full border border-border bg-card/90 px-3 py-1 text-xs text-muted-foreground backdrop-blur">Tap anywhere to enable payment sound</p>}
      <OrderScreen state={state} currency={currency} board={board} connectionState={connectionState} />
    </main>
  );
}

// ---- its own device: reads the server, plays adverts while idle -------------------------------------------

const POLL_MS = 1000;

function ServerDisplay({ token }: { token: string }) {
  const [view, setView] = useState<View | null>(null);
  const [error, setError] = useState<"missing" | "offline" | null>(null);
  const [lastOk, setLastOk] = useState(0);
  // server clock minus this device's clock, so a wrong tablet clock cannot confuse "how old is this order"
  const [offset, setOffset] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    try {
      const sent = Date.now();
      const res = await fetch(`/api/v1/public/display/${encodeURIComponent(token)}`, { cache: "no-store" });
      if (res.status === 404) return setError("missing");
      if (!res.ok) throw new Error(String(res.status));
      const v = (await res.json()) as View;
      setOffset(v.serverTime - (sent + Date.now()) / 2);
      setView(v);
      setError(null);
      setLastOk(Date.now());
    } catch {
      setError("offline"); // keep showing the last picture; do not blank the screen
    }
  }, [token]);

  useEffect(() => {
    const first = setTimeout(() => void load(), 0);
    const i = setInterval(() => void load(), POLL_MS);
    const c = setInterval(() => setNow(Date.now()), 500);
    return () => { clearTimeout(first); clearInterval(i); clearInterval(c); };
  }, [load]);

  if (error === "missing") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background p-10 text-center">
        <div><p className="text-3xl font-semibold">This screen is not set up</p><p className="mt-2 text-muted-foreground">Open Settings &gt; Customer screen in UrbanBite and copy this screen&rsquo;s link again.</p></div>
      </main>
    );
  }
  if (!view) return <main className="flex min-h-screen items-center justify-center bg-black text-white/60">Connecting…</main>;

  const screen = screenFor(view.state, view.stateAt, now + offset, view.terminal);
  const stale = now - lastOk > 6000;

  return (
    <main className={`relative flex min-h-screen flex-col ${screen === "ads" ? "bg-black p-0" : "bg-background p-10 text-foreground"}`} data-screen-kind={screen}>
      {screen === "ads" ? <AdLoop ads={view.ads} slide={view.terminal.adSlideSeconds} fit={view.terminal.adFit} /> : <OrderScreen state={view.state} currency={view.currency} board={null} />}
      {stale && (
        <p role="status" className="absolute bottom-3 right-3 rounded-full bg-amber-500/90 px-3 py-1 text-xs font-medium text-black">
          Reconnecting… showing the last picture
        </p>
      )}
    </main>
  );
}

// Adverts. Mounted only while the screen is idle, so a live order replaces it in the same frame: there is nothing
// to wait for and nothing layered on top. The next picture is fetched ahead; a picture or video that fails to load
// is skipped after a moment rather than leaving a blank screen.
function AdLoop({ ads, slide, fit }: { ads: AdItem[]; slide: number; fit: "contain" | "cover" }) {
  const [i, setI] = useState(0);
  const list = ads;
  const cur = list.length ? list[i % list.length] : null;
  const next = useCallback(() => setI((v) => v + 1), []);

  useEffect(() => {
    if (!cur) return;
    if (cur.kind === "VIDEO") {
      const guard = setTimeout(next, 5 * 60_000); // a stuck video never holds the screen for more than five minutes
      return () => clearTimeout(guard);
    }
    const t = setTimeout(next, (cur.durationSec ?? slide) * 1000);
    return () => clearTimeout(t);
  }, [cur, slide, next]);

  useEffect(() => {
    // Warm the cache with the next picture.
    const n = list.length > 1 ? list[(i + 1) % list.length] : null;
    if (n && n.kind === "IMAGE") new Image().src = n.url;
  }, [i, list]);

  if (!cur) return <Welcome board={null} />;
  const cls = `h-screen w-screen ${fit === "cover" ? "object-cover" : "object-contain"}`;
  return cur.kind === "VIDEO" ? (
    <video key={cur.id + i} src={cur.url} className={cls} autoPlay muted playsInline onEnded={next} onError={() => setTimeout(next, 1500)} data-ad="video" />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element
    <img key={cur.id + i} src={cur.url} alt={cur.title ?? ""} className={cls} onError={() => setTimeout(next, 1500)} data-ad="image" />
  );
}
