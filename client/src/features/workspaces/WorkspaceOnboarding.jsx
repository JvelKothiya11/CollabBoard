import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { BrandLogo } from "../../components/BrandLogo";
import { ThemeSwitch } from "../../components/ThemeSwitch";
import { getApiErrorMessage } from "../../api/auth.api";
import { createWorkspaceRequest } from "../../api/workspaces.api";
import { useAuthStore } from "../../store/authStore";
import { useWorkspaceStore } from "../../store/workspaceStore";

export function WorkspaceOnboarding() {
  const queryClient = useQueryClient();
  const logout = useAuthStore((s) => s.logout);
  const setActiveWorkspaceId = useWorkspaceStore((s) => s.setActiveWorkspaceId);

  const [name, setName] = useState("");
  const [error, setError] = useState("");

  const createMutation = useMutation({
    mutationFn: createWorkspaceRequest,
    onSuccess: async (workspace) => {
      setActiveWorkspaceId(workspace.id);
      await queryClient.invalidateQueries({ queryKey: ["workspaces"] });
    },
    onError: (err) => {
      setError(getApiErrorMessage(err, "Could not create workspace."));
    },
  });

  function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (name.trim().length < 2) {
      setError("Workspace name must be at least 2 characters.");
      return;
    }
    createMutation.mutate({ name: name.trim() });
  }

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col justify-between p-6 sm:p-10">
      <div className="flex items-center justify-between">
        <BrandLogo size={28} />
        <button
          type="button"
          onClick={logout}
          className="h-[32px] px-3 rounded-ctl border border-line bg-card text-[13px] font-medium text-muted hover:text-ink cursor-pointer"
        >
          Sign out
        </button>
      </div>

      <main className="w-full max-w-[420px] mx-auto my-10 rounded-list border border-line bg-card p-7 shadow-rest">
        <h1 className="font-display text-[32px] leading-[1.15] font-normal">
          Name your workspace
        </h1>
        <p className="mt-2 text-[14px] text-muted leading-[1.45]">
          A workspace holds your team&apos;s boards and members. You can create
          more later.
        </p>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-ctl bg-dan-bg text-dan px-3.5 py-2.5 text-[13px]"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="onboarding-workspace-name"
              className="block text-[12.5px] font-semibold text-muted mb-1.5"
            >
              Workspace name
            </label>
            <input
              id="onboarding-workspace-name"
              type="text"
              required
              minLength={2}
              maxLength={80}
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Product Team"
              className="w-full h-[40px] rounded-card border border-line bg-canvas px-3.5 text-[14px] text-ink placeholder:text-muted/60 focus:border-acc focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={createMutation.isPending}
            className="w-full h-[38px] rounded-ctl bg-acc text-acc-on text-[14px] font-medium hover:opacity-95 disabled:opacity-60 cursor-pointer"
          >
            {createMutation.isPending
              ? "Creating workspace"
              : "Create workspace"}
          </button>
        </form>
      </main>

      <div className="w-[216px] mx-auto">
        <ThemeSwitch />
      </div>
    </div>
  );
}