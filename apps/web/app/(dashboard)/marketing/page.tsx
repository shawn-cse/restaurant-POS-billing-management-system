"use client";

import { Download, Gift, Star } from "lucide-react";
import { useState } from "react";
import { toast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useBranch } from "@/hooks/use-branch";
import {
  useAudience,
  useCampaigns,
  useCoupons,
  useLoyalty,
  useMarketingActions,
  usePromotions,
} from "@/hooks/use-marketing";
import { ApiError } from "@/lib/api";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";

const errMsg = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong");
const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const TABS = ["coupons", "happy hour", "campaigns", "loyalty & rewards"] as const;
type Tab = (typeof TABS)[number];
const discountText = (kind: string, value: string) => (kind === "PERCENT" ? `${Number(value)}% off` : `${formatCurrency(value)} off`);

function Coupons({ branchId }: { branchId: string | null }) {
  const { data, isLoading } = useCoupons(branchId);
  const { createCoupon, couponActive, deleteCoupon } = useMarketingActions(branchId);
  const [f, setF] = useState({ code: "", kind: "PERCENT", value: "", minOrderAmount: "", usageLimit: "" });

  const submit = () => {
    createCoupon.mutate(
      {
        code: f.code,
        kind: f.kind,
        value: Number(f.value),
        minOrderAmount: f.minOrderAmount ? Number(f.minOrderAmount) : 0,
        usageLimit: f.usageLimit ? Number(f.usageLimit) : undefined,
      },
      {
        onSuccess: () => {
          toast.success("Coupon created");
          setF({ ...f, code: "", value: "", minOrderAmount: "", usageLimit: "" });
        },
        onError: (e) => toast.error(errMsg(e)),
      },
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <Card className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6">
        <Input placeholder="CODE" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} />
        <select aria-label="Type" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })} className="rounded-lg border border-border bg-background px-2 py-2 text-sm">
          <option value="PERCENT">Percent</option>
          <option value="FLAT">Flat amount</option>
        </select>
        <Input placeholder="Value" inputMode="decimal" value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} />
        <Input placeholder="Min order" inputMode="decimal" value={f.minOrderAmount} onChange={(e) => setF({ ...f, minOrderAmount: e.target.value })} />
        <Input placeholder="Max uses" inputMode="numeric" value={f.usageLimit} onChange={(e) => setF({ ...f, usageLimit: e.target.value })} />
        <Button onClick={submit} disabled={createCoupon.isPending}>Create</Button>
      </Card>
      <Card className="flex flex-col divide-y divide-border p-2">
        {isLoading ? (
          <Skeleton className="m-4 h-12" />
        ) : data && data.length > 0 ? (
          data.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
              <div>
                <p className={cn("font-mono font-medium", !c.isActive && "text-muted-foreground line-through")}>{c.code}</p>
                <p className="text-xs text-muted-foreground">
                  {discountText(c.kind, c.value)}
                  {Number(c.minOrderAmount) > 0 && ` · min ${formatCurrency(c.minOrderAmount)}`}
                  {` · used ${c.usedCount}${c.usageLimit ? ` / ${c.usageLimit}` : ""}`}
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    couponActive.mutate(
                      { id: c.id, isActive: !c.isActive },
                      {
                        onSuccess: () => toast.success(`Coupon ${c.code} ${c.isActive ? "disabled" : "enabled"}`),
                        onError: (e) => toast.error(errMsg(e)),
                      },
                    )
                  }
                >
                  {c.isActive ? "Disable" : "Enable"}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    confirm(`Delete coupon ${c.code}?`) &&
                    deleteCoupon.mutate(c.id, {
                      onSuccess: () => toast.success(`Coupon ${c.code} deleted`),
                      onError: (e) => toast.error(errMsg(e)),
                    })
                  }
                >
                  Delete
                </Button>
              </div>
            </div>
          ))
        ) : (
          <p className="p-6 text-center text-sm text-muted-foreground">No coupons yet.</p>
        )}
      </Card>
      <p className="text-xs text-muted-foreground">
        Cashiers enter a code at checkout. A coupon never stacks with a happy-hour discount — the bigger one applies.
      </p>
    </div>
  );
}

function HappyHour({ branchId }: { branchId: string | null }) {
  const { data, isLoading } = usePromotions(branchId);
  const { createPromotion, promotionActive, deletePromotion } = useMarketingActions(branchId);
  const [f, setF] = useState({ name: "", kind: "PERCENT", value: "", start: "16:00", end: "19:00", days: [1, 2, 3, 4, 5] as number[] });
  const toggleDay = (d: number) => setF({ ...f, days: f.days.includes(d) ? f.days.filter((x) => x !== d) : [...f.days, d] });

  const submit = () =>
    createPromotion.mutate(
      { name: f.name, kind: f.kind, value: Number(f.value), daysOfWeek: f.days, startTime: f.start, endTime: f.end },
      {
        onSuccess: () => { toast.success("Happy hour created"); setF({ ...f, name: "", value: "" }); },
        onError: (e) => toast.error(errMsg(e)),
      },
    );

  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-col gap-3 p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Input placeholder="Name (e.g. Weekday happy hour)" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <select aria-label="Type" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })} className="rounded-lg border border-border bg-background px-2 py-2 text-sm">
            <option value="PERCENT">Percent</option>
            <option value="FLAT">Flat amount</option>
          </select>
          <Input placeholder="Value" inputMode="decimal" value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} />
          <Input type="time" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} />
          <Input type="time" value={f.end} onChange={(e) => setF({ ...f, end: e.target.value })} />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {DAY_NAMES.map((n, d) => (
            <button key={n} type="button" onClick={() => toggleDay(d)} className={cn("rounded-full border px-3 py-1 text-xs", f.days.includes(d) ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground")}>
              {n}
            </button>
          ))}
          <Button className="ml-auto" onClick={submit} disabled={createPromotion.isPending}>Create</Button>
        </div>
      </Card>
      <Card className="flex flex-col divide-y divide-border p-2">
        {isLoading ? (
          <Skeleton className="m-4 h-12" />
        ) : data && data.length > 0 ? (
          data.map((p) => (
            <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
              <div>
                <p className={cn("font-medium", !p.isActive && "text-muted-foreground line-through")}>{p.name}</p>
                <p className="text-xs text-muted-foreground">
                  {discountText(p.kind, p.value)} · {p.daysOfWeek.map((d) => DAY_NAMES[d]).join(", ")} · {p.startTime}–{p.endTime}
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    promotionActive.mutate(
                      { id: p.id, isActive: !p.isActive },
                      {
                        onSuccess: () => toast.success(`${p.name} ${p.isActive ? "paused" : "resumed"}`),
                        onError: (e) => toast.error(errMsg(e)),
                      },
                    )
                  }
                >
                  {p.isActive ? "Pause" : "Resume"}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    confirm(`Delete ${p.name}?`) &&
                    deletePromotion.mutate(p.id, {
                      onSuccess: () => toast.success(`${p.name} deleted`),
                      onError: (e) => toast.error(errMsg(e)),
                    })
                  }
                >
                  Delete
                </Button>
              </div>
            </div>
          ))
        ) : (
          <p className="p-6 text-center text-sm text-muted-foreground">No happy hours yet.</p>
        )}
      </Card>
      <p className="text-xs text-muted-foreground">Applied automatically at checkout during the window, in the restaurant&rsquo;s timezone.</p>
    </div>
  );
}

function AudienceCount({ branchId, id }: { branchId: string | null; id: string }) {
  const { data } = useAudience(branchId, id);
  return <span>{data ? `${data.count} recipients` : "…"}</span>;
}

function Campaigns({ branchId }: { branchId: string | null }) {
  const { data, isLoading } = useCampaigns(branchId);
  const { createCampaign, deleteCampaign, sendCampaign } = useMarketingActions(branchId);
  const [f, setF] = useState({ name: "", channel: "SMS", segment: "ALL", message: "" });

  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-col gap-3 p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <Input placeholder="Campaign name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <select aria-label="Channel" value={f.channel} onChange={(e) => setF({ ...f, channel: e.target.value })} className="rounded-lg border border-border bg-background px-2 py-2 text-sm">
            <option value="SMS">SMS</option>
            <option value="WHATSAPP">WhatsApp</option>
            <option value="EMAIL">Email</option>
          </select>
          <select aria-label="Audience" value={f.segment} onChange={(e) => setF({ ...f, segment: e.target.value })} className="rounded-lg border border-border bg-background px-2 py-2 text-sm">
            <option value="ALL">All customers</option>
            <option value="LOYAL">Loyal (5+ orders)</option>
            <option value="LAPSED">Lapsed (60+ days)</option>
            <option value="BIRTHDAY_MONTH">Birthday this month</option>
          </select>
        </div>
        <textarea
          aria-label="Message"
          placeholder="Message"
          maxLength={600}
          value={f.message}
          onChange={(e) => setF({ ...f, message: e.target.value })}
          className="min-h-20 rounded-lg border border-border bg-background px-3 py-2 text-sm"
        />
        <div>
          <Button
            disabled={createCampaign.isPending}
            onClick={() =>
              createCampaign.mutate(f, {
                onSuccess: () => { toast.success("Campaign saved"); setF({ ...f, name: "", message: "" }); },
                onError: (e) => toast.error(errMsg(e)),
              })
            }
          >
            Save campaign
          </Button>
        </div>
      </Card>
      <Card className="flex flex-col divide-y divide-border p-2">
        {isLoading ? (
          <Skeleton className="m-4 h-12" />
        ) : data && data.length > 0 ? (
          data.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
              <div>
                <p className="font-medium text-foreground">{c.name} <span className="text-xs text-muted-foreground">· {c.channel.toLowerCase()} · {c.segment.toLowerCase().replace("_", " ")}</span></p>
                <p className="text-xs text-muted-foreground">{c.message}</p>
                <p className="text-xs text-muted-foreground">
                  <AudienceCount branchId={branchId} id={c.id} />
                  {c.lastSentAt && ` · last sent ${new Date(c.lastSentAt).toLocaleString()} to ${c.lastSentCount ?? 0}`}
                </p>
              </div>
              <div className="flex gap-2">
                <a href={`/api/v1/marketing/campaigns/${c.id}/audience.csv?branchId=${branchId}`} className="inline-flex h-8 items-center rounded-lg border border-border px-3 text-sm hover:bg-secondary">
                  <Download className="mr-2 h-4 w-4" /> Audience CSV
                </a>
                <Button
                  size="sm"
                  disabled={sendCampaign.isPending}
                  onClick={() =>
                    confirm(`Send "${c.name}" now to everyone in this audience?`) &&
                    sendCampaign.mutate(c.id, {
                      onSuccess: (r) => toast.success(`Sent to ${r.sent}${r.failed ? `, ${r.failed} failed` : ""}`),
                      onError: (e) => toast.error(errMsg(e)),
                    })
                  }
                >
                  Send now
                </Button>
                <Button size="sm" variant="outline" onClick={() => confirm(`Delete ${c.name}?`) && deleteCampaign.mutate(c.id)}>Delete</Button>
              </div>
            </div>
          ))
        ) : (
          <p className="p-6 text-center text-sm text-muted-foreground">No campaigns yet.</p>
        )}
      </Card>
      <p className="text-xs text-muted-foreground">
        Email is sent through your SMTP server (set <code>SMTP_URL</code> and <code>SMTP_FROM</code> on the server).
        SMS and WhatsApp are handed to a webhook subscribed to <code>campaign.message</code> (Settings &gt; Webhooks) for
        your messaging service to deliver. Customers marked &ldquo;do not send marketing&rdquo; are always excluded.
      </p>
    </div>
  );
}

function Loyalty({ branchId }: { branchId: string | null }) {
  const { data, isLoading } = useLoyalty(branchId);
  const { updateLoyalty } = useMarketingActions(branchId);
  const [draft, setDraft] = useState<{
    earnPerCurrency?: string;
    pointValue?: string;
    referralEnabled?: boolean;
    sharerPts?: string;
    referredPts?: string;
    minPurchase?: string;
  }>({});

  if (isLoading) return <Skeleton className="h-48" />;

  const earnPerCurrency = draft.earnPerCurrency ?? String(data?.config.loyaltyEarnPerCurrency ?? 100);
  const pointValue = draft.pointValue ?? String(data?.config.loyaltyPointValue ?? 1);
  const referralEnabled = draft.referralEnabled ?? (data?.config.referralEnabled ?? true);
  const sharerPts = draft.sharerPts ?? String(data?.config.referralSharerPoints ?? 50);
  const referredPts = draft.referredPts ?? String(data?.config.referralReferredPoints ?? 25);
  const minPurchase = draft.minPurchase ?? String(data?.config.referralMinPurchase ?? 200);

  const save = () => {
    updateLoyalty.mutate(
      {
        loyaltyEarnPerCurrency: Math.max(1, Number(earnPerCurrency) || 100),
        loyaltyPointValue: Math.max(0.01, Number(pointValue) || 1),
        referralEnabled,
        referralSharerPoints: Math.max(0, Number(sharerPts) || 0),
        referralReferredPoints: Math.max(0, Number(referredPts) || 0),
        referralMinPurchase: Math.max(0, Number(minPurchase) || 0),
      },
      {
        onSuccess: () => {
          setDraft({});
          toast.success("Loyalty & referral settings updated");
        },
        onError: (e) => toast.error(errMsg(e)),
      },
    );
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Outstanding points</p>
          <p className="mt-1 flex items-center gap-1.5 text-2xl font-semibold">
            <Star className="h-5 w-5 text-primary" /> {data?.totalPointsOutstanding ?? 0} pts
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Active loyalty members</p>
          <p className="mt-1 text-2xl font-semibold">{data?.customers.length ?? 0}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-muted-foreground">Point redemption rate</p>
          <p className="mt-1 text-2xl font-semibold">
            1 pt = {formatCurrency(data?.config.loyaltyPointValue ?? 1)}
          </p>
        </Card>
      </div>

      <Card className="flex flex-col gap-4 p-5">
        <div>
          <h2 className="text-base font-semibold">Loyalty & Referral Rules</h2>
          <p className="text-xs text-muted-foreground">
            Customers earn points automatically on paid orders identified by their phone number and can redeem them at checkout.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="earn-rate">Spend per 1 point ({data?.config.currency ?? "BDT"})</Label>
            <Input id="earn-rate" type="number" min="1" value={earnPerCurrency} onChange={(e) => setDraft({ ...draft, earnPerCurrency: e.target.value })} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pt-val">Value of 1 point ({data?.config.currency ?? "BDT"})</Label>
            <Input id="pt-val" type="number" step="0.1" min="0.01" value={pointValue} onChange={(e) => setDraft({ ...draft, pointValue: e.target.value })} />
          </div>
          <div className="flex items-end pb-2">
            <label className="flex cursor-pointer items-center gap-2 text-sm">
              <input type="checkbox" checked={referralEnabled} onChange={(e) => setDraft({ ...draft, referralEnabled: e.target.checked })} className="h-4 w-4" />
              Referral program enabled
            </label>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ref-sharer">Referrer bonus points</Label>
            <Input id="ref-sharer" type="number" min="0" value={sharerPts} onChange={(e) => setDraft({ ...draft, sharerPts: e.target.value })} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ref-guest">Referred guest bonus points</Label>
            <Input id="ref-guest" type="number" min="0" value={referredPts} onChange={(e) => setDraft({ ...draft, referredPts: e.target.value })} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="ref-min">Referral min purchase ({data?.config.currency ?? "BDT"})</Label>
            <Input id="ref-min" type="number" min="0" value={minPurchase} onChange={(e) => setDraft({ ...draft, minPurchase: e.target.value })} />
          </div>
        </div>
        <div className="flex justify-end">
          <Button onClick={save} disabled={updateLoyalty.isPending}>
            {updateLoyalty.isPending ? "Saving…" : "Save loyalty rules"}
          </Button>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="flex flex-col divide-y divide-border p-4">
          <h3 className="pb-3 text-sm font-semibold">Top Customer Point Balances</h3>
          {data && data.customers.length > 0 ? (
            data.customers.slice(0, 12).map((c) => (
              <div key={c.id} className="flex items-center justify-between py-2.5 text-sm">
                <div>
                  <p className="font-medium text-foreground">{c.name ?? "Unnamed"}</p>
                  <p className="text-xs text-muted-foreground">{c.phone ?? "No phone"} · {c._count.orders} orders</p>
                </div>
                <span className="inline-flex items-center gap-1 font-semibold text-primary">
                  <Gift className="h-3.5 w-3.5" /> {c.loyaltyPoints} pts
                  <span className="text-xs font-normal text-muted-foreground">
                    (≈ {formatCurrency(c.loyaltyPoints * (Number(data?.config.loyaltyPointValue ?? 1)))})
                  </span>
                </span>
              </div>
            ))
          ) : (
            <p className="py-6 text-center text-sm text-muted-foreground">No customer loyalty balances yet.</p>
          )}
        </Card>

        <Card className="flex flex-col divide-y divide-border p-4">
          <h3 className="pb-3 text-sm font-semibold">Recent Points Activity</h3>
          {data && data.ledger.length > 0 ? (
            data.ledger.slice(0, 12).map((entry) => (
              <div key={entry.id} className="flex items-center justify-between py-2.5 text-sm">
                <div>
                  <p className="font-medium text-foreground">
                    {entry.customer?.name ?? entry.customer?.phone ?? "Customer"}
                  </p>
                  <p className="text-xs text-muted-foreground">{entry.reason}</p>
                </div>
                <span className={cn("font-semibold tabular-nums", entry.points >= 0 ? "text-success" : "text-warning")}>
                  {entry.points >= 0 ? `+${entry.points}` : entry.points} pts
                </span>
              </div>
            ))
          ) : (
            <p className="py-6 text-center text-sm text-muted-foreground">No points earned or redeemed yet.</p>
          )}
        </Card>
      </div>
    </div>
  );
}

export default function MarketingPage() {
  const { branchId } = useBranch();
  const [tab, setTab] = useState<Tab>("coupons");
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-[32px] font-semibold tracking-tight text-foreground">Marketing</h1>
        <p className="text-sm text-muted-foreground">Coupons, happy hours, campaigns and loyalty points</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button key={t} type="button" onClick={() => setTab(t)} className={cn("rounded-full border px-3.5 py-1 text-xs capitalize transition-colors", tab === t ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:bg-secondary")}>
            {t}
          </button>
        ))}
      </div>
      {tab === "coupons" && <Coupons branchId={branchId} />}
      {tab === "happy hour" && <HappyHour branchId={branchId} />}
      {tab === "campaigns" && <Campaigns branchId={branchId} />}
      {tab === "loyalty & rewards" && <Loyalty branchId={branchId} />}
    </div>
  );
}
