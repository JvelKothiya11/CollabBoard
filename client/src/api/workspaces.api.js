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