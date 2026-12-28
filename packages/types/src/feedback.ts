import { z } from "zod";

export const FEEDBACK_CATEGORIES = [
  "FOOD_FEEDBACK",
  "RATING",
  "COMPLAINT",
  "FEEDBACK",
] as const;
export type FeedbackCategoryDto = (typeof FEEDBACK_CATEGORIES)[number];

export const FEEDBACK_STATUSES = [
  "NEW",
  "IN_REVIEW",
  "SOLVED",
  "CLOSED",
] as const;
export type FeedbackStatusDto = (typeof FEEDBACK_STATUSES)[number];

export const createFeedbackSchema = z.object({
  branchId: z.string().min(1).optional(),
  customerName: z.string().trim().min(1, "Please enter your name").max(100),
  phone: z
    .string()
    .trim()
    .min(3, "Please enter a valid phone number")
    .max(30)
    .regex(/^[+0-9 ()-]+$/, "Phone number must contain digits only"),
  category: z.enum(FEEDBACK_CATEGORIES).default("FEEDBACK"),
  subject: z.string().trim().min(2, "Please enter a subject").max(140),
  message: z.string().trim().min(3, "Please write your message").max(2000),
  rating: z.coerce.number().int().min(1).max(5).nullable().optional(),
  foodItemName: z.string().trim().max(120).nullable().optional(),
  attachmentUrl: z
    .string()
    .trim()
    .max(400)
    .refine(
      (v) => v.startsWith("/api/uploads/"),
      "Invalid attachment reference",
    )
    .nullable()
    .optional(),
  attachmentName: z.string().trim().max(180).nullable().optional(),
});
export type CreateFeedbackDto = z.infer<typeof createFeedbackSchema>;

export const updateFeedbackStatusSchema = z
  .object({
    status: z.enum(FEEDBACK_STATUSES).optional(),
    adminNote: z.string().trim().max(1000).nullable().optional(),
  })
  .refine((v) => v.status !== undefined || v.adminNote !== undefined, {
    message: "Provide a status or note to update",
  });
export type UpdateFeedbackStatusDto = z.infer<typeof updateFeedbackStatusSchema>;
