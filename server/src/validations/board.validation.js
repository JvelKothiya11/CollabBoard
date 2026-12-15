import { z } from "zod";
import {
  BOARD_COLORS,
  BOARD_TEMPLATES,
  LABEL_COLORS,
  LIST_COLORS,
} from "../constants/boards.js";
import { objectIdSchema } from "./common.js";

const templateKeys = Object.keys(BOARD_TEMPLATES);

export const listBoardsSchema = z.object({
  params: z.object({ id: objectIdSchema }),
});

export const createBoardSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    title: z
      .string()
      .trim()
      .min(1, "Board title is required")
      .max(100, "Board title must be at most 100 characters"),
    color: z.enum(BOARD_COLORS).default("blue"),
    template: z.enum(templateKeys).default("blank"),
  }),
});

export const boardIdParamSchema = z.object({
  params: z.object({ id: objectIdSchema }),
});

export const updateBoardSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z
    .object({
      title: z.string().trim().min(1).max(100).optional(),
      color: z.enum(BOARD_COLORS).optional(),
      archived: z.boolean().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: "At least one field must be provided",
    }),
});

export const createListSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    title: z
      .string()
      .trim()
      .min(1, "List title is required")
      .max(80, "List title must be at most 80 characters"),
  }),
});

export const updateListSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z
    .object({
      title: z.string().trim().min(1).max(80).optional(),
      color: z.enum(LIST_COLORS).optional(),
      position: z.number().finite().positive().optional(),
      limit: z.number().int().min(1).max(100).nullable().optional(),
      archived: z.boolean().optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: "At least one field must be provided",
    }),
});

export const listActivitySchema = z.object({
  params: z.object({ id: objectIdSchema }),
  query: z.object({
    limit: z.coerce.number().int().min(1).max(100).optional(),
    before: objectIdSchema.optional(),
  }),
});

export const createBoardLabelSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  body: z.object({
    name: z
      .string()
      .trim()
      .min(1, "Label name is required")
      .max(60, "Label name must be at most 60 characters"),
    color: z.enum(LABEL_COLORS).default("backend"),
  }),
});

export const updateBoardLabelSchema = z.object({
  params: z.object({
    id: objectIdSchema,
    labelId: objectIdSchema,
  }),
  body: z
    .object({
      name: z.string().trim().min(1).max(60).optional(),
      color: z.enum(LABEL_COLORS).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: "At least one field must be provided",
    }),
});

export const deleteBoardLabelSchema = z.object({
  params: z.object({
    id: objectIdSchema,
    labelId: objectIdSchema,
  }),
});

export const searchCardsSchema = z.object({
  params: z.object({ id: objectIdSchema }),
  query: z.object({
    q: z.string().trim().max(100).optional(),
    limit: z.coerce.number().int().min(1).max(50).optional(),
  }),
});