import { describe, expect, it } from "vitest";
import {
  cardMatchesFilters,
  clearFiltersInParams,
  parseBoardFilters,
  toggleFilterInParams,
} from "../cardFilter";

describe("cardFilter utilities", () => {
  const now = new Date("2026-12-15T10:00:00.000Z").getTime();

  const cards = [
    {
      id: "c1",
      assignees: ["u1"],
      labels: [{ name: "Sprint 14", color: "backend" }],
      dueDate: "2026-12-14T10:00:00.000Z", // overdue
    },
    {
      id: "c2",
      assignees: ["u2"],
      labels: [{ name: "Design", color: "design" }],
      dueDate: "2026-12-17T10:00:00.000Z", // this week
    },
    {
      id: "c3",
      assignees: [],
      labels: [],
      dueDate: null,
    },
  ];

  it("toggles and clears URL query filter params while keeping unrelated params", () => {
    const initial = new URLSearchParams("card=c1");
    const step1 = toggleFilterInParams(initial, "assignee", "me");
    const step2 = toggleFilterInParams(step1, "label", "backend");

    expect(step2.get("card")).toBe("c1");
    expect(parseBoardFilters(step2)).toEqual({
      assignee: ["me"],
      label: ["backend"],
      due: [],
    });

    const cleared = clearFiltersInParams(step2);
    expect(cleared.get("card")).toBe("c1");
    expect(cleared.get("assignee")).toBeNull();
  });

  it("matches assignee, label, and due buckets accurately", () => {
    expect(
      cardMatchesFilters(
        cards[0],
        { assignee: ["me"], label: ["sprint 14"], due: ["overdue"] },
        { currentUserId: "u1", nowMs: now }
      )
    ).toBe(true);

    expect(
      cardMatchesFilters(
        cards[1],
        { assignee: ["me"], label: [], due: [] },
        { currentUserId: "u1", nowMs: now }
      )
    ).toBe(false);

    expect(
      cardMatchesFilters(
        cards[2],
        { assignee: ["unassigned"], label: [], due: ["none"] },
        { currentUserId: "u1", nowMs: now }
      )
    ).toBe(true);

    expect(
      cardMatchesFilters(
        cards[1],
        { assignee: [], label: [], due: ["week"] },
        { currentUserId: "u1", nowMs: now }
      )
    ).toBe(true);
  });
});
