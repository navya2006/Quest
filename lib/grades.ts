import type { Component } from "./types";

/** Course standing from weighted components. Weights are percentage points out of 100. */
export const standing = (components: Component[]) => {
  const graded = components.filter((c) => c.score !== null && c.total > 0);
  const weighted = graded.filter((c) => c.weight > 0);
  const totalWeight = components.reduce((a, c) => a + c.weight, 0);
  const gradedWeight = weighted.reduce((a, c) => a + c.weight, 0);
  const secured = weighted.reduce((a, c) => a + (c.weight * (c.score as number)) / c.total, 0);
  // with no weights entered yet, fall back to a plain average of the scores
  const average = gradedWeight > 0
    ? (secured / gradedWeight) * 100
    : graded.length ? graded.reduce((a, c) => a + ((c.score as number) / c.total) * 100, 0) / graded.length : null;
  return { totalWeight, gradedWeight, secured, average, weighted: gradedWeight > 0 };
};

/** Percentage needed on everything not yet graded to finish on `target`. */
export const neededFor = (target: number, components: Component[]): number | null => {
  const s = standing(components);
  const left = 100 - s.gradedWeight;
  if (left <= 0) return null;
  return ((target - s.secured) / left) * 100;
};
