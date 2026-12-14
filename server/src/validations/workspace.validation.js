import { z } from "zod";

export const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, "Invalid resource ID format");

export const createWorkspaceSchema = z.object({
  body: z.object({
    name: z
      .string()
      .trim()
      .min(2, "Workspace name must be at least 2 characters")
      .max(80, "Workspace name must be at most 80 characters"),
  }),
});

export const workspaceIdParamSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
});