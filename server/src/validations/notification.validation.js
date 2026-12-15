import { z } from "zod";
import { objectIdSchema } from "./common.js";

export const listNotificationsSchema = z.object({
  query: z.object({
    unreadOnly: z.enum(["true", "false"]).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  }),
});

export const notificationIdParamSchema = z.object({
  params: z.object({ id: objectIdSchema }),
});
