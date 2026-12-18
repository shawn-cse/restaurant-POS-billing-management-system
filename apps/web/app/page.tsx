"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { loginSchema, type LoginDto } from "@urbanbite/types";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { useForm } from "react-hook-form";
import {
  AlertCircle,
  ChefHat,
  ClipboardList,
  Copy,
  ExternalLink,
  Loader2,
  MonitorSmartphone,
  QrCode,
  UtensilsCrossed,
} from "lucide-react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { AuthRedirectGate } from "@/components/marketing/auth-redirect-gate";
import { Logo } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { useLogin } from "@/hooks/use-auth";
import { ApiError } from "@/lib/api";

export default function HomePage() {
  const router = useRouter();
  const login = useLogin();
  const [error, setError] = useState<string | null>(null);
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "",
  );
  const [copied, setCopied] = useState(false);
  const selfOrderUrl = origin ? `${origin}/order` : "/order";

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginDto>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = (dto: LoginDto) => {
    setError(null);
    login.mutate(dto, {
      onSuccess: () => {
        router.push("/dashboard");
      },
      onError: (err) => {
        if (err instanceof ApiError && err.status >= 500) {
          setError(
            "The server is having a problem right now. Please try again in a minute."
          );
        } else if (err instanceof ApiError) {
          setError(err.message);
        } else {
          setError(
            "Can't reach the server. Check your connection and try again."
          );
        }
      },
    });
  };

  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center overflow-x-hidden bg-background px-4 py-4 text-center sm:py-6">
      <AuthRedirectGate />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(ellipse_at_top,color-mix(in_oklch,var(--primary),transparent_88%),transparent_70%)]"
      />

      <div className="relative mx-auto w-full max-w-md">
        {/* Logo & Brand Header */}
        <div
          title="UrbanBite"
          className="mx-auto flex w-fit items-center justify-center rounded-2xl border border-border/80 bg-card p-2.5 shadow-sm transition-transform duration-200 hover:scale-105"
        >
          <Logo size={40} />
        </div>
        <p className="mt-3 text-[11px] font-semibold uppercase tracking-[0.25em] text-primary">
          Your restaurant. Your workspace.
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          UrbanBite
        </h1>
        <p className="mx-auto mt-1.5 max-w-sm text-xs leading-5 text-muted-foreground sm:text-sm">
          Your home for orders, tables, kitchen tickets, inventory and daily operations.
        </p>

        <p className="mt-1 text-xs text-muted-foreground">
          Road No 123, Dhaka · Dine-in &amp; Takeaway
        </p>

        {/* Customer Self-Order QR & Links */}
        <div className="mt-4 rounded-2xl border border-primary/25 bg-card/95 p-4 text-left shadow-sm">
          <div className="flex flex-col items-center gap-4 sm:flex-row">
            <div className="shrink-0 rounded-xl border border-border bg-white p-2 shadow-xs">
              <QRCodeSVG value={selfOrderUrl} size={96} level="M" marginSize={1} />
            </div>
            <div className="min-w-0 flex-1 text-center sm:text-left">
              <p className="flex items-center justify-center gap-1.5 text-sm font-semibold text-foreground sm:justify-start">
                <QrCode className="h-4 w-4 text-primary" />
                Customer Self-Order (No Account Needed)
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Scan the QR code or open the link to browse the menu, select a table or takeaway, and pay online or cash.
              </p>
              <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                <Link
                  href="/order"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-medium text-primary-foreground shadow-xs hover:opacity-95"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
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
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-2.5 text-xs font-medium text-foreground hover:bg-secondary"
                >
                  <Copy className="h-3.5 w-3.5" />
                  {copied ? "Copied" : "Copy link"}
                </button>
                <Link
                  href="/customer-display"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border px-2.5 text-xs font-medium text-foreground hover:bg-secondary"
                >
                  <MonitorSmartphone className="h-3.5 w-3.5" />
                  Customer Display
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Embedded Sign In Card */}
        <div className="mt-4 rounded-2xl border border-border bg-card/95 p-5 text-left shadow-sm backdrop-blur-sm sm:p-6">
          <h2 className="text-center text-lg font-semibold tracking-tight text-foreground sm:text-xl">
            Sign in to manage your restaurant
          </h2>

          {/* Login Form */}
          <form onSubmit={handleSubmit(onSubmit)} className="mt-4 flex flex-col gap-3.5">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="email" className="text-xs font-medium">
                Username or email
              </Label>
              <Input
                id="email"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="next"
                title="Enter your username or email address"
                className="h-10 transition-colors focus-visible:ring-2 focus-visible:ring-primary"
                placeholder="Username or email"
                {...register("email")}
              />
              {errors.email && (
                <p className="text-xs text-destructive">{errors.email.message}</p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="password" className="text-xs font-medium">
                Password
              </Label>
              <PasswordInput
                id="password"
                autoComplete="current-password"
                enterKeyHint="go"
                title="Enter your password"
                className="h-10 transition-colors focus-visible:ring-2 focus-visible:ring-primary"
                placeholder="Password"
                {...register("password")}
              />
              {errors.password && (
                <p className="text-xs text-destructive">{errors.password.message}</p>
              )}
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive transition-all"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <Button
              type="submit"
              size="lg"
              title="Click to sign in"
              className="mt-1 h-10 text-sm font-medium cursor-pointer shadow-sm transition-all duration-200 hover:opacity-95 active:scale-[0.99]"
              disabled={login.isPending}
            >
              {login.isPending ? (
                <span className="inline-flex items-center justify-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Signing in…</span>
                </span>
              ) : (
                "Sign in"
              )}
            </Button>
          </form>
        </div>

        {/* Feature Badges */}
        <div className="mt-4 grid grid-cols-3 gap-2 text-xs text-muted-foreground">
          <div
            title="Point of sale terminal for fast billing, takeaway, and dine-in orders"
            className="flex flex-col items-center gap-1 rounded-xl border border-border bg-card/60 p-2.5 transition-all duration-150 hover:border-primary/50 hover:bg-card"
          >
            <UtensilsCrossed className="h-4 w-4 text-primary" />
            <span>Point of sale</span>
          </div>
          <div
            title="Kitchen Display System for live orders and KOT ticket preparation"
            className="flex flex-col items-center gap-1 rounded-xl border border-border bg-card/60 p-2.5 transition-all duration-150 hover:border-primary/50 hover:bg-card"
          >
            <ChefHat className="h-4 w-4 text-primary" />
            <span>Kitchen</span>
          </div>
          <div
            title="Operations management for tables, floor plans, inventory, and staff"
            className="flex flex-col items-center gap-1 rounded-xl border border-border bg-card/60 p-2.5 transition-all duration-150 hover:border-primary/50 hover:bg-card"
          >
            <ClipboardList className="h-4 w-4 text-primary" />
            <span>Operations</span>
          </div>
        </div>

        <p className="mt-3.5 text-xs text-muted-foreground">
          Private, self-hosted restaurant software
        </p>
      </div>
    </main>
  );
}
