import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Ellipsis } from "lucide-react";
import { getApiErrorMessage } from "../../api/auth.api";
import {
  deleteWorkspaceRequest,
  removeMemberRequest,
  revokeInviteRequest,
  updateMemberRoleRequest,
} from "../../api/workspaces.api";
import { useAuthStore } from "../../store/authStore";
import { useToastStore } from "../../store/toastStore";
import { useWorkspaceStore } from "../../store/workspaceStore";
import { formatRelativeTime } from "../../utils/time";
import { RoleSelect } from "./RoleSelect";

const AVATAR_TONES = [
  "bg-label-design-bg text-label-design",
  "bg-label-backend-bg text-label-backend",
  "bg-label-bug-bg text-label-bug",
  "bg-label-research-bg text-label-research",
  "bg-label-infra-bg text-label-infra",
];

export function MembersPage() {
  const { activeWorkspace, workspaceDetails } = useOutletContext();
  const currentUser = useAuthStore((s) => s.user);
  const setActiveWorkspaceId = useWorkspaceStore((s) => s.setActiveWorkspaceId);
  const addToast = useToastStore((s) => s.addToast);
  const queryClient = useQueryClient();

  const [openMenuUserId, setOpenMenuUserId] = useState(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleteConfirmName, setDeleteConfirmName] = useState("");

  const isOwner = activeWorkspace?.role === "owner";
  const members = workspaceDetails?.members || [];
  const pendingInvites = workspaceDetails?.pendingInvites || [];

  const updateRoleMutation = useMutation({
    mutationFn: updateMemberRoleRequest,
    onSuccess: async (member) => {
      await queryClient.invalidateQueries({
        queryKey: ["workspace", activeWorkspace.id],
      });
      addToast({
        message: `Updated ${member.name}'s role to ${member.role}`,
      });
    },
    onError: (err) => {
      addToast({ message: getApiErrorMessage(err, "Could not update role.") });
    },
  });

  const removeMutation = useMutation({
    mutationFn: removeMemberRequest,
    onSuccess: async () => {
      setOpenMenuUserId(null);
      await queryClient.invalidateQueries({
        queryKey: ["workspace", activeWorkspace.id],
      });
      addToast({ message: "Member removed from workspace" });
    },
    onError: (err) => {
      addToast({
        message: getApiErrorMessage(err, "Could not remove member."),
      });
    },
  });

  const revokeInviteMutation = useMutation({
    mutationFn: revokeInviteRequest,
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["workspace", activeWorkspace.id],
      });
      addToast({ message: "Pending invitation revoked" });
    },
    onError: (err) => {
      addToast({
        message: getApiErrorMessage(err, "Could not revoke invitation."),
        tone: "danger",
      });
    },
  });

  const deleteWsMutation = useMutation({
    mutationFn: deleteWorkspaceRequest,
    onSuccess: async () => {
      setActiveWorkspaceId(null);
      await queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      addToast({ message: `Deleted ${activeWorkspace.name}` });
    },
    onError: (err) => {
      addToast({
        message: getApiErrorMessage(err, "Could not delete workspace."),
      });
    },
  });

  return (
    <div className="max-w-[1040px] mx-auto space-y-8">
      <div>
        <h1 className="font-display text-[34px] sm:text-[40px] leading-[1.1] font-normal">
          Members
        </h1>
      </div>

      {/* Members table */}
      <div className="rounded-list border border-line bg-card shadow-rest">
        <div className="hidden sm:grid sm:grid-cols-[1.5fr_1.4fr_1fr_auto] gap-4 px-5 py-3 border-b border-line text-[12px] font-medium text-muted">
          <span>Name</span>
          <span>Email</span>
          <span>Role</span>
          <span className="w-8 text-right" />
        </div>

        <ul className="divide-y divide-line">
          {members.map((member, index) => {
            const isSelf = member.id === currentUser?.id;
            const tone = AVATAR_TONES[index % AVATAR_TONES.length];
            const initial = (member.name?.[0] || "?").toUpperCase();
            const canManageRow = isOwner && member.role !== "owner";

            return (
              <li
                key={member.id}
                className="grid grid-cols-1 sm:grid-cols-[1.5fr_1.4fr_1fr_auto] gap-3 sm:gap-4 items-center px-5 py-3.5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-8 h-8 shrink-0 rounded-full text-[13px] font-semibold flex items-center justify-center ${tone}`}
                  >
                    {initial}
                  </span>
                  <span className="truncate text-[14px] font-medium text-ink">
                    {member.name}
                    {isSelf && (
                      <span className="ml-1.5 text-muted font-normal">
                        (you)
                      </span>
                    )}
                  </span>
                </div>

                <div className="text-[13.5px] text-muted truncate">
                  {member.email}
                </div>

                <div>
                  <RoleSelect
                    value={member.role}
                    canEdit={isOwner}
                    disabled={updateRoleMutation.isPending}
                    onChange={(nextRole) =>
                      updateRoleMutation.mutate({
                        workspaceId: activeWorkspace.id,
                        userId: member.id,
                        role: nextRole,
                      })
                    }
                  />
                </div>

                <div className="relative w-8 flex justify-end">
                  {canManageRow && (
                    <>
                      <button
                        type="button"
                        aria-label={`Actions for ${member.name}`}
                        onClick={() =>
                          setOpenMenuUserId((prev) =>
                            prev === member.id ? null : member.id
                          )
                        }
                        className="p-1.5 rounded-ctl text-muted hover:text-ink hover:bg-col cursor-pointer"
                      >
                        <Ellipsis size={16} />
                      </button>

                      {openMenuUserId === member.id && (
                        <div className="absolute right-0 top-full mt-1 w-[190px] z-40 rounded-card border border-line bg-card p-1.5 shadow-lift">
                          <button
                            type="button"
                            disabled={removeMutation.isPending}
                            onClick={() =>
                              removeMutation.mutate({
                                workspaceId: activeWorkspace.id,
                                userId: member.id,
                              })
                            }
                            className="w-full px-2.5 py-1.5 rounded-ctl text-left text-[13px] text-dan hover:bg-dan-bg cursor-pointer"
                          >
                            Remove from workspace
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Pending invitations */}
      <section aria-labelledby="pending-invites-heading">
        <h2
          id="pending-invites-heading"
          className="font-display text-[22px] leading-[1.2] font-normal"
        >
          Pending invitations
        </h2>

        {pendingInvites.length === 0 ? (
          <div className="mt-3 rounded-list border border-line bg-card px-5 py-4 shadow-rest text-[13.5px] text-muted">
            No pending invitations. Unregistered teammates invited by email
            appear here until they sign up.
          </div>
        ) : (
          <div className="mt-3 rounded-list border border-line bg-card shadow-rest overflow-hidden">
            <ul className="divide-y divide-line">
              {pendingInvites.map((inv) => (
                <li
                  key={inv.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="text-[14px] font-medium text-ink truncate">
                      {inv.email}
                    </p>
                    <p className="text-[12px] text-muted font-mono">
                      Invited {formatRelativeTime(inv.createdAt)} ·{" "}
                      <span className="capitalize">{inv.role}</span>
                    </p>
                  </div>

                  {isOwner && (
                    <button
                      type="button"
                      disabled={revokeInviteMutation.isPending}
                      onClick={() =>
                        revokeInviteMutation.mutate({
                          workspaceId: activeWorkspace.id,
                          inviteId: inv.id,
                        })
                      }
                      className="h-[30px] px-3 rounded-ctl border border-line text-[12.5px] font-medium text-dan hover:bg-dan-bg cursor-pointer shrink-0"
                    >
                      Revoke
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Owner-only workspace deletion */}
      {isOwner && (
        <section className="pt-4 border-t border-line">
          {!confirmDeleteOpen ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-[14px] font-semibold text-ink">
                  Delete workspace
                </h2>
                <p className="text-[13px] text-muted">
                  Permanently remove {activeWorkspace.name} and all member
                  access.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(true)}
                className="h-[34px] px-3.5 rounded-ctl border border-dan text-dan text-[13px] font-medium hover:bg-dan-bg self-start cursor-pointer"
              >
                Delete workspace
              </button>
            </div>
          ) : (
            <div className="rounded-list border border-dan/50 bg-card p-5 space-y-3 max-w-[480px]">
              <p className="text-[13.5px] text-ink">
                Type{" "}
                <span className="font-mono font-medium">
                  {activeWorkspace.name}
                </span>{" "}
                to confirm permanent deletion.
              </p>
              <input
                type="text"
                value={deleteConfirmName}
                onChange={(e) => setDeleteConfirmName(e.target.value)}
                placeholder={activeWorkspace.name}
                className="w-full h-[36px] rounded-card border border-line bg-canvas px-3 text-[13.5px] text-ink focus:border-dan focus:outline-none"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={
                    deleteConfirmName !== activeWorkspace.name ||
                    deleteWsMutation.isPending
                  }
                  onClick={() => deleteWsMutation.mutate(activeWorkspace.id)}
                  className="h-[34px] px-3.5 rounded-ctl border border-dan text-dan text-[13px] font-medium hover:bg-dan-bg disabled:opacity-45 cursor-pointer"
                >
                  {deleteWsMutation.isPending
                    ? "Deleting"
                    : "Confirm delete"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDeleteOpen(false);
                    setDeleteConfirmName("");
                  }}
                  className="h-[34px] px-3 rounded-ctl border border-line text-[13px] text-muted hover:text-ink cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}