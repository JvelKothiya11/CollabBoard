import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { DndContext } from "@dnd-kit/core";
import { CardItem } from "../CardItem";

describe("CardItem", () => {
  it("renders title, labels, checklist progress, and assignee initials", () => {
    const membersById = new Map([
      ["u1", { id: "u1", name: "Alice", colorIndex: 0 }],
    ]);
    const card = {
      id: "c1",
      title: "Verify JWT handshake",
      labels: [{ name: "Backend", color: "backend" }],
      checklist: [
        { id: "k1", text: "Step 1", done: true },
        { id: "k2", text: "Step 2", done: false },
      ],
      assignees: ["u1"],
      dueDate: null,
    };

    render(
      <DndContext>
        <CardItem
          card={card}
          membersById={membersById}
          canEdit
          onOpen={vi.fn()}
        />
      </DndContext>
    );

    expect(screen.getByText("Verify JWT handshake")).toBeInTheDocument();
    expect(screen.getByText("Backend")).toBeInTheDocument();
    expect(screen.getByText("1/2")).toBeInTheDocument();
    expect(screen.getByText("A")).toBeInTheDocument();
  });
});
