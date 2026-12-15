import { z } from "zod";
import { objectIdSchema } from "./common.js";

export const commentIdParamSchema = z.object({
  params: z.object({ id: objectIdSchema }),
});

export const createCommentSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    text: z
      .string()
      .trim()
      .min(1, "Comment cannot be empty")
      .max(2000, "Comment must be at most 2000 characters"),
    parentId: objectIdSchema.nullable().optional(),
  }),
});

export const updateCommentSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    text: z
      .string()
      .trim()
      .min(1, "Comment cannot be empty")
      .max(2000, "Comment must be at most 2000 characters"),
  }),
});