import { Router } from "express";
import { create, getOne, list } from "../controllers/workspace.controller.js";
import { authenticate } from "../middleware/auth.js";
import { requireWorkspaceRole } from "../middleware/rbac.js";
import { validate } from "../middleware/validate.js";
import {
  createWorkspaceSchema,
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

export default router;