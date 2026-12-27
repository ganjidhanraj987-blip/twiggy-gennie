# Twiggy Genie — Production Deployment & Competition Submission Runbook (`DEPLOYMENT.md`)

**Target Submission Window:** Live public deployment active through **January 31, 2027**  
**Architecture Rule:** Never host Streamable HTTP `/mcp` on serverless functions. Deploy `apps/web` to **Vercel** and `apps/api` (Commerce API + Unified `/mcp`) to a **persistent Node host** (Railway or Render) backed by managed **Neon / Supabase PostgreSQL 16**.

---

## Step 1 — Push to a Fresh Public GitHub Repository

Ensure zero real secrets exist before pushing:

```bash
# Inside extracted twiggy-genie/ directory
python3 scripts/scan_secrets.py
for s in scripts/audit_dataset.py scripts/inspect_dataset.py scripts/validate_*.py; do
  python3 "$s" || exit 1
done

git init -b main
git add .
git commit -m "feat: initial Twiggy Genie complete AI-native food commerce release"
git remote add origin https://github.com/<YOUR_GITHUB_USERNAME>/twiggy-genie.git
git push -u origin main
```

---

## Step 2 — Provision Managed PostgreSQL 16 (Neon or Supabase)

1. Create a free/pro PostgreSQL 16 project in **Neon** (`ap-southeast-1` Singapore / Mumbai) or **Supabase**.
2. Copy **two** connection strings (both MUST include `sslmode=require`):
   - `DATABASE_URL` — PgBouncer **pooled** connection string (used at runtime)
   - `DIRECT_URL` — **direct** unpooled connection string (used for Prisma migrations, SQL indexes & `pg_dump` backups)
3. Push the 18-table schema, performance/security/image SQL DDL, and idempotent 120-restaurant / 3,000-dish dataset seed:

```bash
export DATABASE_URL="postgresql://<USER>:<PASS>@<HOST>-pooler.aws.neon.tech/twiggy_prod?sslmode=require"
export DIRECT_URL="postgresql://<USER>:<PASS>@<HOST>.aws.neon.tech/twiggy_prod?sslmode=require"

pnpm install
pnpm db:generate
pnpm db:push
pnpm db:indexes
psql "$DIRECT_URL" -f packages/database/prisma/sql/011_group_ordering.sql
psql "$DIRECT_URL" -f packages/database/prisma/sql/012_image_assets.sql
pnpm data:transform
pnpm db:seed
```

---

## Step 3 — Deploy Persistent Node Commerce API + Streamable HTTP `/mcp` (Railway or Render)

Generate three distinct 64-char hex production secrets locally (never commit them):

```bash
echo "JWT_SECRET=$(openssl rand -hex 32)"
echo "COOKIE_SECRET=$(openssl rand -hex 32)"
echo "TWIGGY_ADMIN_OPS_KEY=$(openssl rand -hex 32)"
```

### Option A: Railway (Recommended — Uses `railway.json` + `Dockerfile.api`)

1. Create a new Railway Project → **Deploy from GitHub repo** → select `twiggy-genie`.
2. Railway automatically reads `railway.json` (`Dockerfile.api`, healthcheck `/api/ready`).
3. Add these environment variables in Railway Variables:
   - `NODE_ENV=production`
   - `APP_ENV=production`
   - `PORT=4000`
   - `HOST=0.0.0.0`
   - `LOG_LEVEL=info`
   - `DATABASE_URL=<Neon pooled TLS URL>`
   - `DIRECT_URL=<Neon direct TLS URL>`
   - `JWT_SECRET=<64-char hex #1>`
   - `COOKIE_SECRET=<64-char hex #2>`
   - `TWIGGY_ADMIN_OPS_KEY=<64-char hex #3>`
   - `CORS_ORIGIN=https://<your-vercel-app>.vercel.app`
   - `PUBLIC_API_URL=https://<your-railway-domain>.up.railway.app`
   - `PUBLIC_MCP_URL=https://<your-railway-domain>.up.railway.app/mcp`
   - `LLM_PROVIDER=google`
   - `LLM_MODEL=gemini-2.5-flash`
   - `GOOGLE_GENERATIVE_AI_API_KEY=<your Gemini API key>`
   - `RATE_LIMIT_MAX=200`

### Option B: Render (Uses `render.yaml` + `Dockerfile.api`)

1. Click **New → Blueprint** in Render, connect your GitHub repo, and fill in the `sync: false` environment variables from `render.yaml`.

---

## Step 4 — Deploy Next.js 15 Frontend to Vercel

1. Import `twiggy-genie` in **Vercel**.
2. Set **Root Directory** to `apps/web` (Vercel automatically reads `apps/web/vercel.json`).
3. Configure Vercel Production Environment Variables (public URLs only — zero backend secrets):
   - `NEXT_PUBLIC_APP_ENV=production`
   - `NEXT_PUBLIC_API_URL=https://<your-railway-or-render-host>`
   - `NEXT_PUBLIC_MCP_URL=https://<your-railway-or-render-host>/mcp`
   - `INTERNAL_API_URL=https://<your-railway-or-render-host>`
4. Deploy and copy your live Vercel URL (`https://<your-app>.vercel.app`) back into `CORS_ORIGIN` on Railway/Render if needed.

---

## Step 5 — Live Production Verification Gate (Required Before Submission)

Run the automated deployment smoke check AND the independent Remote MCP E2E suite directly against your live HTTPS URLs:

```bash
# 1. Verify Web 200, /api/health, /api/ready (DB SELECT 1), /mcp 401 unauth, /api/eval/token & 8 MCP tools
WEB_URL="https://<your-app>.vercel.app" API_URL="https://<your-api-host>" MCP_URL="https://<your-api-host>/mcp" pnpm deploy:verify

# 2. Run independent Remote MCP Playwright E2E (all 8 tools + cross-user isolation + replay checks)
E2E_EXTERNAL_SERVERS=1 E2E_API_URL="https://<your-api-host>" E2E_MCP_URL="https://<your-api-host>/mcp" pnpm test:e2e:mcp
```

---

## Step 6 — Competition Submission Checklist

- [ ] Public GitHub URL (created after Round 2 brief unlock, `0` secrets committed)
- [ ] Live Web URL (`https://<your-app>.vercel.app`) accessible through Jan 31, 2027
- [ ] Live Remote MCP Endpoint (`https://<your-api-host>/mcp`) verified with fresh `POST /api/eval/token`
- [ ] Rehearsal completed with [`docs/EVALUATOR_WALKTHROUGH.md`](EVALUATOR_WALKTHROUGH.md) (Q1, Q2, Q3 + 5-min demo script)
