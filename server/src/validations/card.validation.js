import { z } from "zod";
import { LABEL_COLORS } from "../constants/boards.js";
import { objectIdSchema } from "./common.js";

const labelSchema = z.object({
  name: z.string().trim().min(1).max(60),
  color: z.enum(LABEL_COLORS),
});

const checklistItemSchema = z.object({
  text: z.string().trim().min(1).max(200),
  done: z.boolean().default(false),
});

export const cardIdParamSchema = z.object({
  params: z.object({ id: objectIdSchema }),
});

export const createCardSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    title: z
      .string()
      .trim()
      .min(1, "Card title is required")
      .max(200, "Card title must be at most 200 characters"),
    description: z.string().max(5000).optional(),
  }),
});

export const updateCardSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z
    .object({
      title: z.string().trim().min(1).max(200).optional(),
      description: z.string().max(5000).optional(),
      dueDate: z.string().datetime().nullable().optional(),
      reminderOffsetMinutes: z
        .union([z.literal(60), z.literal(1440)])
        .nullable()
        .optional(),
      labels: z.array(labelSchema).max(100).optional(),
      assignees: z.array(objectIdSchema).max(50).optional(),
      checklist: z.array(checklistItemSchema).max(50).optional(),
      archived: z.boolean().optional(),
      expectedUpdatedAt: z.string().datetime().optional(),
    })
    .refine(
      (data) =>
        Object.keys(data).some((k) => k !== "expectedUpdatedAt"),
      { message: "At least one updatable field must be provided" }
    ),
});

export const moveCardSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    listId: objectIdSchema,
    position: z.number().finite().positive(),
    expectedUpdatedAt: z.string().datetime().optional(),
  }),
});