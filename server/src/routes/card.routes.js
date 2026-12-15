import { Router } from "express";
import { ROLES } from "../constants/roles.js";
import {
  deleteCardHandler,
  moveCardHandler,
  updateCardHandler,
} from "../controllers/card.controller.js";
import {
  createCommentHandler,
  listCommentsHandler,
} from "../controllers/comment.controller.js";
import { authenticate } from "../middleware/auth.js";
import { requireCardRole } from "../middleware/rbac.js";
import { validate } from "../middleware/validate.js";
import {
  cardIdParamSchema,
  moveCardSchema,
  updateCardSchema,
} from "../validations/card.validation.js";
import { createCommentSchema } from "../validations/comment.validation.js";

const router = Router();

router.use(authenticate);

router.patch(
  "/:id",
  validate(updateCardSchema),
  requireCardRole(ROLES.OWNER, ROLES.EDITOR),
  updateCardHandler
);
router.patch(
  "/:id/move",
  validate(moveCardSchema),
  requireCardRole(ROLES.OWNER, ROLES.EDITOR),
  moveCardHandler
);
router.delete(
  "/:id",
  validate(cardIdParamSchema),
  requireCardRole(ROLES.OWNER),
  deleteCardHandler
);
router.get(
  "/:id/comments",
  validate(cardIdParamSchema),
  requireCardRole(),
  listCommentsHandler
);
router.post(
  "/:id/comments",
  validate(createCommentSchema),
  requireCardRole(ROLES.OWNER, ROLES.EDITOR),
  createCommentHandler
);

export default router;