import { apiClient } from "./client";

export async function listWorkspacesRequest() {
  const res = await apiClient.get("/workspaces");
  return res.data.data.workspaces;
}

export async function createWorkspaceRequest(payload) {
  const res = await apiClient.post("/workspaces", payload);
  return res.data.data.workspace;
}

export async function getWorkspaceDetailsRequest(workspaceId) {
  const res = await apiClient.get(`/workspaces/${workspaceId}`);
  return res.data.data.workspace;
}

export async function inviteMemberRequest({ workspaceId, email, role }) {
  const res = await apiClient.post(`/workspaces/${workspaceId}/invite`, {
    email,
    role,
  });
  return res.data.data;
}

export async function revokeInviteRequest({ workspaceId, inviteId }) {
  const res = await apiClient.delete(
    `/workspaces/${workspaceId}/invites/${inviteId}`
  );
  return res.data.data;
}

export async function updateMemberRoleRequest({ workspaceId, userId, role }) {
  const res = await apiClient.patch(
    `/workspaces/${workspaceId}/members/${userId}`,
    { role }
  );
  return res.data.data.member;
}

export async function removeMemberRequest({ workspaceId, userId }) {
  const res = await apiClient.delete(
    `/workspaces/${workspaceId}/members/${userId}`
  );
  return res.data.data;
}

export async function deleteWorkspaceRequest(workspaceId) {
  const res = await apiClient.delete(`/workspaces/${workspaceId}`);
  return res.data.data;
}