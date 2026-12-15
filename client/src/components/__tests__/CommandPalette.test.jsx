import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { CommandPalette } from "../CommandPalette";

vi.mock("../../api/boards.api", async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    searchWorkspaceCardsRequest: vi.fn().mockResolvedValue([]),
    searchBoardCardsRequest: vi.fn().mockResolvedValue([]),
  };
});

function renderPalette(props = {}) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={["/"]}>
        <CommandPalette
          open
          workspace={{ id: "ws1", name: "Core Team" }}
          members={[
            { id: "u1", name: "Alice", email: "alice@example.com", role: "owner" },
            { id: "u2", name: "Sam", email: "sam@example.com", role: "editor" },
          ]}
          boards={[{ id: "b1", title: "Sprint 14" }]}
          onOpenNewBoard={vi.fn()}
          onClose={vi.fn()}
          {...props}
        />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe("CommandPalette", () => {
  it("shows keyboard shortcuts when opened with ?", () => {
    renderPalette({ initialQuery: "?" });

    expect(screen.getByText("Keyboard shortcuts")).toBeInTheDocument();
    expect(screen.getByText("Open search and commands")).toBeInTheDocument();
  });

  it("filters people with @ prefix and runs actions on click", () => {
    const onOpenNewBoard = vi.fn();
    const onClose = vi.fn();
    renderPalette({ onOpenNewBoard, onClose });

    const input = screen.getByLabelText("Search commands and cards");
    fireEvent.change(input, { target: { value: "@ali" } });

    expect(screen.getByText("Ali")).toBeInTheDocument();
    expect(screen.queryByText("Sam")).not.toBeInTheDocument();

    fireEvent.change(input, { target: { value: "create new board" } });
    fireEvent.click(screen.getByText("Create new board"));
    expect(onClose).toHaveBeenCalled();
    expect(onOpenNewBoard).toHaveBeenCalled();
  });
});
