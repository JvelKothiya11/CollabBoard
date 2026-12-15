import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { CardModal } from "../CardModal";

vi.mock("../../../api/boards.api", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    listCardCommentsRequest: vi.fn().mockResolvedValue([]),
  };
});

function renderModal(role) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const card = {
    id: "c1",
    boardId: "b1",
    listId: "l1",
    title: "Socket handshake",
    description: "Authenticate socket on connect",
    labels: [{ name: "Backend", color: "backend" }],
    assignees: ["u1"],
    checklist: [
      { id: "1", text: "Verify JWT", done: true },
      { id: "2", text: "Check role", done: false },
    ],
    dueDate: null,
    updatedAt: "2026-12-14T10:00:00.000Z",
  };

  render(
    <QueryClientProvider client={queryClient}>
      <CardModal
        card={card}
        boardId="b1"
        lists={[{ id: "l1", title: "In progress" }]}
        cards={[card]}
        members={[{ id: "u1", name: "Alice" }]}
        role={role}
        onClose={vi.fn()}
      />
    </QueryClientProvider>
  );
}

describe("CardModal", () => {
  it("allows editors to edit description and disables permanent delete", () => {
    renderModal("editor");

    expect(screen.getByLabelText("Description")).toBeInTheDocument();
    expect(screen.getByLabelText("Comment input")).toBeInTheDocument();
    expect(screen.getByText("1 of 2")).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText("Card actions"));
    expect(screen.getByText("Delete card (owner only)")).toBeDisabled();
  });

  it("renders read-only view for viewers without edit controls", () => {
    renderModal("viewer");

    expect(
      screen.getByText("Authenticate socket on connect")
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Description")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Comment input")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Card actions")).not.toBeInTheDocument();
  });
});
