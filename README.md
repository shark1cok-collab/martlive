# Kess Market Live

A production-ready full-stack investment platform built with **React + TypeScript + Vite + Tailwind CSS**, **Node.js + Express (TypeScript)**, and **Supabase PostgreSQL**.

---

## Key Features

- **Public Glassmorphism Website**:
  - **Home**: Hero section, How It Works, and live database-backed Investment Packages (`Starter`, `Silver`, `Gold`, `Platinum`). Clicking **Invest Now** while logged out routes through Login/Register and redirects directly to the Invest view with that package preselected.
  - **About & Contact**: Company story/mission/values and a persistent contact form stored in PostgreSQL.
  - **Legal Compliance Pages** (linked in the footer on every page, editable Markdown in `client/src/content/legal/`):
    - `/terms` — Terms of Service
    - `/risk-disclosure` — Risk Disclosure Statement
    - `/privacy` — Privacy Policy
    - `/aml-policy` — Anti-Money Laundering & KYC Policy
- **Security & Auth**:
  - `httpOnly` JWT session cookies (`SameSite`, `Secure` in production), `bcrypt` password hashing, `zod` request validation, `helmet`, strict CORS allowlist, auth rate limiting, and automatic account lockout after repeated failed logins.
  - Mandatory password change enforcement (`must_change_password = true`) for seeded Super Admin and flagged accounts.
  - Exact fixed-point monetary precision (`NUMERIC(14,2)` in PostgreSQL + `BigInt` cents arithmetic in Node.js) with DB transactions (`BEGIN`/`COMMIT`/`ROLLBACK`) and row locking (`FOR UPDATE`).
- **Role-Based Dashboards**:
  - **User (`/dashboard`)**: Portfolio overview with dynamically computed `days_left`, package investing, matured-only bank withdrawals, support ticket messaging, account settings (email read-only), and prominent suspension banner blocking investments/withdrawals.
  - **Admin (`/admin`)**: Read-only visibility across users, investments, withdrawals, and contact messages, plus full ability to reply to and update support ticket statuses.
  - **Super Admin (`/admin/*`)**: Everything Admins can do, plus a whitelisted **Generic Data Manager**, **Admin account CRUD**, **User suspension/unsuspension with required reason**, **Withdrawal approval/rejection/paid**, **Investment status editing**, **Package & ROI management**, **Audit Logs viewer**, and **Bulk User Import** (`.csv` or `.sql` with preview, email duplicate detection, per-row error report, and transactional commit).

---

## 1. Supabase PostgreSQL Setup

1. Create a new project in [Supabase](https://supabase.com/).
2. Go to **Project Settings → Database → Connection String → URI** and copy your PostgreSQL URI.
3. Run migrations either via the built-in migration runner (`npm run migrate` inside `/server`) OR by pasting `server/migrations/001_initial_schema.sql` and `server/migrations/002_seed_packages.sql` into the Supabase **SQL Editor**.

---

## 2. Local Development Setup

### Prerequisites
- Node.js `>= 18`
- npm `>= 9`
- A Supabase PostgreSQL database (or local PostgreSQL 15+)

### Backend (`/server`)

```bash
cd server
cp .env.example .env
# Edit .env with your DATABASE_URL, JWT_SECRET, SUPER_ADMIN_USERNAME, SUPER_ADMIN_PASSWORD, etc.

npm install
npm run migrate
npm run seed:super-admin
npm run dev
```

The API server starts on `http://localhost:5000`.

### Frontend (`/client`)

```bash
cd client
cp .env.example .env
npm install
npm run dev
```

The Vite dev server starts on `http://localhost:5173` and proxies `/api` requests to `http://localhost:5000`.

---

## 3. Production Deployment (Render + Vercel)

### Deploy Backend to Render
1. Create a new **Web Service** on Render pointing to the `/server` directory.
2. **Build Command**: `npm install && npm run build`
3. **Start Command**: `npm start`
4. Set environment variables in Render:
   - `NODE_ENV=production`
   - `PORT=5000`
   - `DATABASE_URL=<your-supabase-uri>`
   - `DATABASE_SSL=true`
   - `CORS_ORIGIN=https://your-frontend-domain.vercel.app`
   - `JWT_SECRET=<32+ char random secret>`
   - `COOKIE_SECURE=true`
   - `COOKIE_SAME_SITE=none` *(required when frontend and backend are on different domains so cross-site `httpOnly` cookies are sent)*
   - `SUPER_ADMIN_USERNAME` & `SUPER_ADMIN_PASSWORD` *(run `npm run migrate && npm run seed:super-admin` once via Render Shell, then remove or rotate if desired)*

### Deploy Frontend to Vercel
1. Import the repository in Vercel and set **Root Directory** to `client`.
2. **Build Command**: `npm run build`
3. **Output Directory**: `dist`
4. Set Environment Variable:
   - `VITE_API_BASE_URL=https://your-render-service.onrender.com/api`
5. Add a `vercel.json` in `client/` if needed for SPA fallback routing:
   ```json
   {
     "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }]
   }
   ```

---

## 4. Customizing Legal Compliance Documents

Edit the Markdown files in `client/src/content/legal/` directly:
- `terms.md`
- `risk-disclosure.md`
- `privacy.md`
- `aml-policy.md`

Replace all `[BRACKETED]` placeholders with your company legal name, registration number, jurisdiction, registered address, and compliance contact emails before going live.
