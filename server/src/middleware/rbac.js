import { Workspace } from "../models/Workspace.js";
import { WorkspaceMember } from "../models/WorkspaceMember.js";
import { AppError } from "../utils/AppError.js";

export function requireWorkspaceRole(...allowedRoles) {
  return async (req, _res, next) => {
    const workspaceId = req.params.id;
    const workspace = await Workspace.findById(workspaceId);

    if (!workspace) {
      return next(new AppError("Workspace not found", 404));
    }

    const membership = await WorkspaceMember.findOne({
      workspaceId: workspace._id,
      userId: req.user.id,
    });

    if (!membership) {
      return next(new AppError("You do not have access to this workspace", 403));
    }

    if (allowedRoles.length > 0 && !allowedRoles.includes(membership.role)) {
      return next(
        new AppError("Insufficient permissions for this action", 403)
      );
    }

    req.workspace = workspace;
    req.workspaceMember = membership;
    next();
  };
}