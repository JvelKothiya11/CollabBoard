export const POSITION_STEP = 1000;
export const MIN_POSITION_GAP = 1e-4;

export function calculatePosition(prevPos, nextPos) {
  const hasPrev = typeof prevPos === "number" && Number.isFinite(prevPos);
  const hasNext = typeof nextPos === "number" && Number.isFinite(nextPos);

  if (!hasPrev && !hasNext) {
    return POSITION_STEP;
  }
  if (!hasPrev) {
    return nextPos / 2;
  }
  if (!hasNext) {
    return prevPos + POSITION_STEP;
  }
  return (prevPos + nextPos) / 2;
}

export function needsRebalance(sortedPositions) {
  if (sortedPositions.length === 0) return false;
  if (sortedPositions[0] <= MIN_POSITION_GAP) return true;

  for (let i = 1; i < sortedPositions.length; i += 1) {
    if (sortedPositions[i] - sortedPositions[i - 1] <= MIN_POSITION_GAP) {
      return true;
    }
  }
  return false;
}

export async function rebalanceOrderedDocs(Model, filter) {
  const docs = await Model.find(filter)
    .sort({ position: 1, _id: 1 })
    .select("_id");

  if (docs.length === 0) return;

  const ops = docs.map((doc, idx) => ({
    updateOne: {
      filter: { _id: doc._id },
      update: { $set: { position: (idx + 1) * POSITION_STEP } },
    },
  }));

  await Model.bulkWrite(ops);
}