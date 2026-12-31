// BR-10
function scale(v: number, min: number, max: number, base: number, span: number, flat: number): number {
  if (max === min) return flat;
  return base + (span * (v - min)) / (max - min);
}

/** 4 + 6*(v-min)/(max-min); 7 when max==min. */
export function dotRadius(visits: number, min: number, max: number): number { return scale(visits, min, max, 4, 6, 7); }
/** 1 + 3*(c-min)/(max-min); 2 when max==min. */
export function lineWeight(count: number, min: number, max: number): number { return scale(count, min, max, 1, 3, 2); }
