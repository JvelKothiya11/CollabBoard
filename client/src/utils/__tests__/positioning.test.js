import { describe, expect, it } from "vitest";
import { POSITION_STEP, calculatePosition } from "../positioning";

describe("client calculatePosition", () => {
  it("computes empty, prepend, append, and midpoint positions", () => {
    expect(calculatePosition(null, null)).toBe(POSITION_STEP);
    expect(calculatePosition(null, 1000)).toBe(500);
    expect(calculatePosition(1000, null)).toBe(2000);
    expect(calculatePosition(1000, 2000)).toBe(1500);
  });
});
