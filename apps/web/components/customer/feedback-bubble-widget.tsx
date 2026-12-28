"use client";

import type { FeedbackCategoryDto } from "@urbanbite/types";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Loader2,
  MessageCircleHeart,
  Paperclip,
  Send,
  Star,
  Utensils,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { api, ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";

const CATEGORY_OPTIONS: {
  key: FeedbackCategoryDto;
  label: string;
  hint: string;
}[] = [
  { key: "FOOD_FEEDBACK", label: "Food Feedback", hint: "Rate or review a dish" },
  { key: "RATING", label: "Rate Experience", hint: "1–5 star service rating" },
  { key: "COMPLAINT", label: "Complaint", hint: "Report an issue" },
  { key: "FEEDBACK", label: "General", hint: "Suggestions & ideas" },
];

const QUICK_SUBJECTS: Record<FeedbackCategoryDto, string[]> = {
  FOOD_FEEDBACK: ["Taste & Freshness", "Portion Size", "Spice Level", "Loved the Dish!"],
  RATING: ["Great Food & Service", "Dining Experience", "Value for Money"],
  COMPLAINT: ["Late Order", "Wrong Item", "Food Temperature", "Cleanliness / Staff"],
  FEEDBACK: ["Menu Suggestion", "Ordering Experience", "Staff Appreciation"],
};

const STAR_LABELS = ["", "Poor", "Fair", "Good", "Very Good", "Excellent"];

interface SubmittedSummary {
  id: string;
  customerName: string;
  phone: string;
  category: FeedbackCategoryDto;
  subject: string;
  message: string;
  rating: number | null;
  foodItemName: string | null;
  attachmentName: string | null;
}

export function FeedbackBubbleWidget({
  menuItemNames,
  offsetBottomMobile = false,
}: {
  menuItemNames?: string[];
  offsetBottomMobile?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<FeedbackCategoryDto>("FOOD_FEEDBACK");
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [foodItemName, setFoodItemName] = useState("");
  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [attachment, setAttachment] = useState<{ url: string; name: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<SubmittedSummary | null>(null);
  const [fetchedDishes, setFetchedDishes] = useState<string[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open || (menuItemNames && menuItemNames.length > 0) || fetchedDishes.length > 0) return;
    let active = true;
    void api
      .get<{ categories?: { items?: { name: string }[] }[] }>("/public/self-order")
      .then((res) => {
        if (!active || !res?.categories) return;
        const names = res.categories.flatMap((c) => (c.items ?? []).map((i) => i.name));
        setFetchedDishes([...new Set(names)]);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [open, menuItemNames, fetchedDishes.length]);

  const dishes = menuItemNames && menuItemNames.length > 0 ? menuItemNames : fetchedDishes;
  const activeStars = hoverRating || rating;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const res = await api.upload<{ url: string; name: string }>("/public/feedback/upload", file);
      setAttachment({ url: res.url, name: res.name });
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Could not upload attachment. Use JPG, PNG, WebP, GIF, or PDF under 5 MB.",
      );
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!customerName.trim()) return setError("Please enter your name.");
    if (phone.trim().length < 3 || !/^[+0-9 ()-]+$/.test(phone.trim())) {
      return setError("Please enter a valid phone number.");
    }
    if (subject.trim().length < 2) return setError("Please enter a short subject.");
    if (message.trim().length < 3) return setError("Please write your message.");

    setSubmitting(true);
    try {
      const showStars = category !== "COMPLAINT" || rating > 0;
      const created = await api.post<{ id: string }>("/public/feedback", {
        customerName: customerName.trim(),
        phone: phone.trim(),
        category,
        subject: subject.trim(),
        message: message.trim(),
        rating: showStars ? rating : null,
        foodItemName:
          category === "FOOD_FEEDBACK" && foodItemName.trim() ? foodItemName.trim() : null,
        attachmentUrl: attachment?.url ?? null,
        attachmentName: attachment?.name ?? null,
      });
      setSubmitted({
        id: created.id,
        customerName: customerName.trim(),
        phone: phone.trim(),
        category,
        subject: subject.trim(),
        message: message.trim(),
        rating: showStars ? rating : null,
        foodItemName:
          category === "FOOD_FEEDBACK" && foodItemName.trim() ? foodItemName.trim() : null,
        attachmentName: attachment?.name ?? null,
      });
      setSubject("");
      setMessage("");
      setFoodItemName("");
      setAttachment(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not send your message. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const resetForAnother = () => {
    setSubmitted(null);
    setError(null);
    setRating(5);
  };

  return (
    <div
      className={cn(
        "fixed right-4 z-50 flex flex-col items-end gap-3 sm:right-6",
        offsetBottomMobile ? "bottom-20 lg:bottom-6" : "bottom-5",
      )}
    >
      {open && (
        <section
          aria-label="Customer Feedback and Support Chat"
          className="flex max-h-[82dvh] w-[360px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
        >
          {/* Chat Assistant Header */}
          <div className="flex items-center justify-between gap-2 bg-primary px-4 py-3 text-primary-foreground">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20">
                <MessageCircleHeart className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold leading-tight">UrbanBite Feedback</p>
                <p className="text-[11px] opacity-85">Food review, rating or complaint</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close feedback chat"
              className="rounded-lg p-1 text-primary-foreground/80 transition hover:bg-white/15 hover:text-primary-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-3.5 text-sm">
            {/* Bot Greeting Bubble */}
            <div className="max-w-[92%] rounded-2xl rounded-tl-sm bg-secondary/70 px-3.5 py-2.5 text-xs leading-relaxed text-foreground">
              Hi! Tell us how your food or visit was today. Select a topic below — you can rate dishes, share feedback, or upload a photo/receipt for complaints.
            </div>

            {submitted ? (
              <div className="space-y-3">
                {/* User Summary Bubble */}
                <div className="ml-auto max-w-[90%] rounded-2xl rounded-tr-sm bg-primary/15 px-3.5 py-2.5 text-xs text-foreground">
                  <p className="font-semibold">{submitted.subject}</p>
                  {submitted.foodItemName && (
                    <p className="mt-0.5 text-[11px] text-primary">Dish: {submitted.foodItemName}</p>
                  )}
                  {submitted.rating != null && (
                    <p className="mt-0.5 text-amber-500">
                      {"★".repeat(submitted.rating)}
                      <span className="text-muted-foreground">{"★".repeat(5 - submitted.rating)}</span>
                    </p>
                  )}
                  <p className="mt-1 whitespace-pre-wrap">{submitted.message}</p>
                  {submitted.attachmentName && (
                    <p className="mt-1 inline-flex items-center gap-1 rounded bg-background/60 px-2 py-0.5 text-[11px]">
                      <FileText className="h-3 w-3" /> {submitted.attachmentName}
                    </p>
                  )}
                </div>

                {/* Assistant Confirmation Bubble */}
                <div className="max-w-[92%] rounded-2xl rounded-tl-sm border border-success/30 bg-success/10 px-3.5 py-3 text-xs text-foreground">
                  <p className="flex items-center gap-1.5 font-semibold text-success">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    Thank you, {submitted.customerName}!
                  </p>
                  <p className="mt-1 text-muted-foreground">
                    Your {CATEGORY_OPTIONS.find((c) => c.key === submitted.category)?.label.toLowerCase()} was sent to the UrbanBite manager team.
                    {submitted.category === "COMPLAINT"
                      ? " We will review and contact you on " + submitted.phone + " shortly."
                      : " We truly appreciate your time!"}
                  </p>
                </div>

                <Button type="button" size="sm" variant="outline" className="w-full" onClick={resetForAnother}>
                  Send Another Message
                </Button>
              </div>
            ) : (
              <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
                {/* Quick Topic Pills */}
                <div className="grid grid-cols-2 gap-1.5">
                  {CATEGORY_OPTIONS.map((opt) => {
                    const active = category === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => setCategory(opt.key)}
                        className={cn(
                          "flex flex-col items-start rounded-xl border px-2.5 py-2 text-left transition-colors",
                          active
                            ? opt.key === "COMPLAINT"
                              ? "border-destructive bg-destructive/10 text-foreground"
                              : "border-primary bg-primary/10 text-foreground"
                            : "border-border text-muted-foreground hover:bg-secondary/60",
                        )}
                      >
                        <span className="text-xs font-semibold leading-tight">{opt.label}</span>
                        <span className="text-[10px] opacity-80">{opt.hint}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Name & Phone */}
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    placeholder="Your Name *"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="h-9 text-xs"
                  />
                  <Input
                    type="tel"
                    placeholder="Phone Number *"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>

                {/* Dish Picker for Food Feedback */}
                {category === "FOOD_FEEDBACK" && (
                  <div className="relative">
                    <Utensils className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                    {dishes.length > 0 ? (
                      <select
                        aria-label="Select food item"
                        value={foodItemName}
                        onChange={(e) => setFoodItemName(e.target.value)}
                        className="h-9 w-full rounded-lg border border-input bg-background pl-8 pr-2 text-xs text-foreground outline-none focus:border-primary"
                      >
                        <option value="">Select dish (optional)</option>
                        {dishes.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <Input
                        placeholder="Food item name (optional)"
                        value={foodItemName}
                        onChange={(e) => setFoodItemName(e.target.value)}
                        className="h-9 pl-8 text-xs"
                      />
                    )}
                  </div>
                )}

                {/* Star Rating Bar */}
                <div className="flex items-center justify-between rounded-xl border border-border bg-secondary/30 px-3 py-2">
                  <span className="text-xs font-medium text-foreground">
                    {category === "COMPLAINT" ? "Rating (optional)" : "Your Rating"}
                  </span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onMouseEnter={() => setHoverRating(star)}
                        onMouseLeave={() => setHoverRating(0)}
                        onClick={() => setRating(star)}
                        aria-label={`Rate ${star} star${star > 1 ? "s" : ""}`}
                        className="p-0.5 transition-transform hover:scale-110"
                      >
                        <Star
                          className={cn(
                            "h-4 w-4",
                            star <= activeStars
                              ? "fill-amber-400 text-amber-400"
                              : "text-muted-foreground/40",
                          )}
                        />
                      </button>
                    ))}
                    <span className="ml-1 min-w-[48px] text-right text-[10px] font-medium text-muted-foreground">
                      {STAR_LABELS[activeStars] || ""}
                    </span>
                  </div>
                </div>

                {/* Subject + Quick Chips */}
                <div className="space-y-1.5">
                  <div className="flex flex-wrap gap-1">
                    {QUICK_SUBJECTS[category].map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => setSubject(chip)}
                        className={cn(
                          "rounded-full border px-2 py-0.5 text-[10px] transition-colors",
                          subject === chip
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border text-muted-foreground hover:bg-secondary",
                        )}
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                  <Input
                    placeholder="Subject *"
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>

                {/* Message */}
                <Textarea
                  rows={3}
                  placeholder={
                    category === "COMPLAINT"
                      ? "Please tell us what went wrong so we can solve it fast…"
                      : "Write your feedback about our food or service…"
                  }
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="resize-none text-xs"
                />

                {/* File Upload (Image or PDF) */}
                <div className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-border bg-background/60 px-3 py-2">
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp,.gif,.pdf,image/*,application/pdf"
                    onChange={(e) => void handleFileChange(e)}
                    className="hidden"
                  />
                  {attachment ? (
                    <div className="flex min-w-0 flex-1 items-center justify-between gap-2 text-xs">
                      <span className="inline-flex min-w-0 items-center gap-1.5 truncate font-medium text-foreground">
                        <FileText className="h-3.5 w-3.5 shrink-0 text-primary" />
                        <span className="truncate">{attachment.name}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setAttachment(null)}
                        className="text-muted-foreground hover:text-destructive"
                        title="Remove attachment"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={uploading}
                      onClick={() => fileRef.current?.click()}
                      className="flex w-full items-center justify-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
                    >
                      {uploading ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Uploading document…
                        </>
                      ) : (
                        <>
                          <Paperclip className="h-3.5 w-3.5" />
                          Upload photo or PDF document (optional)
                        </>
                      )}
                    </button>
                  )}
                </div>

                {error && (
                  <div className="flex items-start gap-1.5 rounded-lg border border-destructive/30 bg-destructive/10 px-2.5 py-2 text-xs text-destructive">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <Button type="submit" size="sm" className="h-9 w-full font-semibold" disabled={submitting || uploading}>
                  {submitting ? (
                    <>
                      <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                      Sending…
                    </>
                  ) : (
                    <>
                      <Send className="mr-1.5 h-3.5 w-3.5" />
                      Send {category === "COMPLAINT" ? "Complaint" : category === "RATING" ? "Rating" : "Feedback"}
                    </>
                  )}
                </Button>
              </form>
            )}
          </div>
        </section>
      )}

      {/* Floating Launcher Bubble */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "Minimize feedback chat" : "Open customer feedback and rating chat"}
        className="group inline-flex h-12 items-center gap-2 rounded-full border border-primary/30 bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-lg transition-transform hover:scale-105 active:scale-95"
      >
        <span className="relative flex h-5 w-5 items-center justify-center">
          <MessageCircleHeart className="h-5 w-5" />
          <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-amber-300" />
        </span>
        <span>{open ? "Close" : "Feedback / Rate"}</span>
      </button>
    </div>
  );
}
