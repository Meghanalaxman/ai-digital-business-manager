# BookPilot AI — Autonomous Book Publishing & Marketing Platform

Cloud-hosted, autonomous AI business management platform pre-configured for **ZERO TO AI AGENCY OWNER** by **Meghana Laxman** (`https://www.amazon.in/dp/B0HVPF5QV3`), extensible to additional ebooks, courses, templates, and digital downloads.

## Core Capabilities

- **7 Specialized AI Agents**: Research Agent, Strategy Agent, Content Creation Agent (with Canva Connect), Creative & Video Agent (1:1, 4:5, 9:16 + Storyboards + Cloud Storage), Instagram Publishing Agent (Official Graph API), Meta Ads Agent (Official Marketing API + Hard Spend Caps), Sales & Revenue Analytics Agent (Amazon KDP CSV/TSV Importer + Honest Attribution), and Optimization Agent.
- **12-Step Autonomous Workflow**: Executes end-to-end daily/scheduled cycles with human approval gates before publishing unapproved drafts or spending any money on Meta Ads.
- **Continuous Background Execution**: Supports both a standalone `node-cron` worker (`npm run worker`) and signed HTTP cron webhooks (`/api/cron/tick`) for Vercel Cron / Cloud Scheduler.
- **Dual Database Support**: Zero-config local SQLite (`node:sqlite`) for development & tests, and PostgreSQL (`pg`) for cloud production (Supabase, Neon, Railway, Render, RDS).

## Local Setup & Commands

```bash
cp .env.example .env
npm install
npm run test       # Run Vitest suite
npm run typecheck  # Verify TypeScript
npm run build      # Production Next.js build
npm run dev        # Start web dashboard on http://localhost:3000
npm run worker     # Start continuous background scheduler (optional locally)
```

## Official OAuth & API Setup for Production

1. **Meta (Instagram Professional + Meta Ads)**:
   - Create a Meta App in developers.facebook.com with Instagram Graph API + Marketing API products.
   - Set Redirect URI: `${APP_BASE_URL}/api/oauth/meta/callback`.
   - Set `META_APP_ID` and `META_APP_SECRET` in `.env`, then click **Connect Meta OAuth** in **Integrations & Policy**.
2. **Canva Connect**:
   - Create a Canva Connect integration with redirect `${APP_BASE_URL}/api/oauth/canva/callback`.
   - Set `CANVA_CLIENT_ID` and `CANVA_CLIENT_SECRET`, then click **Connect Canva OAuth**.
3. **AI Generation & Cloud Storage**:
   - Add `GEMINI_API_KEY` and/or `OPENAI_API_KEY` in `.env` or the **Integrations & Policy** tab.
   - Set `S3_BUCKET`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PUBLIC_BASE_URL` for Cloudflare R2 / AWS S3 / Supabase Storage.
4. **Cloud Deployment**:
   - **Vercel + Supabase/Neon**: Set `DATABASE_URL=postgres://...`, `APP_ENCRYPTION_KEY`, `CRON_SECRET`, and deploy (`vercel.json` configures all 4 scheduled cron endpoints).
   - **Docker / Railway / Render**: Use `docker compose up --build` to run the `web` server, `worker` daemon, and `postgres` database together.
