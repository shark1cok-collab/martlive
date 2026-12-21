import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { closePool, pool } from '../config/db';

interface LegacyRow {
  rowNumber: number;
  id?: string | null;
  name?: string | null;
  phone?: string | null;
  address?: string | null;
  username?: string | null;
  email?: string | null;
  package?: string | null;
  deposit?: string | null;
  todearning?: string | null;
  totearning?: string | null;
  withdrawable?: string | null;
}

/**
 * Extracts all INSERT INTO `users` (...) VALUES ...; tuples from a phpMyAdmin MySQL dump.
 */
function parsePhpMyAdminUsersSql(sqlContent: string): LegacyRow[] {
  const rows: LegacyRow[] = [];
  // Normalize MySQL escaped quotes \' -> '' so our tuple parser handles them uniformly
  const normalized = sqlContent.replace(/\\'/g, "''");

  const insertRegex =
    /INSERT\s+INTO\s+[`"]?users[`"]?\s*\(([^)]+)\)\s*VALUES\s*([\s\S]*?);/gi;

  let match: RegExpExecArray | null;
  let rowNum = 1;

  while ((match = insertRegex.exec(normalized)) !== null) {
    const columns = match[1]
      .split(',')
      .map((c) => c.trim().replace(/^[`"]|[`"]$/g, '').toLowerCase());
    const valuesStr = match[2];

    let i = 0;
    const len = valuesStr.length;
    while (i < len) {
      while (i < len && valuesStr[i] !== '(') i++;
      if (i >= len) break;
      i++; // skip '('

      const tuple: Array<string | null> = [];
      let curr = '';
      let inStr = false;
      let quoteChar = '';
      let sawQuote = false;

      while (i < len) {
        const ch = valuesStr[i];
        if (inStr) {
          if (ch === quoteChar) {
            if (valuesStr[i + 1] === quoteChar) {
              curr += quoteChar;
              i += 2;
              continue;
            }
            inStr = false;
          } else {
            curr += ch;
          }
        } else {
          if (ch === "'" || ch === '"') {
            inStr = true;
            quoteChar = ch;
            sawQuote = true;
          } else if (ch === ',') {
            tuple.push(sawQuote ? curr : /^NULL$/i.test(curr.trim()) ? null : curr.trim());
            curr = '';
            sawQuote = false;
          } else if (ch === ')') {
            tuple.push(sawQuote ? curr : /^NULL$/i.test(curr.trim()) ? null : curr.trim());
            i++;
            break;
          } else {
            curr += ch;
          }
        }
        i++;
      }

      const obj: Record<string, string | null> = {};
      columns.forEach((col, idx) => {
        obj[col] = tuple[idx] ?? null;
      });

      rows.push({
        rowNumber: rowNum++,
        id: obj.id,
        name: obj.name,
        phone: obj.phone,
        address: obj.address,
        username: obj.username,
        email: obj.email,
        package: obj.package,
        deposit: obj.deposit,
        todearning: obj.todearning,
        totearning: obj.totearning,
        withdrawable: obj.withdrawable,
      });
    }
  }

  return rows;
}

/**
 * Parses legacy currency strings like "R500", "R18,000", "R1,150", "R46🏆", "$92.38", "PHP 23,670", "R0,00"
 */
function parseLegacyMoney(raw: string | null | undefined): number {
  if (!raw) return 0;
  let cleaned = raw.trim();
  // Remove currency prefixes and non-numeric symbols except digits, comma, dot
  cleaned = cleaned.replace(/[^0-9.,]/g, '');
  if (!cleaned) return 0;

  // Handle European/SA decimal comma like "0,00"
  if (/^\d+,\d{2}$/.test(cleaned)) {
    cleaned = cleaned.replace(',', '.');
  } else {
    // Otherwise commas are thousands separators (e.g. "18,000" or "1,150")
    cleaned = cleaned.replace(/,/g, '');
  }

  // Handle rare typo like "30.000" (3 digits after dot)
  if (/^\d+\.\d{3}$/.test(cleaned)) {
    cleaned = cleaned.replace('.', '');
  }

  const num = Number(cleaned);
  return Number.isFinite(num) && num > 0 ? Math.round(num * 100) / 100 : 0;
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function sanitizeUsername(raw: string, fallbackId: string): string {
  const cleaned = raw
    .trim()
    .replace(/\s+/g, '_')
    .replace(/[^a-zA-Z0-9._-]/g, '');
  if (cleaned.length >= 3) return cleaned.slice(0, 50);
  return `user_${fallbackId}`.slice(0, 50);
}

async function connectWithRetry(retries = 5, delayMs = 2000) {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      return await pool.connect();
    } catch (err) {
      lastErr = err;
      console.warn(`DB connect attempt ${attempt}/${retries} failed (${(err as Error).message}). Retrying in ${delayMs}ms...`);
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, delayMs));
      }
    }
  }
  throw lastErr;
}

async function runImport() {
  const filePath = process.argv[2];
  if (!filePath) {
    console.error('Usage: tsx src/scripts/importLegacyDump.ts <path-to-sql-file>');
    process.exit(1);
  }

  const content = fs.readFileSync(path.resolve(filePath), 'utf-8');
  const parsedRows = parsePhpMyAdminUsersSql(content);
  console.log(`Parsed ${parsedRows.length} rows from legacy SQL dump.`);

  const rounds = 10; // Faster batch hashing while staying secure

  // Step 1: Ensure schema can hold legacy ROI percentages & fetch existing users
  let usedEmails: Set<string>;
  let usedUsernames: Set<string>;
  {
    const prepClient = await connectWithRetry();
    try {
      const colRes = await prepClient.query<{ numeric_precision: number | null; numeric_scale: number | null }>(
        `SELECT numeric_precision, numeric_scale
         FROM information_schema.columns
         WHERE table_schema = 'public' AND table_name = 'investments' AND column_name = 'roi_percent'`
      );
      const col = colRes.rows[0];
      const needsAlter = !col || (col.numeric_precision ?? 0) < 10 || col.numeric_scale !== 2;

      if (needsAlter) {
        console.log('Widening investments.roi_percent to NUMERIC(10,2)...');
        await prepClient.query(`SET lock_timeout = '10s'`);
        await prepClient.query(`DROP VIEW IF EXISTS investments_with_days_left;`);
        await prepClient.query(`ALTER TABLE investments ALTER COLUMN roi_percent TYPE NUMERIC(10,2);`);
        await prepClient.query(`ALTER TABLE investments DROP CONSTRAINT IF EXISTS investments_roi_percent_check;`);
        await prepClient.query(`ALTER TABLE investments ADD CONSTRAINT investments_roi_percent_check CHECK (roi_percent >= 0);`);
        await prepClient.query(`
          CREATE OR REPLACE VIEW investments_with_days_left AS
          SELECT
            i.*,
            GREATEST(
              0,
              CEIL(EXTRACT(EPOCH FROM (i.end_date - NOW())) / 86400.0)::INTEGER
            ) AS days_left,
            (NOW() >= i.end_date AND i.status IN ('active', 'completed')) AS is_matured
          FROM investments i;
        `);
        await prepClient.query(`SET lock_timeout = '0'`);
      } else {
        console.log('investments.roi_percent is already NUMERIC(10,2); skipping ALTER.');
      }

      const existingRes = await prepClient.query<{ email: string; username: string }>(
        `SELECT LOWER(email) AS email, LOWER(username) AS username FROM users`
      );
      usedEmails = new Set(existingRes.rows.map((r) => r.email));
      usedUsernames = new Set(existingRes.rows.map((r) => r.username));
    } finally {
      prepClient.release();
    }
  }

  // Step 2: Filter, deduplicate, and prepare rows in memory before opening DB transaction
  interface PreparedUser {
    name: string;
    email: string;
    phone: string | null;
    address: string | null;
    username: string;
    initialPassword: string;
    passwordHash: string;
    isSuspended: boolean;
    suspensionReason: string | null;
    investment: {
      packageName: string;
      deposit: string;
      roiPercent: string;
      expectedReturn: string;
      status: string;
    } | null;
  }

  const skipped: Array<{ id: string; email: string; reason: string }> = [];
  const prepared: PreparedUser[] = [];

  for (const row of parsedRows) {
    const legacyId = String(row.id ?? row.rowNumber);
    const email = (row.email ?? '').trim().toLowerCase();
    const name = (row.name ?? '').trim() || `Investor ${legacyId}`;
    const phone = (row.phone ?? '').trim();
    const address = (row.address ?? '').trim() || null;
    const pkgRaw = (row.package ?? '').trim();

    if (!email || !isValidEmail(email)) {
      skipped.push({ id: legacyId, email: email || '(empty)', reason: 'Invalid email format' });
      continue;
    }

    if (usedEmails.has(email)) {
      skipped.push({ id: legacyId, email, reason: 'Duplicate email' });
      continue;
    }
    usedEmails.add(email);

    // Deduplicate username while keeping it readable
    const baseUsername = sanitizeUsername(row.username || email.split('@')[0], legacyId);
    let candidateUsername = baseUsername;
    let suffix = 1;
    while (usedUsernames.has(candidateUsername.toLowerCase())) {
      const tag = suffix === 1 ? `_${legacyId}` : `_${legacyId}_${suffix}`;
      candidateUsername = `${baseUsername.slice(0, 58 - tag.length)}${tag}`;
      suffix++;
    }
    usedUsernames.add(candidateUsername.toLowerCase());

    const initialPassword = phone || `Kess${legacyId}!`;
    const isSuspended = /suspended|deactivated/i.test(pkgRaw);
    const suspensionReason = isSuspended
      ? `Legacy account status: ${pkgRaw}`
      : null;

    const deposit = parseLegacyMoney(row.deposit);
    let expectedReturn = parseLegacyMoney(row.totearning);
    let investment: PreparedUser['investment'] = null;

    if (deposit > 0) {
      if (expectedReturn < deposit) {
        expectedReturn = deposit;
      }
      const roiPercent = Number((((expectedReturn - deposit) / deposit) * 100).toFixed(2));
      const packageName =
        pkgRaw && !/no active subscription|no subscription/i.test(pkgRaw)
          ? pkgRaw.slice(0, 80)
          : 'Legacy Portfolio';
      investment = {
        packageName,
        deposit: deposit.toFixed(2),
        roiPercent: roiPercent.toFixed(2),
        expectedReturn: expectedReturn.toFixed(2),
        status: isSuspended ? 'cancelled' : 'active',
      };
    }

    prepared.push({
      name: name.slice(0, 120),
      email,
      phone: phone ? phone.slice(0, 40) : null,
      address,
      username: candidateUsername,
      initialPassword,
      passwordHash: '',
      isSuspended,
      suspensionReason,
      investment,
    });
  }

  console.log(`Prepared ${prepared.length} valid users (${skipped.length} skipped). Hashing passwords...`);

  // Hash passwords outside the DB transaction so the connection never idles out
  const hashBatchSize = 16;
  for (let i = 0; i < prepared.length; i += hashBatchSize) {
    const slice = prepared.slice(i, i + hashBatchSize);
    await Promise.all(
      slice.map(async (u) => {
        u.passwordHash = await bcrypt.hash(u.initialPassword, rounds);
      })
    );
    if ((i + hashBatchSize) % 256 === 0 || i + hashBatchSize >= prepared.length) {
      console.log(`  Hashed ${Math.min(i + hashBatchSize, prepared.length)}/${prepared.length}`);
    }
  }

  // Step 3: Insert users and investments in resilient per-batch transactions (25 rows each)
  console.log('Inserting into Supabase in batches of 25...');
  let importedUsers = 0;
  let importedInvestments = 0;

  try {
    const dbBatchSize = 25;
    const totalBatches = Math.ceil(prepared.length / dbBatchSize);

    for (let b = 0; b < totalBatches; b++) {
      const batch = prepared.slice(b * dbBatchSize, (b + 1) * dbBatchSize);
      let attempt = 0;
      const maxAttempts = 5;

      while (true) {
        attempt++;
        const client = await connectWithRetry();
        let destroyClient = false;
        const onClientError = (err: Error) => {
          destroyClient = true;
          console.warn(`  PG client error on batch ${b + 1}/${totalBatches}: ${err.message}`);
        };
        client.on('error', onClientError);

        try {
          await client.query('BEGIN');

          const userValues: unknown[] = [];
          const userPlaceholders: string[] = [];
          batch.forEach((u, idx) => {
            const base = idx * 8;
            userPlaceholders.push(
              `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6}, 'user', $${base + 7}, $${base + 8}, TRUE)`
            );
            userValues.push(
              u.name,
              u.email,
              u.phone,
              u.address,
              u.username,
              u.passwordHash,
              u.isSuspended,
              u.suspensionReason
            );
          });

          const userInsert = await client.query<{ id: string; email: string }>(
            `INSERT INTO users
              (name, email, phone, address, username, password_hash, role,
               is_suspended, suspension_reason, must_change_password)
             VALUES ${userPlaceholders.join(', ')}
             ON CONFLICT (email) DO NOTHING
             RETURNING id, LOWER(email) AS email`,
            userValues
          );

          const idByEmail = new Map(userInsert.rows.map((r) => [r.email, r.id]));
          const batchUsers = userInsert.rows.length;

          const invValues: unknown[] = [];
          const invPlaceholders: string[] = [];
          let invIdx = 0;
          for (const u of batch) {
            if (!u.investment) continue;
            const userId = idByEmail.get(u.email);
            if (!userId) continue;
            const base = invIdx * 6;
            invPlaceholders.push(
              `($${base + 1}, NULL, $${base + 2}, $${base + 3}::NUMERIC(14,2), $${base + 4}::NUMERIC(10,2), $${base + 5}::NUMERIC(14,2), NOW(), NOW() + INTERVAL '30 days', $${base + 6})`
            );
            invValues.push(
              userId,
              u.investment.packageName,
              u.investment.deposit,
              u.investment.roiPercent,
              u.investment.expectedReturn,
              u.investment.status
            );
            invIdx++;
          }

          if (invPlaceholders.length > 0) {
            await client.query(
              `INSERT INTO investments
                (user_id, package_id, package_name, initial_deposit, roi_percent, expected_return,
                 start_date, end_date, status)
               VALUES ${invPlaceholders.join(', ')}`,
              invValues
            );
          }

          await client.query('COMMIT');
          importedUsers += batchUsers;
          importedInvestments += invPlaceholders.length;
          if ((b + 1) % 5 === 0 || b + 1 === totalBatches) {
            console.log(`  Batch ${b + 1}/${totalBatches} committed (users: ${importedUsers}, investments: ${importedInvestments})`);
          }
          break;
        } catch (err) {
          destroyClient = true;
          try {
            await client.query('ROLLBACK');
          } catch {
            // Connection may already be closed
          }
          if (attempt >= maxAttempts) {
            throw err;
          }
          console.warn(`  Batch ${b + 1}/${totalBatches} attempt ${attempt}/${maxAttempts} failed (${(err as Error).message}). Retrying in 2s...`);
          await new Promise((r) => setTimeout(r, 2000));
        } finally {
          client.removeListener('error', onClientError);
          client.release(destroyClient);
        }
      }
    }

    console.log('--- Legacy Import Complete ---');
    console.log(`Users imported:       ${importedUsers}`);
    console.log(`Investments created:  ${importedInvestments}`);
    console.log(`Rows skipped:         ${skipped.length}`);
    if (skipped.length > 0) {
      console.log('Skipped details:');
      for (const s of skipped) {
        console.log(`  - Legacy ID ${s.id} (${s.email}): ${s.reason}`);
      }
    }
  } catch (err) {
    console.error('Import failed:', err);
    process.exit(1);
  } finally {
    await closePool();
  }
}

void runImport();
