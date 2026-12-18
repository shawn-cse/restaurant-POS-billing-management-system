"use client";

import { CheckCircle2, Globe, ShieldAlert, XCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "@/lib/toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useBranch } from "@/hooks/use-branch";
import {
  useGatewayActions,
  useGatewayCatalog,
  useRecentGatewayPayments,
  type GatewayProvider,
} from "@/hooks/use-payment-gateways";
import { useSettings } from "@/hooks/use-settings";
import { ApiError } from "@/lib/api";
import { formatCurrency } from "@/lib/format";
import { fromMinorUnits } from "@/lib/money-units";

const errMsg = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong");

function ProviderCard({ provider, country }: { provider: GatewayProvider; country: string }) {
  const actions = useGatewayActions();
  const conn = provider.connection;
  const activeMode = conn?.mode ?? "TEST";
  const [creds, setCreds] = useState<Record<string, string>>({});
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  const savedKeys = activeMode === "LIVE" ? conn?.liveKeys ?? [] : conn?.testKeys ?? [];

  const handleSave = () => {
    actions.save.mutate(
      { provider: provider.key, country, mode: activeMode, credentials: creds },
      {
        onSuccess: () => {
          setCreds({});
          toast.success(`${provider.name} credentials saved`);
        },
        onError: (e) => toast.error(errMsg(e)),
      },
    );
  };

  const handleTest = () => {
    setTestResult(null);
    actions.test.mutate(
      { provider: provider.key, mode: activeMode },
      {
        onSuccess: (res) => {
          setTestResult({ ok: res.ok, message: res.message });
          if (res.ok) toast.success(res.message);
          else toast.error(res.message);
        },
        onError: (e) => {
          const msg = errMsg(e);
          setTestResult({ ok: false, message: msg });
          toast.error(msg);
        },
      },
    );
  };

  const handleToggleEnabled = () => {
    const next = !(conn?.enabled ?? false);
    actions.setEnabled.mutate(
      { provider: provider.key, enabled: next },
      {
        onSuccess: () => toast.success(`${provider.name} ${next ? "enabled" : "disabled"}`),
        onError: (e) => toast.error(errMsg(e)),
      },
    );
  };

  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Globe className="h-4 w-4 text-primary" />
            <h3 className="text-base font-semibold text-foreground">{provider.name} Online Payment</h3>
            {conn?.enabled ? (
              <Badge variant="default">Active</Badge>
            ) : (
              <Badge variant="secondary">Disabled</Badge>
            )}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Customers can pay online using bKash, Nagad, Rocket, Visa, Mastercard, or Net Banking from the self-order page.
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          variant={conn?.enabled ? "outline" : "default"}
          onClick={handleToggleEnabled}
          disabled={!conn || actions.setEnabled.isPending}
        >
          {conn?.enabled ? "Disable" : "Enable"}
        </Button>
      </div>

      {provider.integrated && provider.fields.length > 0 && (
        <div className="flex flex-col gap-3 rounded-lg border border-border bg-card/50 p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            {provider.fields.map((field) => {
              const hasSaved = savedKeys.includes(field.key);
              return (
                <div key={field.key} className="flex flex-col gap-1">
                  <Label htmlFor={`${provider.key}-${field.key}`} className="text-xs">
                    {field.label} {hasSaved && <span className="text-success">(configured)</span>}
                  </Label>
                  <Input
                    id={`${provider.key}-${field.key}`}
                    type={field.secret ? "password" : "text"}
                    placeholder={hasSaved ? "Leave blank to keep saved value" : field.help || field.key}
                    value={creds[field.key] ?? ""}
                    onChange={(e) => setCreds({ ...creds, [field.key]: e.target.value })}
                  />
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" onClick={handleSave} disabled={actions.save.isPending}>
              {actions.save.isPending ? "Saving…" : "Save Credentials"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleTest}
              disabled={!conn || actions.test.isPending}
            >
              {actions.test.isPending ? "Verifying…" : "Verify Connection"}
            </Button>
          </div>
          {testResult && (
            <p className={`flex items-center gap-1.5 text-xs ${testResult.ok ? "text-success" : "text-destructive"}`}>
              {testResult.ok ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
              {testResult.message}
            </p>
          )}
          {conn?.lastError && !testResult && (
            <p className="flex items-center gap-1.5 text-xs text-warning">
              <ShieldAlert className="h-4 w-4" /> {conn.lastError}
            </p>
          )}
        </div>
      )}
    </Card>
  );
}

export default function PaymentGatewaysPage() {
  const { branchId } = useBranch();
  const settings = useSettings(branchId);
  const country = settings.data?.branch.country ?? "BD";

  const catalog = useGatewayCatalog(country);
  const recent = useRecentGatewayPayments();
  const completedOrActive = (recent.data ?? []).filter((p) => p.status !== "FAILED");

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-lg font-semibold">Online Payment</h2>
        <p className="text-xs text-muted-foreground">
          SSLCommerz online payment for customer self-orders. Cash and Bank/Card counter payments stay available even when offline.
        </p>
      </div>

      {catalog.isLoading ? (
        <Skeleton className="h-40" />
      ) : catalog.data ? (
        <div className="flex flex-col gap-4">
          {catalog.data.providers.map((p) => (
            <ProviderCard key={p.key} provider={p} country={country} />
          ))}
        </div>
      ) : null}

      <Card className="flex flex-col gap-3 p-5">
        <h3 className="text-base font-semibold">Recent Online Payments</h3>
        {recent.isLoading ? (
          <Skeleton className="h-24" />
        ) : completedOrActive.length > 0 ? (
          <div className="divide-y divide-border text-sm">
            {completedOrActive.slice(0, 15).map((p) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <p className="font-medium text-foreground">
                    {p.provider.toUpperCase()} · {formatCurrency(fromMinorUnits(p.amountMinor, p.currency), p.currency)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Order {p.orderId.slice(-8)} · {new Date(p.createdAt).toLocaleString()}
                  </p>
                </div>
                <Badge variant={p.status === "SUCCEEDED" ? "default" : "secondary"}>
                  {p.status}
                </Badge>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">No online payments recorded yet.</p>
        )}
      </Card>
    </div>
  );
}
