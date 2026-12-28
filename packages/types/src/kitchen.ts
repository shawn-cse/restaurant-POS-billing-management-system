import { z } from "zod";

export const setPrioritySchema = z.object({
  isPriority: z.boolean(),
});
export type SetPriorityDto = z.infer<typeof setPrioritySchema>;

export const kotPrepTimerSchema = z.object({
  prepMinutes: z.coerce.number().int().min(1).max(180),
});
export type KotPrepTimerDto = z.infer<typeof kotPrepTimerSchema>;
