import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  POSITION_STEP,
  calculatePosition,
  needsRebalance,
} from "../src/utils/positioning.js";

describe("Fractional positioning", () => {
  it("calculates initial, prepend, append, and midpoint positions", () => {
    assert.equal(calculatePosition(null, null), POSITION_STEP);
    assert.equal(calculatePosition(null, 1000), 500);
    assert.equal(calculatePosition(2000, null), 3000);
    assert.equal(calculatePosition(1000, 2000), 1500);
  });

  it("detects when gaps become too small and require rebalancing", () => {
    assert.equal(needsRebalance([]), false);
    assert.equal(needsRebalance([1000, 2000, 3000]), false);
    assert.equal(needsRebalance([0.00005, 1000]), true);
    assert.equal(needsRebalance([1000, 1000.00005, 2000]), true);
  });
});