import { useState } from "react";
import { NavLink } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Archive,
  Check,
  ChevronDown,
  House,
  LogOut,
  Plus,
  Users,
  X,
} from "lucide-react";
import { BrandLogo } from "../components/BrandLogo";
import { ThemeSwitch } from "../components/ThemeSwitch";
import { BOARD_COLOR_MAP } from "../constants/boardColors";
import { getApiErrorMessage } from "../api/auth.api";
import { createWorkspaceRequest } from "../api/workspaces.api";
import { useAuthStore } from "../store/authStore";
import { useWorkspaceStore } from "../store/workspaceStore";

function formatRole(role) {
  if (!role) return "";
  return role.charAt(0).toUpperCase() + role.slice(1);
}

export function Rail({
  workspaces,
  activeWorkspace,
  memberCount,
  isOpenMobile,
  onCloseMobile,
  boards = [],
  onOpenNewBoard,
}) {
  const queryClient = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const setActiveWorkspaceId = useWorkspaceStore((s) => s.setActiveWorkspaceId);

  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [creatingWorkspace, setCreatingWorkspace] = useState(false);
  const [newWsName, setNewWsName] = useState("");
  const [wsError, setWsError] = useState("");
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const createMutation = useMutation({
    mutationFn: createWorkspaceRequest,
    onSuccess: async (workspace) => {
      setNewWsName("");
      setWsError("");
      setCreatingWorkspace(false);
      setSwitcherOpen(false);
      setActiveWorkspaceId(workspace.id);
      await queryClient.invalidateQueries({ queryKey: ["workspaces"] });
    },
    onError: (err) => {
      setWsError(getApiErrorMessage(err, "Could not create workspace."));
    },
  });

  function handleCreateWorkspace(e) {
    e.preventDefault();
    setWsError("");
    if (newWsName.trim().length < 2) {
      setWsError("Minimum 2 characters.");
      return;
    }
    createMutation.mutate({ name: newWsName.trim() });
  }

  const navLinkClass = ({ isActive }) =>
    `flex items-center justify-between h-[34px] px-2.5 rounded-ctl text-[13.5px] font-medium transition-colors ${
      isActive
        ? "bg-acc-soft text-acc"
        : "text-ink/85 hover:bg-col hover:text-ink"
    }`;

  const canCreateBoard = activeWorkspace?.role !== "viewer";
  const initial = (user?.name?.[0] || "U").toUpperCase();
  const wsInitial = (activeWorkspace?.name?.[0] || "W").toUpperCase();

  return (
    <>
      {isOpenMobile && (
        <div
          onClick={onCloseMobile}
          aria-hidden="true"
          className="fixed inset-0 z-30 bg-[var(--overlay)] lg:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-[216px] bg-rail border-r border-line flex flex-col justify-between pt-4 px-3 pb-3 transition-transform duration-150 lg:static lg:translate-x-0 ${
          isOpenMobile ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="space-y-4">
          {/* Logo header */}
          <div className="flex items-center justify-between px-1">
            <BrandLogo size={26} />
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation"
              className="p-1 rounded-ctl text-muted hover:text-ink lg:hidden cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>

          {/* Workspace switcher */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setSwitcherOpen((prev) => !prev)}
              aria-expanded={switcherOpen}
              className="w-full h-[40px] px-2.5 rounded-card bg-card border border-line shadow-rest flex items-center justify-between gap-2 text-left cursor-pointer hover:border-muted/60"
            >
              <span className="flex items-center gap-2 min-w-0">
                <span className="w-6 h-6 shrink-0 rounded-chip bg-acc text-acc-on text-[12px] font-semibold flex items-center justify-center">
                  {wsInitial}
                </span>
                <span className="truncate text-[13.5px] font-medium text-ink">
                  {activeWorkspace?.name}
                </span>
              </span>
              <ChevronDown size={15} className="shrink-0 text-muted" />
            </button>

            {switcherOpen && (
              <div className="absolute left-0 right-0 mt-1.5 z-50 rounded-card border border-line bg-card p-1.5 shadow-lift space-y-1">
                {workspaces.map((ws) => {
                  const selected = ws.id === activeWorkspace?.id;
                  return (
                    <button
                      key={ws.id}
                      type="button"
                      onClick={() => {
                        setActiveWorkspaceId(ws.id);
                        setSwitcherOpen(false);
                        onCloseMobile();
                      }}
                      className={`w-full px-2 py-1.5 rounded-ctl text-left flex items-center justify-between gap-2 text-[13px] cursor-pointer ${
                        selected
                          ? "bg-acc-soft text-acc font-medium"
                          : "text-ink hover:bg-col"
                      }`}
                    >
                      <span className="truncate">{ws.name}</span>
                      <span className="flex items-center gap-1 shrink-0 text-[11px] text-muted">
                        {formatRole(ws.role)}
                        {selected && <Check size={13} className="text-acc" />}
                      </span>
                    </button>
                  );
                })}

                <div className="border-t border-line pt-1 mt-1">
                  {!creatingWorkspace ? (
                    <button
                      type="button"
                      onClick={() => setCreatingWorkspace(true)}
                      className="w-full px-2 py-1.5 rounded-ctl text-left flex items-center gap-1.5 text-[13px] font-medium text-acc hover:bg-col cursor-pointer"
                    >
                      <Plus size={14} />
                      Create workspace
                    </button>
                  ) : (
                    <form onSubmit={handleCreateWorkspace} className="p-1 space-y-1.5">
                      <input
                        type="text"
                        autoFocus
                        value={newWsName}
                        onChange={(e) => setNewWsName(e.target.value)}
                        placeholder="Workspace name"
                        className="w-full h-[30px] rounded-ctl border border-line bg-canvas px-2 text-[12.5px] text-ink focus:border-acc focus:outline-none"
                      />
                      {wsError && (
                        <p className="text-[11px] text-dan">{wsError}</p>
                      )}
                      <div className="flex items-center gap-1.5">
                        <button
                          type="submit"
                          disabled={createMutation.isPending}
                          className="flex-1 h-[28px] rounded-ctl bg-acc text-acc-on text-[12px] font-medium cursor-pointer"
                        >
                          Create
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCreatingWorkspace(false);
                            setWsError("");
                          }}
                          className="h-[28px] px-2 rounded-ctl border border-line text-[12px] text-muted hover:text-ink cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Main navigation */}
          <nav aria-label="Workspace navigation" className="space-y-0.5">
            <NavLink to="/" end className={navLinkClass} onClick={onCloseMobile}>
              <span className="flex items-center gap-2.5">
                <House size={16} strokeWidth={1.7} />
                Home
              </span>
            </NavLink>

            <NavLink
              to="/members"
              className={navLinkClass}
              onClick={onCloseMobile}
            >
              <span className="flex items-center gap-2.5">
                <Users size={16} strokeWidth={1.7} />
                Members
              </span>
              {typeof memberCount === "number" && (
                <span className="font-mono text-[11.5px] text-muted">
                  {memberCount}
                </span>
              )}
            </NavLink>

            <NavLink
              to="/archive"
              className={navLinkClass}
              onClick={onCloseMobile}
            >
              <span className="flex items-center gap-2.5">
                <Archive size={16} strokeWidth={1.7} />
                Archive
              </span>
            </NavLink>
          </nav>

          {/* Boards section */}
          <div className="pt-2">
            <div className="flex items-center justify-between px-2.5 mb-1.5">
              <span className="text-[12.5px] font-medium text-muted">
                Boards
              </span>
              {canCreateBoard && (
                <button
                  type="button"
                  onClick={() => {
                    onOpenNewBoard();
                    onCloseMobile();
                  }}
                  title="New board"
                  aria-label="New board"
                  className="p-0.5 rounded-chip text-muted hover:text-ink hover:bg-col cursor-pointer"
                >
                  <Plus size={15} />
                </button>
              )}
            </div>

            {boards.length === 0 ? (
              <p className="px-2.5 text-[12.5px] text-muted/80">
                No boards yet
              </p>
            ) : (
              <ul className="space-y-0.5">
                {boards.map((board) => {
                  const tone =
                    BOARD_COLOR_MAP[board.color] || BOARD_COLOR_MAP.blue;
                  return (
                    <li key={board.id}>
                      <NavLink
                        to={`/boards/${board.id}`}
                        onClick={onCloseMobile}
                        className={({ isActive }) =>
                          `flex items-center gap-2.5 h-[32px] px-2.5 rounded-ctl text-[13px] transition-colors ${
                            isActive
                              ? "bg-acc-soft text-acc font-medium"
                              : "text-ink/85 hover:bg-col hover:text-ink"
                          }`
                        }
                      >
                        <span
                          className={`w-2.5 h-2.5 shrink-0 rounded-[3px] ${tone.dot}`}
                        />
                        <span className="truncate">{board.title}</span>
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        {/* Footer: Theme switch + User menu */}
        <div className="space-y-2.5 pt-3 border-t border-line/70">
          <ThemeSwitch />

          <div className="relative">
            <button
              type="button"
              onClick={() => setUserMenuOpen((prev) => !prev)}
              className="w-full px-1.5 py-1.5 rounded-ctl flex items-center gap-2.5 text-left hover:bg-col cursor-pointer"
            >
              <span className="w-7 h-7 shrink-0 rounded-full bg-acc-soft text-acc text-[12px] font-semibold flex items-center justify-center">
                {initial}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-medium text-ink leading-tight">
                  {user?.name}
                </span>
                <span className="block text-[11.5px] text-muted leading-tight">
                  {formatRole(activeWorkspace?.role)}
                </span>
              </span>
            </button>

            {userMenuOpen && (
              <div className="absolute bottom-full left-0 right-0 mb-1.5 rounded-card border border-line bg-card p-1.5 shadow-lift">
                <button
                  type="button"
                  onClick={logout}
                  className="w-full px-2.5 py-1.5 rounded-ctl flex items-center gap-2 text-[13px] text-dan hover:bg-dan-bg cursor-pointer"
                >
                  <LogOut size={15} />
                  Sign out
                </button>
              </div>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}