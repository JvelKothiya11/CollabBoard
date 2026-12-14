export const POSITION_STEP = 1000;

export function calculatePosition(prevPos, nextPos) {
  const hasPrev = typeof prevPos === "number" && Number.isFinite(prevPos);
  const hasNext = typeof nextPos === "number" && Number.isFinite(nextPos);

  if (!hasPrev && !hasNext) return POSITION_STEP;
  if (!hasPrev) return nextPos / 2;
  if (!hasNext) return prevPos + POSITION_STEP;
  return (prevPos + nextPos) / 2;
}