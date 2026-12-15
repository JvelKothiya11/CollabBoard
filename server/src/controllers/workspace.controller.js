import { env } from "../config/env.js";
import { Board } from "../models/Board.js";
import { createNotificationsForUsers } from "../services/notification.service.js";
import { ejectUserFromBoards } from "../sockets/emitter.js";
import { sendWorkspaceInviteEmail } from "../utils/mailer.js";
import {
  createWorkspace,
  deleteWorkspace,
  getWorkspaceDetails,
  inviteMember,
  listUserWorkspaces,
  removeMember,
  updateMemberRole,
} from "../services/workspace.service.js";

export async function create(req, res) {
  const workspace = await createWorkspace({
    name: req.body.name,
    userId: req.user.id,
  });

  res.status(201).json({
    success: true,
    data: { workspace },
    error: null,
  });
}

export async function list(req, res) {
  const workspaces = await listUserWorkspaces(req.user.id);

  res.status(200).json({
    success: true,
    data: { workspaces },
    error: null,
  });
}

export async function getOne(req, res) {
  const workspace = await getWorkspaceDetails(
    req.workspace,
    req.workspaceMember
  );

  res.status(200).json({
    success: true,
    data: { workspace },
    error: null,
  });
}

export async function invite(req, res) {
  const member = await inviteMember({
    workspaceId: req.workspace._id,
    email: req.body.email,
    role: req.body.role,
  });

  await createNotificationsForUsers(req, {
    recipientIds: [member.id],
    actorId: req.user.id,
    workspaceId: req.workspace._id,
    type: "invite",
    meta: {
      workspaceName: req.workspace.name,
      role: member.role,
    },
  });

  try {
    await sendWorkspaceInviteEmail({
      to: member.email,
      inviterName: req.user.name,
      workspaceName: req.workspace.name,
      role: member.role,
      inviteUrl: env.clientUrl,
    });
  } catch (err) {
    console.error("Failed to send workspace invite email:", err.message);
  }

  res.status(201).json({
    success: true,
    data: { member },
    error: null,
  });
}

export async function updateRole(req, res) {
  const member = await updateMemberRole({
    workspace: req.workspace,
    targetUserId: req.params.userId,
    role: req.body.role,
  });

  res.status(200).json({
    success: true,
    data: { member },
    error: null,
  });
}

export async function removeMemberHandler(req, res) {
  await removeMember({
    workspace: req.workspace,
    targetUserId: req.params.userId,
  });

  const boardIds = await Board.find({
    workspaceId: req.workspace._id,
  }).distinct("_id");
  await ejectUserFromBoards(req, req.params.userId, boardIds);

  res.status(200).json({
    success: true,
    data: { message: "Member removed successfully" },
    error: null,
  });
}

export async function remove(req, res) {
  await deleteWorkspace(req.workspace._id);

  res.status(200).json({
    success: true,
    data: { message: "Workspace deleted successfully" },
    error: null,
  });
}