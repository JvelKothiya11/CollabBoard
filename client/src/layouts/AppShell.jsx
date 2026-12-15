import { useCallback, useEffect, useState } from "react";
import { Outlet } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getWorkspaceDetailsRequest,
  listWorkspacesRequest,
} from "../api/workspaces.api";
import { listWorkspaceBoardsRequest } from "../api/boards.api";
import { listNotificationsRequest } from "../api/notifications.api";
import { getSocket } from "../api/socket";
import { useAuthStore } from "../store/authStore";
import { useWorkspaceStore } from "../store/workspaceStore";
import { NewBoardDialog } from "../features/boards/NewBoardDialog";
import { WorkspaceOnboarding } from "../features/workspaces/WorkspaceOnboarding";
import { InviteDialog } from "../features/workspaces/InviteDialog";
import { CommandPalette } from "../components/CommandPalette";
import { ToastStack } from "../components/ToastStack";
import { Rail } from "./Rail";
import { TopBar } from "./TopBar";

export function AppShell() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [newBoardOpen, setNewBoardOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteInitialQuery, setPaletteInitialQuery] = useState("");
  const [inboxOpen, setInboxOpen] = useState(false);

  const queryClient = useQueryClient();
  const accessToken = useAuthStore((s) => s.accessToken);

  const notificationsQuery = useQuery({
    queryKey: ["notifications"],
    queryFn: () => listNotificationsRequest(),
    enabled: Boolean(accessToken),
  });

  const notifications = notificationsQuery.data?.notifications || [];
  const unreadCount = notificationsQuery.data?.unreadCount || 0;

  useEffect(() => {
    document.title =
      unreadCount > 0 ? `(${unreadCount}) CollabBoard` : "CollabBoard";
  }, [unreadCount]);

  useEffect(() => {
    if (!accessToken) return;
    const socket = getSocket();
    if (!socket) return;

    function handleNewNotification(payload) {
      const incoming = payload?.notification;
      if (!incoming) return;

      queryClient.setQueryData(["notifications"], (prev) => {
        const list = prev?.notifications || [];
        if (list.some((n) => n.id === incoming.id)) return prev;
        return {
          notifications: [incoming, ...list],
          unreadCount: (prev?.unreadCount || 0) + (incoming.readAt ? 0 : 1),
        };
      });

      if (incoming.type === "invite") {
        queryClient.invalidateQueries({ queryKey: ["workspaces"] });
      }
    }

    socket.on("notification:new", handleNewNotification);
    return () => {
      socket.off("notification:new", handleNewNotification);
    };
  }, [accessToken, queryClient]);

  const handleToggleInbox = useCallback((explicit) => {
    setInboxOpen((prev) => (typeof explicit === "boolean" ? explicit : !prev));
  }, []);

  useEffect(() => {
    function onKeyDown(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteInitialQuery("");
        setPaletteOpen((prev) => !prev);
        return;
      }

      if (e.key === "?" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const tag = document.activeElement?.tagName;
        if (
          tag === "INPUT" ||
          tag === "TEXTAREA" ||
          tag === "SELECT" ||
          document.activeElement?.isContentEditable
        ) {
          return;
        }
        e.preventDefault();
        setPaletteInitialQuery("?");
        setPaletteOpen(true);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const activeWorkspaceId = useWorkspaceStore((s) => s.activeWorkspaceId);
  const setActiveWorkspaceId = useWorkspaceStore((s) => s.setActiveWorkspaceId);

  const workspacesQuery = useQuery({
    queryKey: ["workspaces"],
    queryFn: listWorkspacesRequest,
  });

  const workspaces = workspacesQuery.data || [];
  const activeWorkspace =
    workspaces.find((ws) => ws.id === activeWorkspaceId) ||
    workspaces[0] ||
    null;

  useEffect(() => {
    if (activeWorkspace && activeWorkspace.id !== activeWorkspaceId) {
      setActiveWorkspaceId(activeWorkspace.id);
    }
  }, [activeWorkspace, activeWorkspaceId, setActiveWorkspaceId]);

  const boardsQuery = useQuery({
    queryKey: ["boards", activeWorkspace?.id],
    queryFn: () => listWorkspaceBoardsRequest(activeWorkspace.id),
    enabled: Boolean(activeWorkspace?.id),
  });

  const detailsQuery = useQuery({
    queryKey: ["workspace", activeWorkspace?.id],
    queryFn: () => getWorkspaceDetailsRequest(activeWorkspace.id),
    enabled: Boolean(activeWorkspace?.id),
  });

  if (workspacesQuery.isPending) {
    return (
      <div className="min-h-screen bg-canvas text-muted flex items-center justify-center text-[14px]">
        Loading workspaces...
      </div>
    );
  }

  if (workspacesQuery.isError) {
    return (
      <div className="min-h-screen bg-canvas text-ink flex flex-col items-center justify-center p-6 gap-3">
        <p className="text-[14px] text-dan">
          Could not load your workspaces.
        </p>
        <button
          type="button"
          onClick={() => workspacesQuery.refetch()}
          className="h-[36px] px-4 rounded-ctl bg-acc text-acc-on text-[13.5px] font-medium cursor-pointer"
        >
          Retry now
        </button>
      </div>
    );
  }

  if (workspaces.length === 0) {
    return <WorkspaceOnboarding />;
  }

  const workspaceDetails = detailsQuery.data || null;
  const boards = boardsQuery.data || [];
  const canInvite = activeWorkspace?.role === "owner";

  return (
    <div className="min-h-screen flex bg-canvas text-ink">
      <Rail
        workspaces={workspaces}
        activeWorkspace={activeWorkspace}
        memberCount={workspaceDetails?.members?.length}
        boards={boards}
        onOpenNewBoard={() => setNewBoardOpen(true)}
        isOpenMobile={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          canInvite={canInvite}
          onOpenMobileNav={() => setMobileNavOpen(true)}
          onOpenInvite={() => setInviteOpen(true)}
          onOpenPalette={() => {
            setInboxOpen(false);
            setPaletteInitialQuery("");
            setPaletteOpen(true);
          }}
          inboxOpen={inboxOpen}
          onToggleInbox={handleToggleInbox}
          notifications={notifications}
          unreadCount={unreadCount}
          inboxLoading={notificationsQuery.isPending}
        />

        <main className="flex-1 px-5 py-7 sm:px-10 sm:py-8">
          <Outlet
            context={{
              activeWorkspace,
              workspaceDetails,
              boards,
              boardsLoading: boardsQuery.isPending,
              openNewBoard: () => setNewBoardOpen(true),
              inviteOpen,
              setInviteOpen,
            }}
          />
        </main>
      </div>
      <InviteDialog
        open={inviteOpen}
        workspace={activeWorkspace}
        onClose={() => setInviteOpen(false)}
      />
      <NewBoardDialog
        open={newBoardOpen}
        workspaceId={activeWorkspace?.id}
        onClose={() => setNewBoardOpen(false)}
      />
      <CommandPalette
        open={paletteOpen}
        initialQuery={paletteInitialQuery}
        workspace={activeWorkspace}
        members={workspaceDetails?.members || []}
        boards={boards}
        onOpenNewBoard={() => setNewBoardOpen(true)}
        onClose={() => setPaletteOpen(false)}
      />
      <ToastStack />
    </div>
  );
}