export interface RawRow {
  [key: string]: string;
}

export function parseTsv(text: string): RawRow[] {
  // Excel pastes as tab-separated with \r\n line endings.
  // Cells with newlines are wrapped in double quotes.
  const rows: string[][] = [];
  let current: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === '\t') {
        current.push(cell);
        cell = '';
      } else if (ch === '\r' && text[i + 1] === '\n') {
        current.push(cell);
        cell = '';
        if (current.some((c) => c.trim())) rows.push(current);
        current = [];
        i++; // skip \n
      } else if (ch === '\n') {
        current.push(cell);
        cell = '';
        if (current.some((c) => c.trim())) rows.push(current);
        current = [];
      } else {
        cell += ch;
      }
    }
  }
  // Last cell/row
  current.push(cell);
  if (current.some((c) => c.trim())) rows.push(current);

  if (rows.length < 2) return [];

  const headers = rows[0].map((h) => h.trim());
  const result: RawRow[] = [];

  for (let i = 1; i < rows.length; i++) {
    const row: RawRow = {};
    for (let j = 0; j < headers.length; j++) {
      row[headers[j]] = (rows[i][j] ?? '').trim();
    }
    result.push(row);
  }

  return result;
}
