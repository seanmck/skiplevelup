/**
 * Parse / format helpers for the `promoTimeline` field.
 *
 * Two formats are supported because the data has lived in both:
 *   - "FY27Q1"  — fiscal-quarter label entered in the talent-discussion view
 *   - "2026-09" — yyyy-MM written by the legacy month picker on the profile tab
 *
 * Quarter → calendar-month mapping (anchored on the *end* month of each Q):
 *   Q1 = Sep of the previous calendar year
 *   Q2 = Dec of the previous calendar year
 *   Q3 = Mar of the FY's named year
 *   Q4 = Jun of the FY's named year
 * So FY27Q1 = Sep 2026, FY27Q3 = Mar 2027.
 */

export type Quarter = 1 | 2 | 3 | 4;

export interface PromoTimelineParsed {
  /** Calendar year of the promo month. */
  year: number;
  /** 0-indexed calendar month (0=Jan, 11=Dec). */
  month: number;
  /** FY short year (e.g. 27 for FY27). */
  fyShortYear: number;
  quarter: Quarter;
}

const QUARTER_TO_MONTH: Record<Quarter, number> = {
  1: 8,  // September
  2: 11, // December
  3: 2,  // March
  4: 5,  // June
};

const MONTH_TO_QUARTER: Partial<Record<number, Quarter>> = {
  8: 1,
  11: 2,
  2: 3,
  5: 4,
};

export function parsePromoTimeline(s: string | undefined | null): PromoTimelineParsed | null {
  if (!s) return null;
  const trimmed = s.trim();

  const fyMatch = trimmed.match(/^FY(\d{2,4})\s*Q([1-4])$/i);
  if (fyMatch) {
    let fy = parseInt(fyMatch[1], 10);
    if (fy < 100) fy += 2000;
    const quarter = parseInt(fyMatch[2], 10) as Quarter;
    const month = QUARTER_TO_MONTH[quarter];
    const year = quarter <= 2 ? fy - 1 : fy;
    return { year, month, fyShortYear: fy % 100, quarter };
  }

  const ymMatch = trimmed.match(/^(\d{4})-(\d{1,2})$/);
  if (ymMatch) {
    const year = parseInt(ymMatch[1], 10);
    const month = parseInt(ymMatch[2], 10) - 1;
    const quarter = MONTH_TO_QUARTER[month];
    if (!quarter) return null;
    const fyFullYear = quarter <= 2 ? year + 1 : year;
    return { year, month, fyShortYear: fyFullYear % 100, quarter };
  }

  return null;
}

/**
 * Build the FY label for a promo-quarter month. Returns null if `month` isn't
 * one of the four quarter-end months (Mar/Jun/Sep/Dec).
 */
export function formatFyLabel(year: number, month: number): string | null {
  const quarter = MONTH_TO_QUARTER[month];
  if (!quarter) return null;
  const fyFullYear = quarter <= 2 ? year + 1 : year;
  const fy = fyFullYear % 100;
  return `FY${String(fy).padStart(2, '0')}Q${quarter}`;
}
