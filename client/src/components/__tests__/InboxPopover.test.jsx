import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { InboxPopover } from "../InboxPopover";
import * as notificationsApi from "../../api/notifications.api";

vi.mock("../../api/notifications.api", () => ({
  markNotificationReadRequest: vi.fn().mockResolvedValue({
    notification: { id: "n1", readAt: "2026-12-15T10:00:00.000Z" },
    unreadCount: 0,
  }),
  markAllNotificationsReadRequest: vi.fn().mockResolvedValue({ unreadCount: 0 }),
}));

describe("InboxPopover", () => {
  const sample = [
    {
      id: "n1",
      type: "mention",
      actor: { id: "u1", name: "Alice" },
      workspaceId: "ws1",
      boardId: "b1",
      cardId: "c1",
      commentId: "cm1",
      meta: { cardTitle: "Socket handshake", preview: "Hey @Sam check this" },
      readAt: null,
      createdAt: "2026-12-15T09:59:00.000Z",
    },
    {
      id: "n2",
      type: "assigned",
      actor: { id: "u1", name: "Alice" },
      workspaceId: "ws1",
      boardId: "b1",
      cardId: "c2",
      meta: { cardTitle: "Write tests" },
      readAt: "2026-12-15T09:00:00.000Z",
      createdAt: "2026-12-15T08:00:00.000Z",
    },
  ];

  function renderInbox(onClose = vi.fn()) {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <InboxPopover
            notifications={sample}
            unreadCount={1}
            onClose={onClose}
          />
        </MemoryRouter>
      </QueryClientProvider>
    );
  }

  it("filters between Unread and All tabs and marks all read", async () => {
    renderInbox();

    expect(screen.getByText("Socket handshake")).toBeInTheDocument();
    expect(screen.queryByText("Write tests")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /^All/i }));
    expect(screen.getByText("Write tests")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Mark all read/i }));
    await waitFor(() => {
      expect(notificationsApi.markAllNotificationsReadRequest).toHaveBeenCalled();
    });
  });

  it("marks unread notification read on click and closes popover", async () => {
    const onClose = vi.fn();
    renderInbox(onClose);

    fireEvent.click(screen.getByText("Socket handshake"));
    await waitFor(() => {
      expect(notificationsApi.markNotificationReadRequest).toHaveBeenCalledWith(
        "n1"
      );
    });
    expect(onClose).toHaveBeenCalled();
  });
});
