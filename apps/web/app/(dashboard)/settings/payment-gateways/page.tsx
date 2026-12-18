"use client";

import { CheckCircle2, FlaskConical, Globe, ShieldAlert, XCircle } from "lucide-react";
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
  useGatewayCountries,
  useRecentGatewayPayments,
  type GatewayMode,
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
  const [modeOverride, setModeOverride] = useState<GatewayMode | null>(null);
  const mode = modeOverride ?? conn?.mode ?? "TEST";
  const [creds, setCreds] = useState<Record<string, string>>({});
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  const savedKeys = mode === "LIVE" ? conn?.liveKeys ?? [] : conn?.testKeys ?? [];

  const handleSave = () => {
    actions.save.mutate(
      { provider: provider.key, country, mode, credentials: creds },
      {
        onSuccess: () => {
          setCreds({});
          toast.success(`${provider.name} ${mode} credentials saved`);
        },
        onError: (e) => toast.error(errMsg(e)),
      },
    );
  };

  const handleTest = () => {
    setTestResult(null);
    actions.test.mutate(
      { provider: provider.key, mode },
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

  const handleSwitchMode = (target: GatewayMode) => {
    if (target === "LIVE") {
      const reply = prompt("Type LIVE to switch this gateway from Sandbox/Test to Live charges:");
      if (reply !== "LIVE") return;
      actions.setMode.mutate(
        { provider: provider.key, mode: "LIVE", confirm: "LIVE" },
        {
          onSuccess: () => toast.success(`${provider.name} switched to LIVE mode`),
          onError: (e) => toast.error(errMsg(e)),
        },
      );
      return;
    }
    actions.setMode.mutate(
      { provider: provider.key, mode: "TEST" },
      {
        onSuccess: () => toast.success(`${provider.name} switched to TEST mode`),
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
            <h3 className="text-base font-semibold text-foreground">{provider.name}</h3>
            {conn?.enabled ? (
              <Badge variant="default">Active</Badge>
            ) : (
              <Badge variant="secondary">Disabled</Badge>
            )}
            <Badge variant="outline">
              {conn?.mode === "LIVE" ? "LIVE" : "SANDBOX / TEST"}
            </Badge>
          </div>
          {provider.notes && <p className="mt-1 text-xs text-muted-foreground">{provider.notes}</p>}
          {provider.key === "sslcommerz" && (
            <p className="mt-1 text-xs text-muted-foreground">
              Sandbox Store ID: <code>pos6b19658728c1e</code> · Store Password: saved encrypted on server
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => handleSwitchMode(conn?.mode === "LIVE" ? "TEST" : "LIVE")}
            disabled={!conn || actions.setMode.isPending}
          >
            Switch to {conn?.mode === "LIVE" ? "Test" : "Live"}
          </Button>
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
      </div>

      {provider.integrated && provider.fields.length > 0 && (
        <div className="flex flex-col gap-3 rounded-lg border border-border bg-card/50 p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <FlaskConical className="h-3.5 w-3.5" />
            Editing {mode} credentials
            <div className="ml-auto flex gap-1">
              {(["TEST", "LIVE"] as GatewayMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setModeOverride(m)}
                  className={`rounded px-2 py-0.5 text-xs ${mode === m ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {provider.fields.map((field) => {
              const hasSaved = savedKeys.includes(field.key);
              return (
                <div key={field.key} className="flex flex-col gap-1">
                  <Label htmlFor={`${provider.key}-${field.key}`} className="text-xs">
                    {field.label} {hasSaved && <span className="text-success">(saved)</span>}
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
              {actions.save.isPending ? "Saving…" : `Save ${mode} Credentials`}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleTest}
              disabled={!conn || actions.test.isPending}
            >
              {actions.test.isPending ? "Testing…" : `Test ${mode} Connection`}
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
              <ShieldAlert className="h-4 w-4" /> Last check: {conn.lastError}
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
  const countries = useGatewayCountries();
  const [countryOverride, setCountryOverride] = useState<string | null>(null);
  const country = countryOverride ?? settings.data?.branch.country ?? "BD";

  const catalog = useGatewayCatalog(country);
  const recent = useRecentGatewayPayments();

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Online Payment Gateways</h2>
          <p className="text-xs text-muted-foreground">
            Configure SSLCommerz Sandbox or Live payment gateways for QR self-orders and POS checkout links.
          </p>
        </div>
        <select
          aria-label="Country"
          value={country}
          onChange={(e) => setCountryOverride(e.target.value)}
          className="h-10 rounded-lg border border-border bg-background px-3 text-sm"
        >
          {countries.data?.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name} ({c.code})
            </option>
          )) ?? <option value="BD">Bangladesh (BD)</option>}
        </select>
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
        <h3 className="text-base font-semibold">Recent Online Gateway Attempts</h3>
        {recent.isLoading ? (
          <Skeleton className="h-24" />
        ) : recent.data && recent.data.length > 0 ? (
          <div className="divide-y divide-border text-sm">
            {recent.data.slice(0, 15).map((p) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <p className="font-medium text-foreground">
                    {p.provider.toUpperCase()} · {formatCurrency(fromMinorUnits(p.amountMinor, p.currency), p.currency)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Order {p.orderId.slice(-8)} · {new Date(p.createdAt).toLocaleString()}
                    {p.note ? ` · ${p.note}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{p.mode}</Badge>
                  <Badge variant={p.status === "SUCCEEDED" ? "default" : p.status === "FAILED" ? "destructive" : "secondary"}>
                    {p.status}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">No gateway payment attempts yet.</p>
        )}
      </Card>
    </div>
  );
}
