import { ROLES } from "../constants/roles.js";
import { Workspace } from "../models/Workspace.js";
import { WorkspaceMember } from "../models/WorkspaceMember.js";

export async function createWorkspace({ name, userId }) {
  const workspace = await Workspace.create({ name, owner: userId });

  try {
    await WorkspaceMember.create({
      workspaceId: workspace._id,
      userId,
      role: ROLES.OWNER,
    });
  } catch (err) {
    await Workspace.findByIdAndDelete(workspace._id);
    throw err;
  }

  return {
    id: workspace._id,
    name: workspace.name,
    owner: workspace.owner,
    role: ROLES.OWNER,
    createdAt: workspace.createdAt,
  };
}

export async function listUserWorkspaces(userId) {
  const memberships = await WorkspaceMember.find({ userId })
    .populate("workspaceId")
    .sort({ createdAt: -1 });

  return memberships
    .filter((m) => m.workspaceId)
    .map((m) => ({
      id: m.workspaceId._id,
      name: m.workspaceId.name,
      owner: m.workspaceId.owner,
      role: m.role,
      createdAt: m.workspaceId.createdAt,
    }));
}

export async function getWorkspaceDetails(workspace, membership) {
  const members = await WorkspaceMember.find({ workspaceId: workspace._id })
    .populate("userId", "name email avatarUrl")
    .sort({ createdAt: 1 });

  return {
    id: workspace._id,
    name: workspace.name,
    owner: workspace.owner,
    role: membership.role,
    createdAt: workspace.createdAt,
    members: members
      .filter((m) => m.userId)
      .map((m) => ({
        id: m.userId._id,
        name: m.userId.name,
        email: m.userId.email,
        avatarUrl: m.userId.avatarUrl,
        role: m.role,
      })),
  };
}