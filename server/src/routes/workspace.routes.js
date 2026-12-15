import { Router } from "express";
import { ROLES } from "../constants/roles.js";
import {
  createBoardHandler,
  getUpNextHandler,
  listBoards,
  searchWorkspaceHandler,
} from "../controllers/board.controller.js";
import {
  create,
  getOne,
  invite,
  list,
  remove,
  removeMemberHandler,
  revokeInviteHandler,
  updateRole,
} from "../controllers/workspace.controller.js";
import { authenticate } from "../middleware/auth.js";
import { inviteLimiter, searchLimiter } from "../middleware/rateLimiters.js";
import { requireWorkspaceRole } from "../middleware/rbac.js";
import { validate } from "../middleware/validate.js";
import {
  createBoardSchema,
  listBoardsSchema,
  searchCardsSchema,
} from "../validations/board.validation.js";
import {
  createWorkspaceSchema,
  inviteMemberSchema,
  inviteParamSchema,
  memberParamSchema,
  updateMemberRoleSchema,
  workspaceIdParamSchema,
} from "../validations/workspace.validation.js";

const router = Router();

router.use(authenticate);

router.get("/", list);
router.post("/", validate(createWorkspaceSchema), create);
router.get(
  "/:id",
  validate(workspaceIdParamSchema),
  requireWorkspaceRole(),
  getOne
);
router.delete(
  "/:id",
  validate(workspaceIdParamSchema),
  requireWorkspaceRole(ROLES.OWNER),
  remove
);
router.post(
  "/:id/invite",
  inviteLimiter,
  validate(inviteMemberSchema),
  requireWorkspaceRole(ROLES.OWNER),
  invite
);
router.patch(
  "/:id/members/:userId",
  validate(updateMemberRoleSchema),
  requireWorkspaceRole(ROLES.OWNER),
  updateRole
);
router.delete(
  "/:id/members/:userId",
  validate(memberParamSchema),
  requireWorkspaceRole(ROLES.OWNER),
  removeMemberHandler
);
router.delete(
  "/:id/invites/:inviteId",
  validate(inviteParamSchema),
  requireWorkspaceRole(ROLES.OWNER),
  revokeInviteHandler
);
router.get(
  "/:id/boards",
  validate(listBoardsSchema),
  requireWorkspaceRole(),
  listBoards
);
router.post(
  "/:id/boards",
  validate(createBoardSchema),
  requireWorkspaceRole(ROLES.OWNER, ROLES.EDITOR),
  createBoardHandler
);
router.get(
  "/:id/search",
  searchLimiter,
  validate(searchCardsSchema),
  requireWorkspaceRole(),
  searchWorkspaceHandler
);
router.get(
  "/:id/up-next",
  validate(workspaceIdParamSchema),
  requireWorkspaceRole(),
  getUpNextHandler
);

export default router;