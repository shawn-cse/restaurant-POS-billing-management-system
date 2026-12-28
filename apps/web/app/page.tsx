"use client";

import {
  ArrowRight,
  ChefHat,
  ClipboardList,
  Copy,
  ExternalLink,
  LogIn,
  MonitorSmartphone,
  QrCode,
  UtensilsCrossed,
} from "lucide-react";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Logo } from "@/components/layout/logo";
import { AuthRedirectGate } from "@/components/marketing/auth-redirect-gate";
import { FeedbackBubbleWidget } from "@/components/customer/feedback-bubble-widget";

export default function HomePage() {
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "",
  );
  const [copied, setCopied] = useState(false);
  const selfOrderUrl = origin ? `${origin}/customer/order` : "/customer/order";

  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center overflow-x-hidden bg-background px-4 py-6 sm:px-6 lg:px-8">
      <AuthRedirectGate />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(ellipse_at_top,color-mix(in_oklch,var(--primary),transparent_88%),transparent_70%)]"
      />

      <div className="relative mx-auto flex w-full max-w-5xl flex-col gap-6">
        {/* Compact Brand Header */}
        <header className="flex flex-col items-center text-center">
          <div className="flex items-center gap-3">
            <div
              title="UrbanBite"
              className="flex items-center justify-center rounded-2xl border border-border/80 bg-card p-2 shadow-sm"
            >
              <Logo size={38} />
            </div>
            <div className="text-left">
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-primary">
                Your restaurant. Your workspace.
              </p>
              <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                UrbanBite
              </h1>
            </div>
          </div>
          <p className="mt-2 text-xs text-muted-foreground sm:text-sm">
            Road No 123, Dhaka · Dine-in &amp; Takeaway · Self-Order, POS &amp; Kitchen Management
          </p>
        </header>

        {/* Left & Right Two-Column Layout */}
        <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
          {/* Left Column: Customer Self-Order */}
          <section
            aria-label="Customer Self-Order"
            className="flex flex-col justify-between gap-5 rounded-2xl border border-primary/25 bg-card/95 p-6 shadow-sm"
          >
            <div>
              <div className="flex items-center gap-2 text-base font-semibold text-foreground sm:text-lg">
                <QrCode className="h-5 w-5 text-primary" />
                <h2>Customer Self-Order</h2>
              </div>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Scan the QR code or click Order Food to browse the menu, select your Dine-in table or Takeaway, build your order, and pay online or cash at counter.
              </p>

              <div className="mt-5 flex flex-col items-center gap-5 rounded-xl border border-border bg-background/60 p-4 sm:flex-row">
                <div className="shrink-0 rounded-xl border border-border bg-white p-2.5 shadow-xs">
                  <QRCodeSVG value={selfOrderUrl} size={136} level="M" marginSize={1} />
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-2.5 text-center sm:text-left">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                      Direct Self-Order Link
                    </p>
                    <p className="mt-0.5 break-all font-mono text-xs text-muted-foreground">
                      {selfOrderUrl}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                    <Link
                      href="/customer/order"
                      className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground shadow-xs hover:opacity-95"
                    >
                      <ExternalLink className="h-4 w-4" />
                      Order Food
                    </Link>
                    <button
                      type="button"
                      onClick={() =>
                        void navigator.clipboard?.writeText(selfOrderUrl).then(() => {
                          setCopied(true);
                          setTimeout(() => setCopied(false), 1500);
                        })
                      }
                      className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-medium text-foreground hover:bg-secondary"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      {copied ? "Copied" : "Copy link"}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
              <span className="text-xs text-muted-foreground">
                Live order board for guests:
              </span>
              <Link
                href="/customer-display"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-medium text-foreground hover:bg-secondary"
              >
                <MonitorSmartphone className="h-3.5 w-3.5 text-primary" />
                Open Customer Display
              </Link>
            </div>
          </section>

          {/* Right Column: Staff & Admin Portal */}
          <section
            aria-label="Staff Portal"
            className="flex flex-col justify-between gap-5 rounded-2xl border border-border bg-card/95 p-6 shadow-sm"
          >
            <div>
              <div className="flex items-center gap-2 text-base font-semibold text-foreground sm:text-lg">
                <LogIn className="h-5 w-5 text-primary" />
                <h2>Staff &amp; Management Login</h2>
              </div>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Sign in to access Cashier POS billing, Kitchen Display (KDS), Customer Profiles, Marketing &amp; Loyalty, and Payment Gateway settings.
              </p>

              <div className="mt-5 grid grid-cols-3 gap-2.5 text-xs text-muted-foreground">
                <div className="flex flex-col items-center gap-1.5 rounded-xl border border-border bg-background/60 p-3 text-center">
                  <UtensilsCrossed className="h-4 w-4 text-primary" />
                  <span className="font-medium text-foreground">POS Billing</span>
                  <span className="text-[11px]">Dine-in &amp; Takeaway</span>
                </div>
                <div className="flex flex-col items-center gap-1.5 rounded-xl border border-border bg-background/60 p-3 text-center">
                  <ChefHat className="h-4 w-4 text-primary" />
                  <span className="font-medium text-foreground">Kitchen Display</span>
                  <span className="text-[11px]">Live KOT tickets</span>
                </div>
                <div className="flex flex-col items-center gap-1.5 rounded-xl border border-border bg-background/60 p-3 text-center">
                  <ClipboardList className="h-4 w-4 text-primary" />
                  <span className="font-medium text-foreground">Operations</span>
                  <span className="text-[11px]">Tables &amp; Reports</span>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <Link
                href="/login"
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-base font-semibold text-primary-foreground shadow-sm transition-all hover:opacity-95 active:scale-[0.99]"
              >
                <LogIn className="h-4 w-4" />
                Staff Login
                <ArrowRight className="h-4 w-4" />
              </Link>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Roles: Owner · Cashier · Kitchen · Waiter</span>
                <Link href="/signup" className="font-medium text-foreground hover:underline">
                  Create account
                </Link>
              </div>
            </div>
          </section>
        </div>
      </div>
      <FeedbackBubbleWidget />
    </main>
  );
}
