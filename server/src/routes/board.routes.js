import { Router } from "express";
import { ROLES } from "../constants/roles.js";
import {
  createListHandler,
  deleteBoardHandler,
  getBoardHandler,
  updateBoardHandler,
} from "../controllers/board.controller.js";
import { authenticate } from "../middleware/auth.js";
import { requireBoardRole } from "../middleware/rbac.js";
import { validate } from "../middleware/validate.js";
import {
  boardIdParamSchema,
  createListSchema,
  updateBoardSchema,
} from "../validations/board.validation.js";

const router = Router();

router.use(authenticate);

router.get("/:id", validate(boardIdParamSchema), requireBoardRole(), getBoardHandler);
router.patch(
  "/:id",
  validate(updateBoardSchema),
  requireBoardRole(ROLES.OWNER, ROLES.EDITOR),
  updateBoardHandler
);
router.delete(
  "/:id",
  validate(boardIdParamSchema),
  requireBoardRole(ROLES.OWNER),
  deleteBoardHandler
);
router.post(
  "/:id/lists",
  validate(createListSchema),
  requireBoardRole(ROLES.OWNER, ROLES.EDITOR),
  createListHandler
);

export default router;