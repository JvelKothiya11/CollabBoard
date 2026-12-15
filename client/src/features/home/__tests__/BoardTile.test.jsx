import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { BoardTile } from "../BoardTile";

describe("BoardTile", () => {
  it("renders card/done counts and last activity summary", () => {
    render(
      <MemoryRouter>
        <BoardTile
          board={{
            id: "b1",
            title: "Sprint 14",
            color: "blue",
            cardCount: 13,
            doneCount: 4,
            segments: [
              { id: "l1", title: "Backlog", count: 9, isDone: false },
              { id: "l2", title: "Done", count: 4, isDone: true },
            ],
            lastActivity: {
              action: "comment.added",
              actorName: "Alice",
              createdAt: new Date().toISOString(),
            },
          }}
        />
      </MemoryRouter>
    );

    expect(screen.getByText("Sprint 14")).toBeInTheDocument();
    expect(screen.getByText("13 cards, 4 of 13 done")).toBeInTheDocument();
    expect(screen.getByText("Alice commented just now")).toBeInTheDocument();
  });
});
