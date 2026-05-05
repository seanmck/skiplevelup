// Round up to a "nice" max that divides evenly into `divisions` steps, and
// return the resulting tick step. Chooses 1/2/2.5/5/10 × 10ⁿ so labels read
// cleanly (e.g. 0, 5, 10, 15, 20 — not 0, 4.25, 8.5…).
export function niceScale(raw: number, divisions: number = 4): { max: number; step: number } {
  if (raw <= 0) return { max: divisions, step: 1 };
  const rough = raw / divisions;
  const exp = Math.pow(10, Math.floor(Math.log10(rough)));
  const norm = rough / exp;
  let step: number;
  if (norm <= 1) step = 1;
  else if (norm <= 2) step = 2;
  else if (norm <= 2.5) step = 2.5;
  else if (norm <= 5) step = 5;
  else step = 10;
  step *= exp;
  return { max: step * divisions, step };
}

export function makeTicks(max: number, divisions: number = 4): number[] {
  const ticks: number[] = [];
  for (let i = divisions; i >= 0; i--) {
    ticks.push((max * i) / divisions);
  }
  return ticks;
}
