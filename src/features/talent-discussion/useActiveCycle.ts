import { useEffect, useState, useCallback } from 'react';

const STORAGE_KEY = 'skipleveldb.activeCycle';
const EVENT = 'skipleveldb.activeCycle.change';

/**
 * Fiscal-year convention used for talent-review cycle labels.
 *
 * Assumption: fiscal year runs July → June (Microsoft-style).
 *   - FY26 covers Jul 2025 – Jun 2026.
 *   - Q1 = Jul–Sep, Q2 = Oct–Dec, Q3 = Jan–Mar, Q4 = Apr–Jun.
 *
 * Talent reviews always happen in Q2 and Q4, so the dropdown only lists those.
 *
 * If your fiscal year runs differently, change FY_START_MONTH below
 * (1-indexed: 1=Jan ... 12=Dec). Calendar-year FY would be 1.
 */
const FY_START_MONTH = 7;

interface FiscalPosition {
  fyShortYear: number; // e.g. 26 for FY26
  quarter: 1 | 2 | 3 | 4;
}

function fiscalPosition(at: Date): FiscalPosition {
  const month = at.getMonth() + 1; // 1..12
  const calYear = at.getFullYear();

  const monthsIntoFy = (month - FY_START_MONTH + 12) % 12; // 0..11
  const quarter = (Math.floor(monthsIntoFy / 3) + 1) as 1 | 2 | 3 | 4;

  // FY label is named by the calendar year in which the FY ends.
  // Pre-FY-start months belong to the FY whose label matches calYear.
  // Post-FY-start months belong to the FY whose label matches calYear + 1.
  const fyFullYear = month >= FY_START_MONTH ? calYear + 1 : calYear;
  const fyShortYear = fyFullYear % 100;

  return { fyShortYear, quarter };
}

function fyLabel(p: FiscalPosition): string {
  return `FY${String(p.fyShortYear).padStart(2, '0')}Q${p.quarter}`;
}

/**
 * Current FY review cycle. If today isn't in a review quarter (Q2 or Q4),
 * snaps to the nearest upcoming review quarter so the default is sensible
 * heading into a meeting.
 */
export function currentReviewCycle(at: Date = new Date()): string {
  const pos = fiscalPosition(at);
  const reviewQ = nearestReviewQuarter(pos);
  return fyLabel(reviewQ);
}

function nearestReviewQuarter(pos: FiscalPosition): FiscalPosition {
  if (pos.quarter === 2 || pos.quarter === 4) return pos;
  // Q1 → upcoming Q2 (same FY). Q3 → upcoming Q4 (same FY).
  if (pos.quarter === 1) return { ...pos, quarter: 2 };
  return { ...pos, quarter: 4 };
}

/**
 * Returns the list of fiscal Q2 / Q4 review cycle labels around the given
 * cycle: a few before, the current, and a few after. Always sorted oldest →
 * newest.
 *
 * Pass `{ includeFuture: false }` to drop cycles past the current review
 * quarter. The active cycle itself is always kept, even if it lands in the
 * future — so the dropdown never hides whatever's currently selected.
 */
export function listReviewCycleOptions(
  around: string = currentReviewCycle(),
  opts: { includeFuture?: boolean } = {},
): string[] {
  const { includeFuture = true } = opts;
  const parsed = parseCycleLabel(around) ?? fiscalPosition(new Date());
  const reviewQs: 2 | 4 = parsed.quarter === 2 ? 2 : 4;

  const todayParsed = parseCycleLabel(currentReviewCycle())!;
  const todayIndex = todayParsed.fyShortYear * 2 + (todayParsed.quarter === 4 ? 1 : 0);
  const aroundIndex = parsed.fyShortYear * 2 + (parsed.quarter === 4 ? 1 : 0);

  const out: string[] = [];
  for (let i = -4; i <= 4; i++) {
    const seq = buildReviewSequence(parsed.fyShortYear, reviewQs, i);
    const seqIndex = seq.fyShortYear * 2 + (seq.quarter === 4 ? 1 : 0);
    if (!includeFuture && seqIndex > todayIndex && seqIndex !== aroundIndex) continue;
    out.push(fyLabel(seq));
  }
  return out;
}

function buildReviewSequence(
  baseFy: number,
  baseQ: 2 | 4,
  step: number,
): FiscalPosition {
  // Two review cycles per fiscal year (Q2, Q4). Walk forward/backward by step.
  // Convert base to a single index, walk, convert back.
  const baseIndex = baseFy * 2 + (baseQ === 4 ? 1 : 0);
  const target = baseIndex + step;
  const fyShortYear = Math.floor(target / 2);
  const quarter = (target % 2 === 0 ? 2 : 4) as 1 | 2 | 3 | 4;
  return { fyShortYear, quarter };
}

function parseCycleLabel(label: string): FiscalPosition | null {
  const m = label.match(/^FY(\d{2})Q([24])$/);
  if (!m) return null;
  return {
    fyShortYear: parseInt(m[1], 10),
    quarter: parseInt(m[2], 10) as 2 | 4,
  };
}

function isValidReviewCycle(label: string): boolean {
  return parseCycleLabel(label) !== null;
}

function readCycle(): string {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored && isValidReviewCycle(stored)) return stored;
  } catch {
    /* ignore */
  }
  return currentReviewCycle();
}

export function useActiveCycle(): [string, (next: string) => void] {
  const [cycle, setCycleState] = useState<string>(() => readCycle());

  useEffect(() => {
    function onChange() {
      setCycleState(readCycle());
    }
    window.addEventListener(EVENT, onChange);
    window.addEventListener('storage', onChange);
    return () => {
      window.removeEventListener(EVENT, onChange);
      window.removeEventListener('storage', onChange);
    };
  }, []);

  const setCycle = useCallback((next: string) => {
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* ignore */
    }
    setCycleState(next);
    window.dispatchEvent(new Event(EVENT));
  }, []);

  return [cycle, setCycle];
}

export function getActiveCycleSync(): string {
  return readCycle();
}
