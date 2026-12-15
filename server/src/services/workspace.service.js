import crypto from "node:crypto";
import { ROLES } from "../constants/roles.js";
import { User } from "../models/User.js";
import { Activity } from "../models/Activity.js";
import { Board } from "../models/Board.js";
import { Card } from "../models/Card.js";
import { Comment } from "../models/Comment.js";
import { List } from "../models/List.js";
import { Notification } from "../models/Notification.js";
import { Workspace } from "../models/Workspace.js";
import { WorkspaceInvite } from "../models/WorkspaceInvite.js";
import { WorkspaceMember } from "../models/WorkspaceMember.js";
import { AppError } from "../utils/AppError.js";
import { hashToken } from "../utils/tokens.js";

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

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
  const [members, pendingInvites] = await Promise.all([
    WorkspaceMember.find({ workspaceId: workspace._id })
      .populate("userId", "name email avatarUrl")
      .sort({ createdAt: 1 }),
    WorkspaceInvite.find({
      workspaceId: workspace._id,
      expiresAt: { $gt: new Date() },
    })
      .sort({ createdAt: -1 })
      .select("email role createdAt expiresAt"),
  ]);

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
    pendingInvites: pendingInvites.map((inv) => ({
      id: inv._id,
      email: inv.email,
      role: inv.role,
      createdAt: inv.createdAt,
      expiresAt: inv.expiresAt,
    })),
  };
}

export async function inviteMember({ workspaceId, email, role, invitedBy }) {
  const user = await User.findOne({ email });
  if (user) {
    const existing = await WorkspaceMember.findOne({
      workspaceId,
      userId: user._id,
    });
    if (existing) {
      throw new AppError("User is already a member of this workspace", 409);
    }

    const membership = await WorkspaceMember.create({
      workspaceId,
      userId: user._id,
      role,
    });

    return {
      status: "added",
      member: {
        id: user._id,
        name: user.name,
        email: user.email,
        avatarUrl: user.avatarUrl,
        role: membership.role,
      },
      invite: null,
      rawToken: null,
    };
  }

  const existingInvite = await WorkspaceInvite.findOne({ workspaceId, email });
  if (existingInvite) {
    if (existingInvite.expiresAt > new Date()) {
      throw new AppError(
        "An invitation is already pending for this email",
        409
      );
    }
    await WorkspaceInvite.findByIdAndDelete(existingInvite._id);
  }

  const rawToken = crypto.randomBytes(32).toString("hex");
  const invite = await WorkspaceInvite.create({
    workspaceId,
    email,
    role,
    invitedBy,
    tokenHash: hashToken(rawToken),
    expiresAt: new Date(Date.now() + SEVEN_DAYS_MS),
  });

  return {
    status: "invited",
    member: null,
    invite: {
      id: invite._id,
      email: invite.email,
      role: invite.role,
      createdAt: invite.createdAt,
      expiresAt: invite.expiresAt,
    },
    rawToken,
  };
}

export async function revokeWorkspaceInvite({ workspaceId, inviteId }) {
  const deleted = await WorkspaceInvite.findOneAndDelete({
    _id: inviteId,
    workspaceId,
  });
  if (!deleted) {
    throw new AppError("Invitation not found", 404);
  }
}

export async function acceptWorkspaceInviteToken({ user, inviteToken }) {
  if (!inviteToken || !user) return null;

  const invite = await WorkspaceInvite.findOne({
    tokenHash: hashToken(inviteToken),
    expiresAt: { $gt: new Date() },
  });
  if (!invite || invite.email !== user.email) {
    return null;
  }

  const existing = await WorkspaceMember.findOne({
    workspaceId: invite.workspaceId,
    userId: user._id,
  });

  if (!existing) {
    await WorkspaceMember.create({
      workspaceId: invite.workspaceId,
      userId: user._id,
      role: invite.role,
    });
  }

  await WorkspaceInvite.findByIdAndDelete(invite._id);
  return { workspaceId: invite.workspaceId, role: invite.role };
}

export async function updateMemberRole({ workspace, targetUserId, role }) {
  if (String(targetUserId) === String(workspace.owner)) {
    throw new AppError("Cannot change the workspace owner's role", 400);
  }

  const membership = await WorkspaceMember.findOneAndUpdate(
    { workspaceId: workspace._id, userId: targetUserId },
    { role },
    { returnDocument: "after" }
  ).populate("userId", "name email avatarUrl");

  if (!membership || !membership.userId) {
    throw new AppError("Member not found in this workspace", 404);
  }

  return {
    id: membership.userId._id,
    name: membership.userId.name,
    email: membership.userId.email,
    avatarUrl: membership.userId.avatarUrl,
    role: membership.role,
  };
}

export async function removeMember({ workspace, targetUserId }) {
  if (String(targetUserId) === String(workspace.owner)) {
    throw new AppError("Cannot remove the workspace owner", 400);
  }

  const deleted = await WorkspaceMember.findOneAndDelete({
    workspaceId: workspace._id,
    userId: targetUserId,
  });

  if (!deleted) {
    throw new AppError("Member not found in this workspace", 404);
  }
}

export async function deleteWorkspace(workspaceId) {
  const boardIds = await Board.find({ workspaceId }).distinct("_id");
  if (boardIds.length > 0) {
    await Activity.deleteMany({ boardId: { $in: boardIds } });
    await Comment.deleteMany({ boardId: { $in: boardIds } });
    await Card.deleteMany({ boardId: { $in: boardIds } });
    await List.deleteMany({ boardId: { $in: boardIds } });
    await Board.deleteMany({ workspaceId });
  }
  await Notification.deleteMany({ workspaceId });
  await WorkspaceInvite.deleteMany({ workspaceId });
  await WorkspaceMember.deleteMany({ workspaceId });
  await Workspace.findByIdAndDelete(workspaceId);
}