"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { FeedbackCategoryDto, FeedbackStatusDto } from "@urbanbite/types";
import { api } from "@/lib/api";

export interface FeedbackEntry {
  id: string;
  branchId: string;
  customerId: string | null;
  customerName: string;
  phone: string;
  category: FeedbackCategoryDto;
  subject: string;
  message: string;
  rating: number | null;
  foodItemName: string | null;
  attachmentUrl: string | null;
  attachmentName: string | null;
  status: FeedbackStatusDto;
  adminNote: string | null;
  resolvedById: string | null;
  resolvedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface FoodRatingRankItem {
  foodItemName: string;
  categoryName: string | null;
  averageRating: number | null;
  reviewCount: number;
  isLowRated: boolean;
}

export interface FeedbackListResponse {
  items: FeedbackEntry[];
  foodRatings: FoodRatingRankItem[];
  summary: {
    total: number;
    reviewCount: number;
    solvedCount: number;
    complaintsCount: number;
    openComplaintsCount?: number;
    feedbackCount?: number;
    ratedCount: number;
    avgRating: number | null;
  };
}

export function useFeedbackList(
  branchId: string | null,
  filters: {
    status?: FeedbackStatusDto | "ALL";
    category?: FeedbackCategoryDto | "ALL";
    excludeCategory?: FeedbackCategoryDto;
    q?: string;
  },
) {
  return useQuery({
    queryKey: [
      "feedback",
      branchId,
      filters.status ?? "ALL",
      filters.category ?? "ALL",
      filters.excludeCategory ?? "",
      filters.q ?? "",
    ],
    queryFn: () => {
      const sp = new URLSearchParams({ branchId: branchId ?? "" });
      if (filters.status && filters.status !== "ALL") sp.set("status", filters.status);
      if (filters.category && filters.category !== "ALL") sp.set("category", filters.category);
      if (filters.excludeCategory) sp.set("excludeCategory", filters.excludeCategory);
      if (filters.q?.trim()) sp.set("q", filters.q.trim());
      return api.get<FeedbackListResponse>(`/feedback?${sp.toString()}`);
    },
    enabled: !!branchId,
    refetchInterval: 15_000,
  });
}

export function useUpdateFeedbackStatus(branchId: string | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: string; status?: FeedbackStatusDto; adminNote?: string | null }) =>
      api.patch<FeedbackEntry>(
        `/feedback/${v.id}?branchId=${branchId}`,
        {
          ...(v.status !== undefined ? { status: v.status } : {}),
          ...(v.adminNote !== undefined ? { adminNote: v.adminNote } : {}),
        },
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["feedback"] });
    },
  });
}

export function useDeleteFeedback(branchId: string | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/feedback/${id}?branchId=${branchId}`),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["feedback"] });
    },
  });
}
