import { Router } from "express";
import { ROLES } from "../constants/roles.js";
import {
  createBoardLabelHandler,
  createListHandler,
  deleteBoardHandler,
  deleteBoardLabelHandler,
  getBoardHandler,
  listActivityHandler,
  searchBoardHandler,
  updateBoardHandler,
  updateBoardLabelHandler,
} from "../controllers/board.controller.js";
import { authenticate } from "../middleware/auth.js";
import { searchLimiter } from "../middleware/rateLimiters.js";
import { requireBoardRole } from "../middleware/rbac.js";
import { validate } from "../middleware/validate.js";
import {
  boardIdParamSchema,
  createBoardLabelSchema,
  createListSchema,
  deleteBoardLabelSchema,
  listActivitySchema,
  searchCardsSchema,
  updateBoardLabelSchema,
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
router.get(
  "/:id/activity",
  validate(listActivitySchema),
  requireBoardRole(),
  listActivityHandler
);
router.post(
  "/:id/labels",
  validate(createBoardLabelSchema),
  requireBoardRole(ROLES.OWNER, ROLES.EDITOR),
  createBoardLabelHandler
);
router.patch(
  "/:id/labels/:labelId",
  validate(updateBoardLabelSchema),
  requireBoardRole(ROLES.OWNER, ROLES.EDITOR),
  updateBoardLabelHandler
);
router.delete(
  "/:id/labels/:labelId",
  validate(deleteBoardLabelSchema),
  requireBoardRole(ROLES.OWNER),
  deleteBoardLabelHandler
);
router.get(
  "/:id/search",
  searchLimiter,
  validate(searchCardsSchema),
  requireBoardRole(),
  searchBoardHandler
);

export default router;