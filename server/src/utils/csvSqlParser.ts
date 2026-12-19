import { parse as parseCsv } from 'csv-parse/sync';

export interface RawImportRow {
  rowNumber: number;
  name?: string;
  email?: string;
  username?: string;
  phone?: string | null;
  address?: string | null;
  role?: string;
  password?: string;
  password_hash?: string;
  is_suspended?: boolean | string;
  suspension_reason?: string | null;
  must_change_password?: boolean | string;
}

export function isBcryptHash(value: string): boolean {
  return /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(value);
}

/**
 * Parses a CSV buffer into normalized raw user rows.
 */
export function parseUsersCsv(content: string): RawImportRow[] {
  const records = parseCsv(content, {
    columns: (headers: string[]) => headers.map((h) => h.trim().toLowerCase()),
    skip_empty_lines: true,
    trim: true,
    bom: true,
    relax_column_count: true,
  }) as Array<Record<string, string>>;

  return records.map((rec, idx) => ({
    rowNumber: idx + 2, // 1-indexed including header row
    name: rec.name ?? rec.full_name ?? '',
    email: rec.email ?? '',
    username: rec.username ?? '',
    phone: rec.phone || null,
    address: rec.address || null,
    role: rec.role || 'user',
    password: rec.password || undefined,
    password_hash: rec.password_hash || undefined,
    is_suspended: rec.is_suspended,
    suspension_reason: rec.suspension_reason || null,
    must_change_password: rec.must_change_password,
  }));
}

/**
 * Safely parses INSERT INTO users (...) VALUES (...), (...); statements
 * WITHOUT ever executing raw SQL against the database.
 */
export function parseUsersSql(content: string): RawImportRow[] {
  // Strip single-line -- comments and /* ... */ block comments
  const stripped = content
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split(/\r?\n/)
    .filter((line) => !line.trim().startsWith('--'))
    .join('\n');

  const rows: RawImportRow[] = [];
  const insertRegex =
    /INSERT\s+INTO\s+(?:["`]?public["`]?\.?)?["`]?users["`]?\s*\(([^)]+)\)\s*VALUES\s*([\s\S]*?);/gi;

  let match: RegExpExecArray | null;
  let globalRow = 1;

  while ((match = insertRegex.exec(stripped)) !== null) {
    const columns = match[1]
      .split(',')
      .map((c) => c.trim().replace(/^["'`]|["'`]$/g, '').toLowerCase());
    const valuesSection = match[2].trim();
    const tuples = extractSqlTuples(valuesSection);

    for (const tupleValues of tuples) {
      const obj: Record<string, string | null> = {};
      columns.forEach((col, i) => {
        obj[col] = tupleValues[i] ?? null;
      });
      rows.push({
        rowNumber: globalRow++,
        name: obj.name ?? obj.full_name ?? '',
        email: obj.email ?? '',
        username: obj.username ?? '',
        phone: obj.phone ?? null,
        address: obj.address ?? null,
        role: obj.role ?? 'user',
        password: obj.password ?? undefined,
        password_hash: obj.password_hash ?? undefined,
        is_suspended: obj.is_suspended ?? undefined,
        suspension_reason: obj.suspension_reason ?? null,
        must_change_password: obj.must_change_password ?? undefined,
      });
    }
  }

  if (rows.length === 0) {
    throw new Error(
      'No valid INSERT INTO users (...) VALUES (...); statements found in the SQL file.'
    );
  }

  return rows;
}

function extractSqlTuples(valuesStr: string): Array<Array<string | null>> {
  const tuples: Array<Array<string | null>> = [];
  let i = 0;
  const len = valuesStr.length;

  while (i < len) {
    // Advance to next tuple start '('
    while (i < len && valuesStr[i] !== '(') i++;
    if (i >= len) break;
    i++; // skip '('

    const values: Array<string | null> = [];
    let current = '';
    let inString = false;
    let stringChar = '';
    let sawQuote = false;

    while (i < len) {
      const ch = valuesStr[i];

      if (inString) {
        if (ch === stringChar) {
          // Escaped quote '' inside SQL string
          if (valuesStr[i + 1] === stringChar) {
            current += stringChar;
            i += 2;
            continue;
          }
          inString = false;
        } else if (ch === '\\' && i + 1 < len) {
          current += valuesStr[i + 1];
          i += 2;
          continue;
        } else {
          current += ch;
        }
      } else {
        if (ch === "'" || ch === '"') {
          inString = true;
          stringChar = ch;
          sawQuote = true;
        } else if (ch === ',') {
          values.push(finalizeSqlValue(current, sawQuote));
          current = '';
          sawQuote = false;
        } else if (ch === ')') {
          values.push(finalizeSqlValue(current, sawQuote));
          i++;
          break;
        } else {
          current += ch;
        }
      }
      i++;
    }

    tuples.push(values);
  }

  return tuples;
}

function finalizeSqlValue(raw: string, wasQuoted: boolean): string | null {
  if (wasQuoted) return raw;
  const trimmed = raw.trim();
  if (trimmed === '' || /^NULL$/i.test(trimmed)) return null;
  return trimmed;
}

export function parseBooleanFlag(val: unknown, fallback = false): boolean {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') {
    const normalized = val.trim().toLowerCase();
    if (['true', '1', 'yes', 't', 'y'].includes(normalized)) return true;
    if (['false', '0', 'no', 'f', 'n', ''].includes(normalized)) return false;
  }
  return fallback;
}
