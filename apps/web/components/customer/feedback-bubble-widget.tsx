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

type WidgetMode = "FOOD_RATING" | "FEEDBACK" | "COMPLAINT";

const FEEDBACK_TOPICS = [
  "Service Speed",
  "Atmosphere",
  "Staff Behaviour",
  "Value for Money",
  "Suggestion",
];

const COMPLAINT_SUBJECTS = [
  "Late Order",
  "Wrong Item",
  "Food Quality",
  "Cleanliness / Service",
  "Billing Issue",
];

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
  const [mode, setMode] = useState<WidgetMode>("FOOD_RATING");
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [foodItemName, setFoodItemName] = useState("");
  const [rating, setRating] = useState<number>(5);
  const [generalRating, setGeneralRating] = useState<number | null>(null);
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

  const switchMode = (nextMode: WidgetMode) => {
    setMode(nextMode);
    setError(null);
    setSubject("");
    setMessage("");
    setAttachment(null);
    setFoodItemName("");
    setHoverRating(0);
    if (nextMode === "FEEDBACK") setGeneralRating(null);
  };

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

    if (mode === "FOOD_RATING") {
      if (dishes.length > 0 && !foodItemName.trim()) {
        return setError("Please choose the food item you are rating.");
      }
      if (!message.trim() || message.trim().length < 3) {
        return setError("Please leave a brief comment about the food.");
      }
    } else if (mode === "FEEDBACK") {
      if (subject.trim().length < 2) return setError("Please write or select a feedback topic.");
      if (message.trim().length < 3) return setError("Please enter your feedback comment.");
    } else {
      if (subject.trim().length < 2) return setError("Please write or select a complaint subject.");
      if (message.trim().length < 3) return setError("Please enter the details of your complaint.");
    }

    const payloadCategory: FeedbackCategoryDto =
      mode === "FOOD_RATING"
        ? "FOOD_FEEDBACK"
        : mode === "FEEDBACK"
          ? "FEEDBACK"
          : "COMPLAINT";
    const resolvedSubject =
      mode === "FOOD_RATING"
        ? foodItemName.trim() || `Food Rating (${rating}/5)`
        : subject.trim();
    const resolvedRating =
      mode === "FOOD_RATING"
        ? rating
        : mode === "FEEDBACK"
          ? generalRating
          : null;

    setSubmitting(true);
    try {
      const created = await api.post<{ id: string }>("/public/feedback", {
        customerName: customerName.trim(),
        phone: phone.trim(),
        category: payloadCategory,
        subject: resolvedSubject,
        message: message.trim(),
        rating: resolvedRating,
        foodItemName: mode === "FOOD_RATING" && foodItemName.trim() ? foodItemName.trim() : null,
        attachmentUrl: mode === "COMPLAINT" ? (attachment?.url ?? null) : null,
        attachmentName: mode === "COMPLAINT" ? (attachment?.name ?? null) : null,
      });
      setSubmitted({
        id: created.id,
        customerName: customerName.trim(),
        phone: phone.trim(),
        category: payloadCategory,
        subject: resolvedSubject,
        message: message.trim(),
        rating: resolvedRating,
        foodItemName: mode === "FOOD_RATING" && foodItemName.trim() ? foodItemName.trim() : null,
        attachmentName: mode === "COMPLAINT" ? (attachment?.name ?? null) : null,
      });
      setSubject("");
      setMessage("");
      setFoodItemName("");
      setAttachment(null);
      setGeneralRating(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not send your message. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className={cn(
        "fixed right-4 z-50 flex flex-col items-end gap-2.5 sm:right-6",
        offsetBottomMobile ? "bottom-20 lg:bottom-6" : "bottom-5",
      )}
    >
      {open && (
        <section
          aria-label="Customer Food Rating and Complaint"
          className="flex max-h-[82dvh] w-[355px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl"
        >
          <div className="flex items-center justify-between gap-2 bg-primary px-4 py-3 text-primary-foreground">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-white/20">
                <MessageCircleHeart className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold leading-tight">UrbanBite Guest Desk</p>
                <p className="text-[11px] opacity-85">Rate your food or report an issue</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close panel"
              className="rounded-lg p-1 text-primary-foreground/80 transition hover:bg-white/15 hover:text-primary-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-3.5 text-sm">
            {submitted ? (
              <div className="space-y-3">
                <div className="rounded-2xl border border-success/30 bg-success/10 px-4 py-3 text-xs text-foreground">
                  <p className="flex items-center gap-1.5 font-semibold text-success">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    Thank you, {submitted.customerName}!
                  </p>
                  <p className="mt-1.5 font-medium">{submitted.subject}</p>
                  {submitted.rating != null && (
                    <p className="mt-0.5 text-amber-500">
                      {"★".repeat(submitted.rating)}
                      <span className="text-muted-foreground">{"★".repeat(5 - submitted.rating)}</span>
                    </p>
                  )}
                  <p className="mt-1 whitespace-pre-wrap text-muted-foreground">{submitted.message}</p>
                  {submitted.attachmentName && (
                    <p className="mt-1 inline-flex items-center gap-1 rounded bg-background/60 px-2 py-0.5 text-[11px]">
                      <FileText className="h-3 w-3" /> {submitted.attachmentName}
                    </p>
                  )}
                  <p className="mt-2 text-[11px] text-muted-foreground">
                    Sent to UrbanBite Dhaka admin desk ({submitted.phone}).
                  </p>
                </div>

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="w-full"
                  onClick={() => {
                    setSubmitted(null);
                    setError(null);
                    setRating(5);
                  }}
                >
                  Send Another
                </Button>
              </div>
            ) : (
              <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
                {/* Clean mutually exclusive 3-Mode Switcher: Rate Food · Feedback · Complaint */}
                <div className="grid grid-cols-3 gap-1 rounded-xl bg-secondary/60 p-1">
                  <button
                    type="button"
                    onClick={() => switchMode("FOOD_RATING")}
                    className={cn(
                      "rounded-lg px-2 py-2 text-[11px] font-semibold transition-colors",
                      mode === "FOOD_RATING"
                        ? "bg-primary text-primary-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    Rate Food
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode("FEEDBACK")}
                    className={cn(
                      "rounded-lg px-2 py-2 text-[11px] font-semibold transition-colors",
                      mode === "FEEDBACK"
                        ? "bg-primary text-primary-foreground shadow-xs"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    Feedback
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode("COMPLAINT")}
                    className={cn(
                      "rounded-lg px-2 py-2 text-[11px] font-semibold transition-colors",
                      mode === "COMPLAINT"
                        ? "bg-destructive text-white shadow-xs"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    Complaint
                  </button>
                </div>

                {/* Common Identity: Name & Phone */}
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

                {mode === "FOOD_RATING" ? (
                  <>
                    {/* Dish selector + Star rating + Comment */}
                    <div className="relative">
                      <Utensils className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                      {dishes.length > 0 ? (
                        <select
                          aria-label="Select food item"
                          value={foodItemName}
                          onChange={(e) => setFoodItemName(e.target.value)}
                          className="h-9 w-full rounded-lg border border-input bg-background pl-8 pr-2 text-xs text-foreground outline-none focus:border-primary"
                        >
                          <option value="">Select dish to rate *</option>
                          {dishes.map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <Input
                          placeholder="Dish name (optional)"
                          value={foodItemName}
                          onChange={(e) => setFoodItemName(e.target.value)}
                          className="h-9 pl-8 text-xs"
                        />
                      )}
                    </div>

                    <div className="flex items-center justify-between rounded-xl border border-border bg-secondary/30 px-3 py-2">
                      <span className="text-xs font-medium text-foreground">Rating</span>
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

                    <Textarea
                      rows={3}
                      placeholder="Leave a comment about taste, portion, or freshness *"
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      className="resize-none text-xs"
                    />
                  </>
                ) : mode === "FEEDBACK" ? (
                  <>
                    {/* General Feedback Topic + Optional Overall Stars + Comment */}
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap gap-1">
                        {FEEDBACK_TOPICS.map((chip) => (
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
                        placeholder="Feedback topic or subject *"
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        className="h-9 text-xs"
                      />
                    </div>

                    <div className="flex items-center justify-between rounded-xl border border-border bg-secondary/30 px-3 py-2">
                      <span className="text-xs font-medium text-foreground">Experience (optional)</span>
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onMouseEnter={() => setHoverRating(star)}
                            onMouseLeave={() => setHoverRating(0)}
                            onClick={() => setGeneralRating(generalRating === star ? null : star)}
                            aria-label={`Rate experience ${star} star${star > 1 ? "s" : ""}`}
                            className="p-0.5 transition-transform hover:scale-110"
                          >
                            <Star
                              className={cn(
                                "h-4 w-4",
                                star <= (hoverRating || generalRating || 0)
                                  ? "fill-amber-400 text-amber-400"
                                  : "text-muted-foreground/40",
                              )}
                            />
                          </button>
                        ))}
                      </div>
                    </div>

                    <Textarea
                      rows={3}
                      placeholder="Share your feedback or suggestion *"
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      className="resize-none text-xs"
                    />
                  </>
                ) : (
                  <>
                    {/* Complaint / Feedback Subject + Details + Document Upload */}
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap gap-1">
                        {COMPLAINT_SUBJECTS.map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            onClick={() => setSubject(chip)}
                            className={cn(
                              "rounded-full border px-2 py-0.5 text-[10px] transition-colors",
                              subject === chip
                                ? "border-destructive bg-destructive text-white"
                                : "border-border text-muted-foreground hover:bg-secondary",
                            )}
                          >
                            {chip}
                          </button>
                        ))}
                      </div>
                      <Input
                        placeholder="Write or select subject *"
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        className="h-9 text-xs"
                      />
                    </div>

                    <Textarea
                      rows={3}
                      placeholder="Describe the issue or feedback in detail *"
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      className="resize-none text-xs"
                    />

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
                              Upload photo or PDF receipt (optional)
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </>
                )}

                {error && (
                  <div className="flex items-start gap-1.5 rounded-lg border border-destructive/30 bg-destructive/10 px-2.5 py-2 text-xs text-destructive">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <Button
                  type="submit"
                  size="sm"
                  className={cn(
                    "h-9 w-full font-semibold",
                    mode === "COMPLAINT" && "bg-destructive text-white hover:bg-destructive/90",
                  )}
                  disabled={submitting || uploading}
                >
                  {submitting ? (
                    <>
                      <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                      Sending…
                    </>
                  ) : (
                    <>
                      <Send className="mr-1.5 h-3.5 w-3.5" />
                      {mode === "FOOD_RATING"
                        ? "Submit Food Rating"
                        : mode === "FEEDBACK"
                          ? "Submit Feedback"
                          : "Submit Complaint"}
                    </>
                  )}
                </Button>
              </form>
            )}
          </div>
        </section>
      )}

      {/* Sleek compact floating launcher */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "Close feedback desk" : "Rate food or send feedback"}
        className="inline-flex h-11 items-center gap-2 rounded-full border border-primary/25 bg-primary px-3.5 text-xs font-semibold text-primary-foreground shadow-lg transition-transform hover:scale-105 active:scale-95"
      >
        <MessageCircleHeart className="h-4 w-4" />
        <span>{open ? "Close" : "Rate & Feedback"}</span>
      </button>
    </div>
  );
}
