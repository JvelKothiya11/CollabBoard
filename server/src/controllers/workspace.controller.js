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
  revokeWorkspaceInvite,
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
  const result = await inviteMember({
    workspaceId: req.workspace._id,
    email: req.body.email,
    role: req.body.role,
    invitedBy: req.user.id,
  });

  if (result.status === "added") {
    await createNotificationsForUsers(req, {
      recipientIds: [result.member.id],
      actorId: req.user.id,
      workspaceId: req.workspace._id,
      type: "invite",
      meta: {
        workspaceName: req.workspace.name,
        role: result.member.role,
      },
    });

    try {
      await sendWorkspaceInviteEmail({
        to: result.member.email,
        inviterName: req.user.name,
        workspaceName: req.workspace.name,
        role: result.member.role,
        inviteUrl: env.clientUrl,
        isPendingSignup: false,
      });
    } catch (err) {
      console.error("Failed to send workspace invite email:", err.message);
    }

    return res.status(201).json({
      success: true,
      data: { status: "added", member: result.member, invite: null },
      error: null,
    });
  }

  const inviteUrl = `${env.clientUrl}/register?invite=${encodeURIComponent(
    result.rawToken
  )}&email=${encodeURIComponent(result.invite.email)}`;

  try {
    await sendWorkspaceInviteEmail({
      to: result.invite.email,
      inviterName: req.user.name,
      workspaceName: req.workspace.name,
      role: result.invite.role,
      inviteUrl,
      isPendingSignup: true,
    });
  } catch (err) {
    console.error("Failed to send pending invite email:", err.message);
  }

  res.status(201).json({
    success: true,
    data: { status: "invited", member: null, invite: result.invite },
    error: null,
  });
}

export async function revokeInviteHandler(req, res) {
  await revokeWorkspaceInvite({
    workspaceId: req.workspace._id,
    inviteId: req.params.inviteId,
  });

  res.status(200).json({
    success: true,
    data: { message: "Invitation revoked" },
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