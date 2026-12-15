import { z } from "zod";
import { ROLES } from "../constants/roles.js";
import { emailSchema, objectIdSchema } from "./common.js";

const assignableRoleSchema = z.enum([ROLES.EDITOR, ROLES.VIEWER]);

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

export const inviteMemberSchema = z.object({
  params: z.object({
    id: objectIdSchema,
  }),
  body: z.object({
    email: emailSchema,
    role: assignableRoleSchema.default(ROLES.EDITOR),
  }),
});

export const updateMemberRoleSchema = z.object({
  params: z.object({
    id: objectIdSchema,
    userId: objectIdSchema,
  }),
  body: z.object({
    role: assignableRoleSchema,
  }),
});

export const memberParamSchema = z.object({
  params: z.object({
    id: objectIdSchema,
    userId: objectIdSchema,
  }),
});

export const inviteParamSchema = z.object({
  params: z.object({
    id: objectIdSchema,
    inviteId: objectIdSchema,
  }),
});