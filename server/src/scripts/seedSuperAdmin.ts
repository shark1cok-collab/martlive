import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import { closePool, query } from '../config/db';

dotenv.config();

/**
 * Idempotent Super Admin seed script.
 * Reads credentials strictly from environment variables (never hardcoded).
 */
async function seedSuperAdmin() {
  const username = process.env.SUPER_ADMIN_USERNAME?.trim();
  const password = process.env.SUPER_ADMIN_PASSWORD;
  const email = (process.env.SUPER_ADMIN_EMAIL || `${username}@kessmarket.local`).trim().toLowerCase();
  const name = (process.env.SUPER_ADMIN_NAME || 'Platform Super Admin').trim();
  const rounds = Number(process.env.BCRYPT_ROUNDS || 12);

  if (!username || !password) {
    console.error(
      'ERROR: SUPER_ADMIN_USERNAME and SUPER_ADMIN_PASSWORD must be set in your environment.'
    );
    process.exit(1);
  }

  if (password.length < 10) {
    console.error('ERROR: SUPER_ADMIN_PASSWORD must be at least 10 characters long.');
    process.exit(1);
  }

  const existing = await query<{ id: string; username: string; role: string }>(
    `SELECT id, username, role FROM users WHERE LOWER(username) = LOWER($1) OR LOWER(email) = LOWER($2) LIMIT 1`,
    [username, email]
  );

  if (existing.rows.length > 0) {
    console.log(
      `Super admin seed skipped (idempotent): account "${existing.rows[0].username}" already exists (role: ${existing.rows[0].role}).`
    );
    return;
  }

  const passwordHash = await bcrypt.hash(password, rounds);

  const { rows } = await query<{ id: string; username: string; email: string }>(
    `INSERT INTO users (name, email, username, password_hash, role, must_change_password)
     VALUES ($1, $2, $3, $4, 'super_admin', TRUE)
     RETURNING id, username, email`,
    [name, email, username, passwordHash]
  );

  console.log(
    `Super admin created: username="${rows[0].username}", email="${rows[0].email}", must_change_password=true`
  );
}

seedSuperAdmin()
  .catch((err) => {
    console.error('Super admin seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await closePool();
  });
