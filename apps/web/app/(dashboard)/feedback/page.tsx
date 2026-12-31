"use client";

import type { FeedbackCategoryDto, FeedbackStatusDto } from "@urbanbite/types";
import {
  AlertTriangle,
  ArrowUpDown,
  Award,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  MessageSquareHeart,
  Search,
  Star,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "@/lib/toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useBranch } from "@/hooks/use-branch";
import {
  useDeleteFeedback,
  useFeedbackList,
  useUpdateFeedbackStatus,
  type FeedbackEntry,
} from "@/hooks/use-feedback";
import { ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";

const STATUS_TABS: { key: FeedbackStatusDto | "ALL"; label: string }[] = [
  { key: "ALL", label: "All" },
  { key: "REVIEW", label: "Review" },
  { key: "SOLVED", label: "Solved" },
];

const FEEDBACK_SUBFILTERS: { key: "ALL" | "FOOD_FEEDBACK" | "FEEDBACK"; label: string }[] = [
  { key: "ALL", label: "All Feedback" },
  { key: "FOOD_FEEDBACK", label: "Food Ratings" },
  { key: "FEEDBACK", label: "General Feedback" },
];

type FeedbackSection = "hierarchy" | "feedback" | "complaints";

const CATEGORY_META: Record<FeedbackCategoryDto, { label: string; className: string }> = {
  COMPLAINT: { label: "Complaint", className: "bg-destructive/15 text-destructive border-destructive/30" },
  FOOD_FEEDBACK: { label: "Food Rating", className: "bg-primary/15 text-primary border-primary/30" },
  RATING: { label: "Food Rating", className: "bg-amber-500/15 text-amber-600 border-amber-500/30" },
  FEEDBACK: { label: "Feedback", className: "bg-secondary text-foreground border-border" },
};

const STATUS_META: Record<FeedbackStatusDto, { label: string; className: string }> = {
  REVIEW: { label: "Review", className: "bg-warning/15 text-warning" },
  SOLVED: { label: "Solved", className: "bg-success/15 text-success" },
};

function fmtDateTime(iso: string) {
  const d = new Date(iso);
  return `${d.toLocaleDateString([], { month: "short", day: "numeric" })}, ${d.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })}`;
}

function isImageUrl(url: string | null) {
  return !!url && /\.(jpg|jpeg|png|webp|gif)$/i.test(url);
}

export default function FeedbackAdminPage() {
  const { branchId } = useBranch();
  const [section, setSection] = useState<FeedbackSection>("hierarchy");
  const [statusFilter, setStatusFilter] = useState<FeedbackStatusDto | "ALL">("ALL");
  const [categoryFilter, setCategoryFilter] = useState<"ALL" | "FOOD_FEEDBACK" | "FEEDBACK">("ALL");
  const [search, setSearch] = useState("");
  const [ratingOrder, setRatingOrder] = useState<"desc" | "asc">("desc");
  const [ratingView, setRatingView] = useState<"all" | "rated" | "low">("all");

  const switchSection = (next: FeedbackSection) => {
    setSection(next);
    setStatusFilter("ALL");
    setCategoryFilter("ALL");
    setSearch("");
  };

  const queryFilters =
    section === "complaints"
      ? {
          status: statusFilter,
          category: "COMPLAINT" as FeedbackCategoryDto,
          q: search,
        }
      : section === "feedback"
        ? {
            status: statusFilter,
            ...(categoryFilter === "ALL"
              ? { excludeCategory: "COMPLAINT" as FeedbackCategoryDto }
              : { category: categoryFilter as FeedbackCategoryDto }),
            q: search,
          }
        : {
            status: "ALL" as const,
            category: "ALL" as const,
            q: "",
          };

  const { data, isLoading, isError } = useFeedbackList(branchId, queryFilters);

  const updateStatus = useUpdateFeedbackStatus(branchId);
  const deleteFeedback = useDeleteFeedback(branchId);

  const [selected, setSelected] = useState<FeedbackEntry | null>(null);
  const [modalStatus, setModalStatus] = useState<FeedbackStatusDto>("SOLVED");
  const [modalNote, setModalNote] = useState("");

  const openDetail = (entry: FeedbackEntry) => {
    setSelected(entry);
    setModalStatus(entry.status);
    setModalNote(entry.adminNote ?? "");
  };

  const quickStatusChange = (entry: FeedbackEntry, nextStatus: FeedbackStatusDto) => {
    updateStatus.mutate(
      { id: entry.id, status: nextStatus },
      {
        onSuccess: () =>
          toast.success(
            nextStatus === "SOLVED"
              ? `Marked "${entry.subject}" as Solved`
              : `Updated status to ${STATUS_META[nextStatus].label}`,
          ),
        onError: (e) => toast.error(e instanceof ApiError ? e.message : "Could not update status"),
      },
    );
  };

  const saveModal = () => {
    if (!selected) return;
    updateStatus.mutate(
      { id: selected.id, status: modalStatus, adminNote: modalNote },
      {
        onSuccess: () => {
          toast.success("Feedback updated cleanly");
          setSelected(null);
        },
        onError: (e) => toast.error(e instanceof ApiError ? e.message : "Could not save changes"),
      },
    );
  };

  const handleDelete = (id: string) => {
    deleteFeedback.mutate(id, {
      onSuccess: () => {
        toast.success("Entry deleted");
        if (selected?.id === id) setSelected(null);
      },
      onError: (e) => toast.error(e instanceof ApiError ? e.message : "Could not delete entry"),
    });
  };

  const exportCsv = () => {
    if (section === "hierarchy") {
      if (rankedFoods.length === 0) return;
      const rows = [
        ["Rank", "Food Item", "Category", "Average Rating", "Total Reviews", "Quality Status"],
        ...rankedFoods.map((d, i) => [
          d.averageRating != null ? `#${i + 1}` : "—",
          d.foodItemName,
          d.categoryName ?? "",
          d.averageRating != null ? d.averageRating.toFixed(1) : "Unrated",
          String(d.reviewCount),
          d.isLowRated
            ? "Needs Improvement"
            : d.averageRating != null && d.averageRating >= 4.3
              ? "Top Rated"
              : d.averageRating != null
                ? "Good"
                : "Unrated",
        ]),
      ];
      const csv = rows
        .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
        .join("\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "urbanbite-food-rating-hierarchy.csv";
      a.click();
      return;
    }

    const exportItems = data?.items ?? [];
    if (exportItems.length === 0) return;
    const rows = [
      ["Date", "Customer Name", "Phone", "Type", "Food Item", "Stars", "Subject", "Message", "Attachment", "Status", "Admin Note"],
      ...exportItems.map((f) => [
        new Date(f.createdAt).toLocaleString(),
        f.customerName,
        f.phone,
        CATEGORY_META[f.category].label,
        f.foodItemName ?? "",
        f.rating != null ? String(f.rating) : "",
        f.subject,
        f.message,
        f.attachmentName ?? f.attachmentUrl ?? "",
        STATUS_META[f.status].label,
        f.adminNote ?? "",
      ]),
    ];
    const csv = rows
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = section === "complaints" ? "urbanbite-complaints.csv" : "urbanbite-feedback.csv";
    a.click();
  };

  const summary = data?.summary;
  const items = data?.items ?? [];
  const rawFoodRatings = data?.foodRatings ?? [];
  const lowRatedCount = rawFoodRatings.filter((f) => f.isLowRated).length;
  const ratedDishCount = rawFoodRatings.filter((f) => f.reviewCount > 0).length;
  const feedbackCount =
    summary?.feedbackCount ?? Math.max(0, (summary?.total ?? 0) - (summary?.complaintsCount ?? 0));
  const openComplaintsCount = summary?.openComplaintsCount ?? 0;

  const rankedFoods = rawFoodRatings
    .filter((f) => {
      if (ratingView === "rated") return f.reviewCount > 0;
      if (ratingView === "low") return f.isLowRated;
      return true;
    })
    .slice()
    .sort((a, b) => {
      if (a.averageRating !== null && b.averageRating === null) return -1;
      if (a.averageRating === null && b.averageRating !== null) return 1;
      if (a.averageRating !== null && b.averageRating !== null) {
        if (b.averageRating !== a.averageRating) {
          return ratingOrder === "desc"
            ? b.averageRating - a.averageRating
            : a.averageRating - b.averageRating;
        }
        if (b.reviewCount !== a.reviewCount) {
          return b.reviewCount - a.reviewCount;
        }
      }
      return a.foodItemName.localeCompare(b.foodItemName);
    });

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            <MessageSquareHeart className="h-7 w-7 text-primary" />
            Customer Feedback &amp; Complaints
          </h1>
          <p className="text-xs text-muted-foreground sm:text-sm">
            Interactive spreadsheet of customer complaints, food feedback, ratings, and uploaded documents
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/ratings"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-medium text-foreground hover:bg-secondary"
          >
            <Star className="h-3.5 w-3.5 text-amber-500" />
            Order Star Ratings
          </Link>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={exportCsv}
            disabled={section === "hierarchy" ? rankedFoods.length === 0 : items.length === 0}
          >
            <Download className="mr-1.5 h-3.5 w-3.5" />
            Export Excel (CSV)
          </Button>
        </div>
      </div>

      {/* Summary Metric Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <Card className="p-3.5">
          <p className="text-xs text-muted-foreground">Food &amp; Service Feedback</p>
          <p className="mt-1 text-2xl font-bold tabular-nums">{feedbackCount}</p>
        </Card>
        <Card className="p-3.5">
          <p className="text-xs text-muted-foreground">Complaints (Open / Total)</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-destructive">
            {openComplaintsCount}{" "}
            <span className="text-sm font-medium text-muted-foreground">
              / {summary?.complaintsCount ?? 0}
            </span>
          </p>
        </Card>
        <Card className="p-3.5">
          <p className="text-xs text-muted-foreground">Under Review</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-warning">
            {summary?.reviewCount ?? 0}
          </p>
        </Card>
        <Card className="p-3.5">
          <p className="text-xs text-muted-foreground">Solved</p>
          <p className="mt-1 text-2xl font-bold tabular-nums text-success">
            {summary?.solvedCount ?? 0}
          </p>
        </Card>
        <Card className="col-span-2 p-3.5 sm:col-span-1">
          <p className="text-xs text-muted-foreground">Avg Food Rating</p>
          <p className="mt-1 flex items-center gap-1 text-2xl font-bold tabular-nums">
            {summary?.avgRating != null ? summary.avgRating.toFixed(1) : "—"}
            <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
          </p>
        </Card>
      </div>

      {/* 3-Section Switcher: 1. Rating Hierarchy · 2. Feedback · 3. Complaints */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-secondary/40 p-1.5">
        <button
          type="button"
          onClick={() => switchSection("hierarchy")}
          className={cn(
            "inline-flex flex-1 min-w-[170px] items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all sm:flex-none",
            section === "hierarchy"
              ? "bg-background text-foreground shadow-xs ring-1 ring-border"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <Award className={cn("h-4 w-4", section === "hierarchy" ? "text-primary" : "")} />
          <span>Rating Hierarchy</span>
          <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-bold tabular-nums text-foreground">
            {ratedDishCount}
          </span>
          {lowRatedCount > 0 && (
            <span className="inline-flex items-center gap-0.5 rounded-full bg-destructive/15 px-1.5 py-0.5 text-[10px] font-bold text-destructive">
              <AlertTriangle className="h-2.5 w-2.5" />
              {lowRatedCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => switchSection("feedback")}
          className={cn(
            "inline-flex flex-1 min-w-[150px] items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all sm:flex-none",
            section === "feedback"
              ? "bg-background text-foreground shadow-xs ring-1 ring-border"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <MessageSquareHeart className={cn("h-4 w-4", section === "feedback" ? "text-primary" : "")} />
          <span>Feedback</span>
          <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-bold tabular-nums text-foreground">
            {feedbackCount}
          </span>
        </button>

        <button
          type="button"
          onClick={() => switchSection("complaints")}
          className={cn(
            "inline-flex flex-1 min-w-[150px] items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all sm:flex-none",
            section === "complaints"
              ? "bg-background text-foreground shadow-xs ring-1 ring-border"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          <AlertTriangle
            className={cn("h-4 w-4", section === "complaints" ? "text-destructive" : "")}
          />
          <span>Complaints</span>
          <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-bold tabular-nums text-foreground">
            {summary?.complaintsCount ?? 0}
          </span>
          {openComplaintsCount > 0 && (
            <span className="rounded-full bg-destructive px-1.5 py-0.5 text-[10px] font-bold text-white">
              {openComplaintsCount} open
            </span>
          )}
        </button>
      </div>

      {/* Section 1: Food Rating Hierarchy */}
      {section === "hierarchy" && (
        <Card className="overflow-hidden border border-border">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-secondary/40 px-4 py-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Award className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-foreground">Food Rating Hierarchy</h2>
                <p className="text-[11px] text-muted-foreground">
                  Dishes ranked by customer rating · click a dish to view its reviews in Feedback
                </p>
              </div>
              {lowRatedCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-destructive/30 bg-destructive/10 px-2.5 py-0.5 text-[11px] font-semibold text-destructive">
                  <AlertTriangle className="h-3 w-3" />
                  {lowRatedCount} Low-Rated (&lt; 3.5★)
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg border border-border bg-background p-0.5 text-[11px]">
                {(
                  [
                    { key: "all", label: `All (${rawFoodRatings.length})` },
                    { key: "rated", label: "Rated Only" },
                    { key: "low", label: `Low-Rated (${lowRatedCount})` },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setRatingView(opt.key)}
                    className={cn(
                      "rounded-md px-2.5 py-1 font-medium transition-colors",
                      ratingView === opt.key
                        ? opt.key === "low"
                          ? "bg-destructive text-white"
                          : "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => setRatingOrder((o) => (o === "desc" ? "asc" : "desc"))}
                className="h-8 gap-1.5 px-2.5 text-xs"
              >
                <ArrowUpDown className="h-3.5 w-3.5" />
                {ratingOrder === "desc" ? "Highest → Lowest" : "Lowest → Highest"}
              </Button>
            </div>
          </div>

          {isLoading ? (
            <div className="p-4">
              <Skeleton className="h-28 rounded" />
            </div>
          ) : rankedFoods.length === 0 ? (
            <p className="p-6 text-center text-xs text-muted-foreground">
              {ratingView === "low"
                ? "Great news — no low-rated food items found."
                : "No rated dishes match this view yet."}
            </p>
          ) : (
            <div className="max-h-[480px] overflow-x-auto overflow-y-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="sticky top-0 z-10 border-b border-border bg-secondary/90 font-semibold text-muted-foreground backdrop-blur-xs">
                  <tr>
                    <th className="w-12 px-3 py-2 text-center">Rank</th>
                    <th className="px-3 py-2">Food Item</th>
                    <th className="whitespace-nowrap px-3 py-2">Average Rating</th>
                    <th className="whitespace-nowrap px-3 py-2 text-center">Total Reviews</th>
                    <th className="whitespace-nowrap px-3 py-2 text-right">Quality Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rankedFoods.map((dish, idx) => (
                    <tr
                      key={dish.foodItemName}
                      onClick={() => {
                        setSection("feedback");
                        setStatusFilter("ALL");
                        setCategoryFilter("FOOD_FEEDBACK");
                        setSearch(dish.foodItemName);
                      }}
                      title={`View customer feedback entries for ${dish.foodItemName}`}
                      className={cn(
                        "cursor-pointer transition-colors",
                        dish.isLowRated
                          ? "bg-destructive/5 hover:bg-destructive/10"
                          : "hover:bg-secondary/40",
                      )}
                    >
                      <td className="px-3 py-2 text-center font-mono text-[11px] font-semibold text-muted-foreground">
                        {dish.averageRating != null ? `#${idx + 1}` : "—"}
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-2">
                          {dish.isLowRated && (
                            <AlertTriangle
                              className="h-3.5 w-3.5 shrink-0 text-destructive"
                              aria-label="Low rated item"
                            />
                          )}
                          <div>
                            <p className={cn("font-semibold", dish.isLowRated ? "text-destructive" : "text-foreground")}>
                              {dish.foodItemName}
                            </p>
                            {dish.categoryName && (
                              <p className="text-[11px] text-muted-foreground">{dish.categoryName}</p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2">
                        {dish.averageRating != null ? (
                          <div className="flex items-center gap-2">
                            <span
                              className={cn(
                                "min-w-[2.2rem] font-bold tabular-nums",
                                dish.isLowRated
                                  ? "text-destructive"
                                  : dish.averageRating >= 4.3
                                    ? "text-success"
                                    : "text-foreground",
                              )}
                            >
                              {dish.averageRating.toFixed(1)}
                            </span>
                            <div className="flex items-center gap-0.5" aria-label={`${dish.averageRating} out of 5 stars`}>
                              {[1, 2, 3, 4, 5].map((s) => (
                                <Star
                                  key={s}
                                  className={cn(
                                    "h-3 w-3",
                                    s <= Math.round(dish.averageRating ?? 0)
                                      ? dish.isLowRated
                                        ? "fill-destructive text-destructive"
                                        : "fill-amber-400 text-amber-400"
                                      : "text-muted-foreground/30",
                                  )}
                                />
                              ))}
                            </div>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">No ratings</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-center tabular-nums text-foreground">
                        {dish.reviewCount} {dish.reviewCount === 1 ? "review" : "reviews"}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-right">
                        {dish.isLowRated ? (
                          <Badge variant="outline" className="border-destructive/40 bg-destructive/15 text-[10px] font-semibold text-destructive">
                            Needs Improvement
                          </Badge>
                        ) : dish.averageRating != null && dish.averageRating >= 4.3 ? (
                          <Badge variant="outline" className="border-success/30 bg-success/15 text-[10px] font-semibold text-success">
                            Top Rated
                          </Badge>
                        ) : dish.averageRating != null ? (
                          <Badge variant="outline" className="text-[10px]">
                            Good
                          </Badge>
                        ) : (
                          <span className="text-[11px] text-muted-foreground">Unrated</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* Section 2 (Feedback) & Section 3 (Complaints): Separated Views */}
      {section !== "hierarchy" && (
        <>
          {/* Interactive Tabs, Sub-type Pills & Search */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {STATUS_TABS.map((t) => {
                const countBadge =
                  section === "complaints" && t.key === "REVIEW" ? openComplaintsCount : 0;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setStatusFilter(t.key)}
                    className={cn(
                      "rounded-full border px-3.5 py-1 text-xs font-medium transition-colors",
                      statusFilter === t.key
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border text-muted-foreground hover:bg-secondary",
                    )}
                  >
                    {t.label}
                    {countBadge > 0 && (
                      <span className="ml-1.5 rounded-full bg-warning px-1.5 py-0.5 text-[10px] text-white">
                        {countBadge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {section === "feedback" && (
                <div className="flex flex-wrap gap-1">
                  {FEEDBACK_SUBFILTERS.map((c) => (
                    <button
                      key={c.key}
                      type="button"
                      onClick={() => setCategoryFilter(c.key)}
                      className={cn(
                        "rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors",
                        categoryFilter === c.key
                          ? "border-primary bg-primary/15 text-foreground"
                          : "border-border text-muted-foreground hover:bg-secondary",
                      )}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              )}
              <div className="relative w-56">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder={
                    section === "complaints"
                      ? "Search customer, phone, issue…"
                      : "Search name, phone, dish…"
                  }
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="h-8 pl-8 text-xs"
                />
              </div>
              {search.trim() !== "" && (
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => setSearch("")}
                  className="h-8 px-2 text-xs text-muted-foreground"
                >
                  Clear
                </Button>
              )}
            </div>
          </div>

          {/* Excel-Style Interactive Spreadsheet Table */}
          <Card className="overflow-hidden border border-border">
            {isLoading ? (
              <div className="flex flex-col gap-2 p-4">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-11 rounded" />
                ))}
              </div>
            ) : isError ? (
              <p className="p-6 text-sm text-destructive">
                You do not have permission to view {section === "complaints" ? "complaints" : "customer feedback"}, or it could not be loaded.
              </p>
            ) : items.length === 0 ? (
              <p className="p-10 text-center text-sm text-muted-foreground">
                {section === "complaints"
                  ? "No customer complaints match this filter."
                  : "No customer feedback or food ratings match this filter."}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-border bg-secondary/70 font-semibold text-muted-foreground">
                      <th className="w-10 border-r border-border/50 px-2.5 py-2.5 text-center">#</th>
                      <th className="whitespace-nowrap border-r border-border/50 px-3 py-2.5">Date &amp; Time</th>
                      <th className="whitespace-nowrap border-r border-border/50 px-3 py-2.5">Customer &amp; Phone</th>
                      <th className="whitespace-nowrap border-r border-border/50 px-3 py-2.5">Type</th>
                      <th className="whitespace-nowrap border-r border-border/50 px-3 py-2.5">Food &amp; Rating</th>
                      <th className="border-r border-border/50 px-3 py-2.5">Subject &amp; Message</th>
                      <th className="whitespace-nowrap border-r border-border/50 px-3 py-2.5">Document</th>
                      <th className="whitespace-nowrap px-3 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {items.map((row, idx) => {
                      const cat = CATEGORY_META[row.category];
                      const st = STATUS_META[row.status];
                      return (
                        <tr
                          key={row.id}
                          onClick={() => openDetail(row)}
                          className="cursor-pointer transition-colors hover:bg-secondary/40"
                        >
                          <td className="border-r border-border/40 px-2.5 py-2 text-center font-mono text-[11px] text-muted-foreground">
                            {idx + 1}
                          </td>
                          <td className="whitespace-nowrap border-r border-border/40 px-3 py-2 tabular-nums text-muted-foreground">
                            {fmtDateTime(row.createdAt)}
                          </td>
                          <td className="whitespace-nowrap border-r border-border/40 px-3 py-2">
                            <p className="font-semibold text-foreground">{row.customerName}</p>
                            <p className="font-mono text-[11px] text-muted-foreground">{row.phone}</p>
                          </td>
                          <td className="whitespace-nowrap border-r border-border/40 px-3 py-2">
                            <Badge variant="outline" className={cn("text-[10px]", cat.className)}>
                              {cat.label}
                            </Badge>
                      </td>
                      <td className="max-w-[170px] border-r border-border/40 px-3 py-2">
                        {row.foodItemName && (
                          <p className="truncate font-medium text-foreground">{row.foodItemName}</p>
                        )}
                        {row.rating != null ? (
                          <span className="text-amber-500" aria-label={`${row.rating} out of 5 stars`}>
                            {"★".repeat(row.rating)}
                            <span className="text-muted-foreground/40">{"★".repeat(5 - row.rating)}</span>
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="max-w-[260px] border-r border-border/40 px-3 py-2">
                        <p className="truncate font-semibold text-foreground">{row.subject}</p>
                        <p className="truncate text-muted-foreground">{row.message}</p>
                        {row.adminNote && (
                          <p className="truncate text-[11px] text-primary">Note: {row.adminNote}</p>
                        )}
                      </td>
                      <td
                        className="whitespace-nowrap border-r border-border/40 px-3 py-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {row.attachmentUrl ? (
                          <a
                            href={row.attachmentUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 text-[11px] font-medium text-primary hover:bg-secondary"
                          >
                            <FileText className="h-3 w-3" />
                            <span className="max-w-[90px] truncate">
                              {row.attachmentName || "View File"}
                            </span>
                            <ExternalLink className="h-2.5 w-2.5" />
                          </a>
                        ) : (
                          <span className="text-muted-foreground">None</span>
                        )}
                      </td>
                      <td
                        className="whitespace-nowrap px-3 py-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <select
                          aria-label={`Change status for ${row.subject}`}
                          value={row.status}
                          disabled={updateStatus.isPending}
                          onChange={(e) =>
                            quickStatusChange(row, e.target.value as FeedbackStatusDto)
                          }
                          className={cn(
                            "h-7 rounded-md border border-border px-2 text-[11px] font-semibold outline-none",
                            st.className,
                          )}
                        >
                          <option value="REVIEW">Review</option>
                          <option value="SOLVED">Solved</option>
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
          </Card>
        </>
      )}

      {/* Interactive Resolution & Attachment Modal */}
      <Dialog open={!!selected} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="sm:max-w-lg">
          {selected && (
            <>
              <DialogHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className={CATEGORY_META[selected.category].className}>
                    {CATEGORY_META[selected.category].label}
                  </Badge>
                  <Badge className={STATUS_META[selected.status].className}>
                    {STATUS_META[selected.status].label}
                  </Badge>
                  <span className="text-xs text-muted-foreground">{fmtDateTime(selected.createdAt)}</span>
                </div>
                <DialogTitle className="mt-1">{selected.subject}</DialogTitle>
              </DialogHeader>

              <div className="flex flex-col gap-4 text-sm">
                <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-secondary/40 p-3 text-xs">
                  <div>
                    <p className="text-muted-foreground">Customer</p>
                    <p className="font-semibold text-foreground">{selected.customerName}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Phone Number</p>
                    <p className="font-mono font-semibold text-foreground">{selected.phone}</p>
                  </div>
                  {selected.foodItemName && (
                    <div>
                      <p className="text-muted-foreground">Food Item</p>
                      <p className="font-semibold text-foreground">{selected.foodItemName}</p>
                    </div>
                  )}
                  {selected.rating != null && (
                    <div>
                      <p className="text-muted-foreground">Rating</p>
                      <p className="text-amber-500">
                        {"★".repeat(selected.rating)} ({selected.rating}/5)
                      </p>
                    </div>
                  )}
                </div>

                <div>
                  <Label className="text-xs text-muted-foreground">Customer Message</Label>
                  <p className="mt-1 whitespace-pre-wrap rounded-lg border border-border bg-background p-3 text-sm leading-relaxed">
                    {selected.message}
                  </p>
                </div>

                {selected.attachmentUrl && (
                  <div className="flex flex-col gap-2">
                    <Label className="text-xs text-muted-foreground">Uploaded Document</Label>
                    {isImageUrl(selected.attachmentUrl) && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={selected.attachmentUrl}
                        alt={selected.attachmentName ?? "Customer attachment"}
                        className="max-h-48 w-auto rounded-lg border border-border object-contain"
                      />
                    )}
                    <a
                      href={selected.attachmentUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex w-fit items-center gap-1.5 rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-primary hover:bg-secondary"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      Open {selected.attachmentName || "Attachment"}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="fb-status" className="text-xs">Status</Label>
                    <select
                      id="fb-status"
                      value={modalStatus}
                      onChange={(e) => setModalStatus(e.target.value as FeedbackStatusDto)}
                      className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
                    >
                      <option value="REVIEW">Review</option>
                      <option value="SOLVED">Solved</option>
                    </select>
                  </div>
                  <div className="flex items-end">
                    <Button
                      type="button"
                      variant="outline"
                      className="h-10 w-full text-success hover:bg-success/10"
                      onClick={() => setModalStatus("SOLVED")}
                    >
                      <CheckCircle2 className="mr-1.5 h-4 w-4" />
                      Mark as Solved
                    </Button>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="fb-note" className="text-xs">Admin Note / Action Taken</Label>
                  <Textarea
                    id="fb-note"
                    rows={2}
                    placeholder="Write resolution details or internal remarks…"
                    value={modalNote}
                    onChange={(e) => setModalNote(e.target.value)}
                  />
                </div>
              </div>

              <DialogFooter className="flex flex-wrap items-center justify-between gap-2 sm:justify-between">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-destructive hover:bg-destructive/10"
                  disabled={deleteFeedback.isPending}
                  onClick={() => handleDelete(selected.id)}
                >
                  <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                  Delete
                </Button>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" onClick={() => setSelected(null)}>
                    Cancel
                  </Button>
                  <Button type="button" onClick={saveModal} disabled={updateStatus.isPending}>
                    {updateStatus.isPending ? "Saving…" : "Save Changes"}
                  </Button>
                </div>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
