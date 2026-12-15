import { Router } from "express";
import { ROLES } from "../constants/roles.js";
import {
  deleteCommentHandler,
  updateCommentHandler,
} from "../controllers/comment.controller.js";
import { authenticate } from "../middleware/auth.js";
import { requireCommentRole } from "../middleware/rbac.js";
import { validate } from "../middleware/validate.js";
import {
  commentIdParamSchema,
  updateCommentSchema,
} from "../validations/comment.validation.js";

const router = Router();

router.use(authenticate);

router.patch(
  "/:id",
  validate(updateCommentSchema),
  requireCommentRole(ROLES.OWNER, ROLES.EDITOR),
  updateCommentHandler
);
router.delete(
  "/:id",
  validate(commentIdParamSchema),
  requireCommentRole(ROLES.OWNER, ROLES.EDITOR),
  deleteCommentHandler
);

export default router;