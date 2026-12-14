import { Router } from "express";
import { ROLES } from "../constants/roles.js";
import { updateListHandler } from "../controllers/board.controller.js";
import { authenticate } from "../middleware/auth.js";
import { requireListRole } from "../middleware/rbac.js";
import { validate } from "../middleware/validate.js";
import { updateListSchema } from "../validations/board.validation.js";

const router = Router();

router.use(authenticate);

router.patch(
  "/:id",
  validate(updateListSchema),
  requireListRole(ROLES.OWNER, ROLES.EDITOR),
  updateListHandler
);

export default router;