import { Router } from "express";
import {
  listNotificationsHandler,
  markAllReadHandler,
  markReadHandler,
} from "../controllers/notification.controller.js";
import { authenticate } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import {
  listNotificationsSchema,
  notificationIdParamSchema,
} from "../validations/notification.validation.js";

const router = Router();

router.use(authenticate);

router.get("/", validate(listNotificationsSchema), listNotificationsHandler);
router.post("/read-all", markAllReadHandler);
router.patch("/:id/read", validate(notificationIdParamSchema), markReadHandler);

export default router;
