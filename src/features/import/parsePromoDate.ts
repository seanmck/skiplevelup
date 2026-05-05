// Permissive date parser for promo imports.
// Tries ISO YYYY-MM-DD first, then US M/D/YYYY, then Excel serial date.
export function parsePromoDate(raw: string): Date | null {
  const s = raw.trim();
  if (!s) return null;

  const isoMatch = /^(\d{4})-(\d{1,2})-(\d{1,2})(T.*)?$/.exec(s);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      const date = new Date(y, m - 1, d);
      if (!isNaN(date.getTime())) return date;
    }
  }

  const usMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/.exec(s);
  if (usMatch) {
    const m = Number(usMatch[1]);
    const d = Number(usMatch[2]);
    let y = Number(usMatch[3]);
    if (y < 100) y += y >= 70 ? 1900 : 2000;
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      const date = new Date(y, m - 1, d);
      if (!isNaN(date.getTime())) return date;
    }
  }

  if (/^\d+(\.\d+)?$/.test(s)) {
    const serial = Number(s);
    if (serial >= 1 && serial <= 100000) {
      // Excel's day 0 is 1899-12-30 (accounts for the 1900 leap-year bug)
      const ms = Math.round(serial * 86400 * 1000);
      const date = new Date(Date.UTC(1899, 11, 30) + ms);
      if (!isNaN(date.getTime())) return date;
    }
  }

  return null;
}
