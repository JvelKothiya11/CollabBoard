import { Router } from "express";
import { ROLES } from "../constants/roles.js";
import { createCardHandler } from "../controllers/card.controller.js";
import { updateListHandler } from "../controllers/board.controller.js";
import { authenticate } from "../middleware/auth.js";
import { requireListRole } from "../middleware/rbac.js";
import { validate } from "../middleware/validate.js";
import { createCardSchema } from "../validations/card.validation.js";
import { updateListSchema } from "../validations/board.validation.js";

const router = Router();

router.use(authenticate);

router.patch(
  "/:id",
  validate(updateListSchema),
  requireListRole(ROLES.OWNER, ROLES.EDITOR),
  updateListHandler
);

router.post(
  "/:id/cards",
  validate(createCardSchema),
  requireListRole(ROLES.OWNER, ROLES.EDITOR),
  createCardHandler
);

export default router;