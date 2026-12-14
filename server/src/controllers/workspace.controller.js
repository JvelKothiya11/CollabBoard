import {
  createWorkspace,
  getWorkspaceDetails,
  listUserWorkspaces,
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