"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { loginSchema, type LoginDto } from "@urbanbite/types";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { useForm } from "react-hook-form";
import {
  AlertCircle,
  ArrowLeft,
  Copy,
  ExternalLink,
  Loader2,
  MonitorSmartphone,
  QrCode,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { Logo } from "@/components/layout/logo";
import { FeedbackBubbleWidget } from "@/components/customer/feedback-bubble-widget";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import { useLogin } from "@/hooks/use-auth";
import { useDemoInfo } from "@/hooks/use-demo";
import { ApiError } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const login = useLogin();
  const { data: demo } = useDemoInfo();
  // Shown inline under the form (a toast vanishes before it can be read).
  const [error, setError] = useState<string | null>(null);
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "",
  );
  const [copied, setCopied] = useState(false);
  const selfOrderUrl = origin ? `${origin}/customer/order` : "/customer/order";
  const prefersReducedMotion = useReducedMotion();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginDto>({ resolver: zodResolver(loginSchema) });

  const onSubmit = (dto: LoginDto) => {
    setError(null);
    login.mutate(dto, {
      onSuccess: () => {
        router.push("/dashboard");
      },
      onError: (err) => {
        if (err instanceof ApiError && err.status >= 500) {
          setError("The server is having a problem right now. Please try again in a minute.");
        } else if (err instanceof ApiError) {
          setError(err.message);
        } else {
          setError("Can't reach the server. Check your connection and try again.");
        }
      },
    });
  };

  return (
    <main className="relative flex min-h-dvh flex-1 items-center justify-center overflow-x-hidden bg-background px-4 py-6 sm:px-6">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[420px] bg-[radial-gradient(50%_50%_at_50%_0%,color-mix(in_oklch,var(--primary),transparent_90%),transparent)]"
      />
      <motion.div
        initial={prefersReducedMotion ? false : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        className="grid w-full max-w-4xl grid-cols-1 items-stretch gap-6 lg:grid-cols-[1fr_360px]"
      >
        {/* Left: Staff Sign-In Card */}
        <section className="flex flex-col justify-between rounded-2xl border border-border bg-card/95 p-6 shadow-sm">
          <div>
            <div className="flex items-center justify-between">
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Home
              </Link>
              <span className="text-xs text-muted-foreground">Road No 123, Dhaka</span>
            </div>

            <div className="mt-5 flex items-center gap-3">
              <Logo size={40} />
              <div>
                <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                  UrbanBite Staff Login
                </h1>
                <p className="text-xs text-muted-foreground">Sign in to manage POS, KDS &amp; operations</p>
              </div>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="mt-6 flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="email">Username or email</Label>
                <Input
                  id="email"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="next"
                  autoFocus
                  className="h-11"
                  placeholder="Username or email (e.g. admin)"
                  {...register("email")}
                />
                {errors.email && (
                  <p className="text-xs text-destructive">{errors.email.message}</p>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="password">Password</Label>
                <PasswordInput
                  id="password"
                  autoComplete="current-password"
                  enterKeyHint="go"
                  className="h-11"
                  placeholder="Your password"
                  {...register("password")}
                />
                {errors.password && (
                  <p className="text-xs text-destructive">{errors.password.message}</p>
                )}
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <Button
                type="submit"
                title="Sign in to your account"
                className="mt-1 h-11 text-base font-semibold transition-all duration-200 hover:opacity-95 active:scale-[0.99] cursor-pointer"
                disabled={login.isPending}
              >
                {login.isPending ? (
                  <span className="inline-flex items-center justify-center gap-2">
                    <Loader2 className="h-5 w-5 animate-spin" />
                    <span>Signing in…</span>
                  </span>
                ) : (
                  "Sign in"
                )}
              </Button>
              {demo?.demo && (
                <Link
                  href="/demo"
                  className="inline-flex h-11 items-center justify-center rounded-lg border border-border text-sm font-medium hover:bg-muted"
                >
                  Try the live demo (no password)
                </Link>
              )}
            </form>
          </div>

          <p className="mt-5 border-t border-border pt-4 text-center text-xs text-muted-foreground">
            New restaurant?{" "}
            <Link href="/signup" className="font-medium text-foreground hover:underline">
              Create an account
            </Link>
          </p>
        </section>

        {/* Right: Customer Self-Order QR Card */}
        <aside className="flex flex-col justify-between gap-4 rounded-2xl border border-primary/25 bg-card/95 p-6 shadow-sm">
          <div>
            <p className="flex items-center gap-1.5 text-base font-semibold text-foreground">
              <QrCode className="h-4 w-4 text-primary" />
              Customer Self-Order
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Guests scan this QR code or open the link to order Dine-in or Takeaway and pay online or cash.
            </p>

            <div className="mt-5 flex flex-col items-center rounded-xl border border-border bg-background/60 p-4 text-center">
              <div className="rounded-xl border border-border bg-white p-2.5 shadow-xs">
                <QRCodeSVG value={selfOrderUrl} size={148} level="M" marginSize={1} />
              </div>
              <p className="mt-3 break-all font-mono text-[11px] text-muted-foreground">
                {selfOrderUrl}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Link
              href="/customer/order"
              className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground hover:opacity-95"
            >
              <ExternalLink className="h-4 w-4" />
              Order Food
            </Link>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  void navigator.clipboard?.writeText(selfOrderUrl).then(() => {
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                  })
                }
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-border px-2 text-xs font-medium hover:bg-secondary"
              >
                <Copy className="h-3.5 w-3.5" />
                {copied ? "Copied" : "Copy link"}
              </button>
              <Link
                href="/customer-display"
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-border px-2 text-xs font-medium hover:bg-secondary"
              >
                <MonitorSmartphone className="h-3.5 w-3.5" />
                Display
              </Link>
            </div>
          </div>
        </aside>
      </motion.div>
      <FeedbackBubbleWidget />
    </main>
  );
}
