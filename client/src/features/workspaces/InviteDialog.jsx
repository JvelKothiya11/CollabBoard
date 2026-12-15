import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { getApiErrorMessage } from "../../api/auth.api";
import { inviteMemberRequest } from "../../api/workspaces.api";
import { useToastStore } from "../../store/toastStore";

export function InviteDialog({ open, workspace, onClose }) {
  const queryClient = useQueryClient();
  const addToast = useToastStore((s) => s.addToast);

  const [email, setEmail] = useState("");
  const [role, setRole] = useState("editor");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const inviteMutation = useMutation({
    mutationFn: inviteMemberRequest,
    onSuccess: async (data) => {
      await queryClient.invalidateQueries({
        queryKey: ["workspace", workspace.id],
      });
      if (data.status === "invited") {
        addToast({
          message: `Invitation email sent to ${data.invite.email}`,
        });
      } else {
        addToast({
          message: `Added ${data.member.email} as ${data.member.role}`,
        });
      }
      setEmail("");
      setRole("editor");
      setError("");
      onClose();
    },
    onError: (err) => {
      setError(getApiErrorMessage(err, "Could not add member."));
    },
  });

  if (!open || !workspace) return null;

  function handleSubmit(e) {
    e.preventDefault();
    setError("");
    inviteMutation.mutate({
      workspaceId: workspace.id,
      email: email.trim(),
      role,
    });
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="invite-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--overlay)]"
    >
      <div className="w-full max-w-[480px] rounded-modal border border-line bg-card p-6 shadow-lift">
        <div className="flex items-start justify-between gap-4">
          <h2
            id="invite-dialog-title"
            className="font-display text-[26px] leading-[1.15] font-normal"
          >
            Invite to {workspace.name}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close invite dialog"
            className="p-1 rounded-ctl text-muted hover:text-ink cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-ctl bg-dan-bg text-dan px-3.5 py-2.5 text-[13px]"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="invite-email"
              className="block text-[12.5px] font-semibold text-muted mb-1.5"
            >
              Email
            </label>
            <input
              id="invite-email"
              type="email"
              required
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="teammate@example.com"
              className="w-full h-[40px] rounded-card border border-line bg-canvas px-3.5 text-[14px] text-ink placeholder:text-muted/60 focus:border-acc focus:outline-none"
            />
          </div>

          <div>
            <span className="block text-[12.5px] font-semibold text-muted mb-1.5">
              Role
            </span>
            <div className="grid grid-cols-2 gap-2.5">
              {[
                {
                  id: "editor",
                  title: "Editor",
                  desc: "Create, edit, and comment on cards",
                },
                {
                  id: "viewer",
                  title: "Viewer",
                  desc: "Read only. Cannot edit or comment",
                },
              ].map((opt) => {
                const selected = role === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setRole(opt.id)}
                    className={`p-3 rounded-card border text-left cursor-pointer transition-colors ${
                      selected
                        ? "border-acc bg-acc-soft"
                        : "border-line bg-canvas hover:bg-col"
                    }`}
                  >
                    <p className="text-[13.5px] font-semibold text-ink">
                      {opt.title}
                    </p>
                    <p className="mt-0.5 text-[12px] text-muted leading-snug">
                      {opt.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-1 space-y-2.5">
            <button
              type="submit"
              disabled={inviteMutation.isPending}
              className="w-full h-[38px] rounded-ctl bg-acc text-acc-on text-[14px] font-medium hover:opacity-95 disabled:opacity-60 cursor-pointer"
            >
              {inviteMutation.isPending ? "Sending invitation" : "Send invitation"}
            </button>
            <p className="text-[12px] text-muted">
              Invitees join as Editors unless you choose Viewer. Only owners can
              change roles later.
            </p>
          </div>
        </form>
      </div>
    </div>
  );
}