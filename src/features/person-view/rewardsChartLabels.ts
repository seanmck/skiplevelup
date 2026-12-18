export interface DateLabel {
  x: number;
  text: string;
}

/**
 * Positions date labels for event markers on the same row as the rating date
 * labels, which stay fixed. Returns one entry per event, in order: the label,
 * or null when a neighbour already shows the same month or there is no room.
 *
 * Labels that would collide are nudged by at most one `gap`, never past a
 * neighbour, so the row always reads in date order.
 */
export function placeEventDateLabels(
  ratings: DateLabel[],
  events: DateLabel[],
  { min, max, gap }: { min: number; max: number; gap: number },
): (DateLabel | null)[] {
  const placed = ratings.map((r) => ({ ...r, markerX: r.x }));

  return events.map(({ x: markerX, text }) => {
    if (placed.some((p) => p.text === text && Math.abs(p.x - markerX) < gap)) return null;

    let lo = min;
    let hi = max;
    for (const p of placed) {
      if (p.markerX <= markerX) lo = Math.max(lo, p.x + gap);
      else hi = Math.min(hi, p.x - gap);
    }
    if (lo > hi) return null;

    const x = Math.min(Math.max(markerX, lo), hi);
    if (Math.abs(x - markerX) > gap) return null;

    placed.push({ x, text, markerX });
    return { x, text };
  });
}
