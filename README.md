# Elegance Shawls: Next.js + FastAPI E-commerce Storefront with WhatsApp Ordering and a Catalogue-Grounded Shopping Assistant

Elegance Shawls is a full-stack e-commerce platform for a shawl and stole shop. A Next.js 16 storefront talks to a FastAPI and PostgreSQL product API. The site does not take payment: the cart becomes a WhatsApp enquiry with a server-checked reference number, and the sale happens on WhatsApp. On top of the catalogue sit an admin panel with individual accounts and an audit log, a staged product-import pipeline, catalogue search in English, Urdu and Roman Urdu, and an optional shopping assistant that only suggests products that exist in the database.

**Topics:** Next.js 16, React 19, TypeScript, Tailwind CSS 4, FastAPI, Python, PostgreSQL, pgvector, SQLAlchemy async, Alembic, Redis, arq, Docker Compose, Caddy, GitHub Actions, Vitest, Playwright, pytest, Testcontainers, WhatsApp Baileys, semantic search, multilingual E5 embeddings, CLIP image search, RAG, LLM gateway, Roman Urdu NLP, e-commerce, admin RBAC, audit logging.

## What it does

- **Storefront.** Product listing, product pages by slug, cart, policy pages, sitemap and Open Graph images.
- **WhatsApp ordering.** `POST /v1/enquiries` re-checks price, stock and availability on the server, stores a snapshot and returns a reference. The reference goes into the WhatsApp message, so staff can look the order up at `/admin/enquiries`.
- **Admin panel.** Individual admin accounts (roles `viewer`, `editor`, `owner`), scrypt password hashes, opaque server-side sessions and an audit log written before every change. The browser never calls admin API routes directly; Next.js route handlers proxy them.
- **Product import.** Products are pulled from one allow-listed source into a staging table. An admin approves each one (it becomes a draft) and then publishes it. Nothing goes public automatically. Fetches go through an SSRF-safe fetcher.
- **Search.** A reviewed vocabulary (`catalog/vocab.yaml`) turns English, Urdu and Roman Urdu words into exact filters (colour, fabric, season). Optional semantic search with `intfloat/multilingual-e5-base` and pgvector; keyword search is the fallback.
- **Shopping assistant (optional).** Parses the message, searches the live catalogue and proposes products. Prices and cards come from the database, never from model text. Adding to the cart needs a confirmation and is checked again on the server. An LLM may write the reply wording; any failure falls back to fixed sentences.
- **WhatsApp bot (optional).** A Node.js bridge (Baileys) receives messages, publishes them to a Redis stream, and the backend replies with matching products. It also handles voice notes and "find similar" photo search with a local CLIP model.

## Architecture

```mermaid
flowchart LR
    C[Customer browser] --> P[Caddy reverse proxy]
    P --> F[Next.js 16 storefront<br/>+ admin UI]
    F -->|public API| B[FastAPI backend]
    F -->|admin proxy<br/>X-Admin-Session| B
    B --> DB[(PostgreSQL 17<br/>+ pgvector)]
    B -.optional.-> R[(Redis)]
    R -.-> W[arq workers<br/>embeddings, enrichment]
    W -.-> DB
    B -.optional.-> L[LLM gateway<br/>reply wording only]
    F -->|enquiry reference| WA[WhatsApp chat<br/>order happens here]
    WAU[WhatsApp user] -.-> BR[WhatsApp bridge<br/>Node.js + Baileys]
    BR -.->|Redis stream wa:inbound| R
    R -.-> CON[Backend consumer]
    CON -.-> DB
```

Solid lines are required. Dotted lines are optional services: when Redis, the workers or the LLM are not configured, the backend starts anyway and turns that feature off. PostgreSQL is required; startup fails without `DATABASE_URL`.

### Product import flow

```mermaid
flowchart LR
    S[Allow-listed source URL] --> SF[Safe fetcher<br/>HTTPS, public IPs only,<br/>redirects re-checked]
    SF --> X[Extract + normalise]
    X --> ST[(staged products<br/>pending_review)]
    ST --> RV{Admin review}
    RV -->|approve| D[(product as draft)]
    RV -->|reject| AR[rejected / archived]
    D -->|publish| PUB[Public in the store]
```

## Tech stack

| Layer | Tools |
|---|---|
| Frontend | Next.js 16 (App Router, React Compiler), React 19, TypeScript, Tailwind CSS 4 |
| Backend | FastAPI, Python 3.11, Pydantic v2, SQLAlchemy 2 async, asyncpg, Alembic |
| Data | PostgreSQL 17, pgvector, Redis |
| Background jobs | arq workers |
| Search and AI | Rule-based multilingual parser, multilingual-e5-base, CLIP ViT-B-32, LLM gateway (Groq, Gemini, Ollama and others) |
| WhatsApp | Node.js 22, Baileys, Redis Streams |
| Testing | Vitest, Playwright, pytest, Testcontainers |
| Delivery | Docker Compose, Caddy, GitHub Actions, Dependabot, `npm audit`, `pip-audit` |

## Design notes

These choices are reusable in other shops and admin tools:

- **No checkout, but no blind trust either.** The cart lives in `localStorage`, but the enquiry endpoint re-validates every line on the server before it issues a reference. Staff see the real price and stock at the time of the enquiry, not what the browser claimed.
- **Admin credentials never reach the browser.** The browser holds only an HttpOnly cookie with an opaque session token. Next.js route handlers (`src/lib/admin-backend.ts`) check the origin and forward it as `X-Admin-Session`. The backend checks expiry, revocation and role on every call.
- **Audit before action.** Each admin change is written to `audit_log` before the handler runs. If the audit write fails, the request returns 503 and nothing changes.
- **Keyset pagination.** Lists page on `(created_at, id)` with signed, opaque cursors. A tampered cursor returns 400.
- **Search filters are never relaxed.** An unknown colour or fabric matches nothing instead of returning near misses. Ambiguous queries get a clarifying question.
- **The model writes words, not facts.** Products, prices and cart actions come from the database and a validation layer. The LLM only phrases the reply.
- **Optional services degrade cleanly.** Redis, workers and the LLM are off when unconfigured, and `/ready/` reports them without failing on them.

## Search results (offline evaluation)

From the repository's own evaluation sets (`evals/`). These are small, partly synthetic sets, so read them as a guide, not a guarantee:

| Query set | Method | Recall@10 |
|---|---|---|
| 362 English / Roman Urdu / Urdu queries (synthetic) | Keyword search only | 0.78 (Roman Urdu) |
| Same set | E5 embeddings only | 0.57 (Roman Urdu) |
| Same set | Parser + colour filter + E5 | 0.94 |
| Unseen hard queries (misspellings, no product word) | Parser + colour filter + E5 | 0.70 |

The takeaway: on Roman Urdu, a rule-based parser in front of the embedding model mattered more than the model. Expect 0.7 to 0.9 on real traffic.

## Quick start

### Prerequisites
- Node.js 22 recommended for parity with CI
- npm
- Python 3.11
- PostgreSQL 17 (required; local via `compose.ai.yaml`)
- Git

## Local development setup

### 1) Clone the repository

```bash
git clone https://github.com/Muhammad-Hamza-Khan-03/Elegance-Shawls.git
cd Elegance-Shawls
```

### 2) Configure environment files

#### Frontend
Copy `apps/frontend/.env.example` to `apps/frontend/.env`:

```bash
cp apps/frontend/.env.example apps/frontend/.env
```

Frontend environment variables:

| Variable | Purpose | Example |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | Public base URL for the backend API | `http://localhost:8000` |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | WhatsApp destination in international digits | `923001234567` |
| `NEXT_PUBLIC_SITE_URL` | Canonical storefront URL | `http://localhost:3000` |

#### Backend
Copy `apps/backend/.env.example` to `apps/backend/.env`:

```bash
cp apps/backend/.env.example apps/backend/.env
```

Backend environment variables:

| Variable | Purpose | Example |
|---|---|---|
| `DATABASE_URL` | **Required.** PostgreSQL connection string (run `alembic upgrade head` first) | `postgresql+asyncpg://elegance_app:...@localhost:5432/elegance_shawls` |
| `ALLOWED_ORIGINS` | Comma-separated allowed storefront origins | `http://localhost:3000` |
| `ADMIN_API_KEY` | **Legacy** shared key (`X-Admin-Key`); ignored unless `ADMIN_LEGACY_KEY_EXPIRES_AT` is a future instant. Leave empty once admin accounts exist | empty |
| `ADMIN_LEGACY_KEY_EXPIRES_AT` | ISO 8601 instant with offset after which the legacy key stops working (no redeploy needed) | `2026-12-31T00:00:00+00:00` |
| `UPLOAD_S3_ENDPOINT`, `UPLOAD_S3_BUCKET`, `UPLOAD_S3_ACCESS_KEY_ID`, `UPLOAD_S3_SECRET_ACCESS_KEY`, `UPLOAD_PUBLIC_BASE_URL` | Admin photo uploads to an S3-compatible bucket such as Cloudflare R2. Unset = the admin photo uploader answers 503 (see OPERATIONS.md) | empty |
| `UPLOAD_STORAGE_LIMIT_BYTES`, `UPLOAD_BLOCK_AT_PERCENT`, `UPLOAD_MAX_BYTES` | New uploads stop once the bucket holds this share of the free allowance (10 GB, 90%); largest single image (4 MB) | `10000000000`, `90`, `4000000` |
| `ADMIN_SESSION_TTL_SECONDS`, `ADMIN_LOGIN_MAX_FAILURES`, `ADMIN_LOGIN_LOCKOUT_SECONDS` | Admin session lifetime (8h), failed sign-ins before lockout (5) and lockout length (15 min) | `28800`, `5`, `900` |
| `ENVIRONMENT` | Runtime environment label | `development` |
| `PUBLIC_RATE_LIMIT_PER_MINUTE` | Public route request limit | `120` |
| `ASSISTANT_CATALOGUE` | `true` makes `/v1/assistant/stream` answer from the live catalogue (parser + search); default is the scripted demo | `false` |
| `ADMIN_RATE_LIMIT_PER_MINUTE` | Admin route request limit | `60` |

### 3) Start the backend

```bash
cd apps/backend
python -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
pip install -r requirements-dev.txt
uvicorn main:app --reload --port 8000
```

### 4) Start the frontend

Open a second terminal:

```bash
cd apps/frontend
npm ci
npm run dev
```

Storefront will be available at:
- `http://localhost:3000`

Backend will be available at:
- `http://localhost:8000`
- OpenAPI docs: `http://localhost:8000/docs`

## Verification commands

### Frontend
```bash
cd apps/frontend
npm ci
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

### Backend
```bash
cd apps/backend
python -m venv .venv
. .venv/bin/activate
pip install -r requirements-dev.txt
pytest -q
python -m compileall -q .
```

## One-command local store

From `apps/backend` with the venv active and `npm ci` done in `apps/frontend`:

```bash
ADMIN_ACCOUNT_PASSWORD='choose-a-long-passphrase' bash scripts/dev_local.sh
```

Set `LOCAL_ENV_FILE=/path/to/apps/backend/.env` to also load provider keys, `LLM_CHAIN_DEFAULT` (turns on LLM wording) and the `CUSTOMER_AUTH_*` Google values (the frontend client id is taken from `CUSTOMER_AUTH_AUDIENCE`).

Starts a pgvector Postgres container (data kept in a docker volume), runs migrations, creates the owner account (`owner@elegance.local`), seeds a synthetic 36-product catalogue (`scripts/seed_local.py`, development only), then runs the API on :8000 (CORS allows `localhost`/`127.0.0.1` on :3000 and :3001, because Next moves to 3001 when 3000 is busy) and the storefront with the assistant enabled (`NEXT_PUBLIC_ASSISTANT_ENABLED=1`).

### Try the WhatsApp automation locally (no WhatsApp account)

Everything WhatsApp is off by default. To see it working on your machine, add `WHATSAPP_LOCAL=1` to the one-command store. It starts Redis, the WhatsApp consumer and a **fake bridge** (`apps/whatsapp-bridge/dev/fake-bridge.mjs`) that stands in for WhatsApp; nothing reaches a real number. Docker, Node 22 and `npm ci` in `apps/frontend` are needed.

```bash
cd apps/backend && . .venv/bin/activate
WHATSAPP_LOCAL=1 ADMIN_ACCOUNT_PASSWORD='choose-a-long-passphrase' bash scripts/dev_local.sh
# if 55432 / 3000 are taken or you already have an `elegance-local-db` container you want to keep:
#   LOCAL_DB_CONTAINER=elegance-wa-demo-db LOCAL_DB_PORT=56432 LOCAL_FRONTEND_PORT=3010
```

Then, with the storefront on `http://localhost:3000` (or your `LOCAL_FRONTEND_PORT`):

1. **Pair.** Sign in at `/admin/login` (`owner@elegance.local`), open **WhatsApp**, press **Connect WhatsApp**. A QR appears and the fake bridge "scans" it after about six seconds: the card turns to *Connected as +923001234567*.
2. **Make an enquiry.** On the storefront add something in stock to the cart and press *Send cart on WhatsApp* (this issues the `ES-XXXXXX` reference; the wa.me tab can be closed). The reference also shows under **Enquiries**.
3. **Be the customer.** Open `http://127.0.0.1:3600/sim`. Paste the cart message (or just `Ref: ES-XXXXXX`) and send: the bot replies with the order summary and asks for Name, City and Address. Reply `Name: ...`, `City: ...`, `Address: ...` lines to see the details saved.
4. **Be the shop.** Type in the *Shop phone* box: the enquiry becomes `contacted` and the bot stays silent in that chat for 12 hours. On **Enquiries** press *Show WhatsApp chat* to see the timeline and the *Send "order confirmed"* / *"dispatched"* buttons.
5. **Other things to try.** A message with no reference (appears under *Unlinked chats* with a manual link), `red shawl under 4000` (catalogue assistant: real products, prices and links, no LLM), a voice note (the "audio" is the text you type, the fake ASR returns it), a price or stock change in the catalogue before step 3 (the bot states the change and confirms nothing).
6. **Look at the plumbing.** `python scripts/whatsapp_monitor.py` (metrics) and `python scripts/whatsapp_monitor.py --check` (alerts) work against the local Redis and database.

Ctrl-C stops the API, storefront, consumer and fake bridge; the database and Redis containers keep their data (`docker stop elegance-local-redis <your-db-container>` to stop them). To try the **real** bridge on a throwaway number instead, run `node src/main.mjs` in `apps/whatsapp-bridge` with the same Redis and token, in place of the fake one (see `OPERATIONS.md`).

#### Real voice notes on the real bridge (optional)

The fake bridge fakes transcription. With the real bridge, a voice note needs a real **self-hosted** speech-to-text server; without one the bot replies "I could not read that voice note, please type" instead of staying silent. Example with the open-source Speaches (faster-whisper) image, run by you:

```bash
docker run -d --name elegance-local-asr -p 127.0.0.1:8001:8000 -v elegance-asr-cache:/home/ubuntu/.cache/huggingface/hub ghcr.io/speaches-ai/speaches:latest-cpu
curl -X POST localhost:8001/v1/models/Systran/faster-whisper-small      # downloads the model once (about 500 MB)
```

Then start the bridge with `WHATSAPP_VOICE_ENABLED=true` and the consumer with `WHATSAPP_VOICE_ENABLED=true WHATSAPP_ASR_URL=http://127.0.0.1:8001/v1/audio/transcriptions WHATSAPP_ASR_MODEL=Systran/faster-whisper-small WHATSAPP_ASR_PRIVACY=self_hosted` (the privacy class is your declaration that audio stays on your machine). Voice notes are used for browsing only: a negated ("not red") or two-price request asks the customer to repeat it.

#### Photos: "find similar products" (optional, self-hosted)

A customer's photo is held in the bridge's memory for a few minutes, embedded by a **local CLIP model** (`clip-ViT-B-32`, 512 dimensions) and matched against your catalogue's image vectors in PostgreSQL (pgvector); the closest in-stock products come back with prices and links. The photo is never stored and never leaves your machine. It needs about 1.5 GB of free RAM, so do not run it next to heavy containers.

```bash
pip install -r requirements-local-e5.txt pillow          # CPU torch first, see that file
# fetch the CLIP model yourself once (the code never downloads weights), e.g. with huggingface-cli to a directory, then pin it:
python -m embeddings.providers.local_e5 /path/to/clip-ViT-B-32      # prints the revision digest
export IMAGE_MATCH_MODEL_PATH=/path/to/clip-ViT-B-32 IMAGE_MATCH_MODEL_REVISION=<digest>
alembic upgrade head                                               # migration 0021
python scripts/image_embedding_backfill.py                         # embeds catalogue images (https, allowlisted hosts only); resumable
```

Then start the bridge with `WHATSAPP_IMAGE_ENABLED=true` and the consumer with `WHATSAPP_IMAGE_ENABLED=true IMAGE_MATCH_MODEL_PATH=... IMAGE_MATCH_MODEL_REVISION=...`. `IMAGE_MATCH_MIN_SIMILARITY` (default 0.8; on the seeded catalogue a phone-style copy of a product scored 0.92-0.97, other products 0.64-0.73 and a flat unrelated colour 0.76, so keep it above about 0.8 and re-tune on real photos) and `IMAGE_MATCH_MAX_RESULTS` (3) tune it. The seeded local catalogue uses random stock photos, so matches there prove the wiring only; judge quality on your real product images.

### Semantic search, assistant wording, voice and customer sign-in (all optional)

- **Semantic search.** `pip install -r requirements-local-e5.txt` (CPU torch first, see the file), `python scripts/fetch_e5_model.py`, then `dev_local.sh` embeds the catalogue and `/v1/search` and the assistant rank with `intfloat/multilingual-e5-base` (keyword search stays the fallback). Choice and eval numbers: `docs/qa/local-e5-evaluation-manifest.md` on branch `ai/local-e5-v2-evidence` (recall@10 0.954; Roman Urdu 0.892 on that small, easy set). A larger set (`evals/roman_urdu_retrieval_eval.py`, 362 labelled English / Roman Urdu / Urdu queries, synthetic and unreviewed) puts raw E5 at 0.57 recall@10 on Roman Urdu, keyword search at 0.78, and the real pipeline (query parser, then colour filter, then E5) at 0.94. Sets written after tuning started score 0.94 and 0.89; the first time the weak cases (no product word, misspellings) were scored on queries not yet seen, the pipeline got 0.70, so expect 0.7-0.9 on real traffic, not 0.94. Off-topic queries (no shopping word) keep semantic neighbours only within `SEMANTIC_MAX_DISTANCE` (default 0.18); 0% of the off-topic probes returned products. Misspelt product, fabric and season words are corrected as search terms only; a misspelt colour is never turned into a filter.
- **LLM wording.** `ASSISTANT_LLM=true` plus `LLM_CHAIN_DEFAULT` (for example `groq/...`, `gemini/...`, `ollama/qwen2.5`) and that provider's key. The model only writes the reply text; products, prices and cart suggestions still come from the database and the action kernel. Any failure falls back to fixed sentences. Outside `ENVIRONMENT=development` the assistant sends customer text only to `LLM_PRODUCTION_CHAIN` after the use-case provider gate; training-enabled providers require the complete independently verified control record, while free tiers remain refused. In development the free `LLM_CHAIN_DEFAULT` is allowed so you can try real models.
- **Voice.** The Speak button uses the browser's speech recognition (Chrome sends audio to its speech service) and only fills the message box. Spoken queries pass the voice bridge: uncertain or negated speech asks the customer to repeat. Urdu-script speech is not parsed yet, so use English or Roman Urdu wording.
- **Assistant UI.** The storefront shows a "Shopping concierge" panel (launcher at the bottom right, full-screen on mobile; `NEXT_PUBLIC_ASSISTANT_ENABLED=1`; hidden on `/admin` and `/cart`). Answers come from the real backend stream; each product card shows its picture, colour and price, links to the product, and has an "Add to cart" that asks first ("Yes, add") and is checked on the server again before the cart changes. The design comes from the `feat/elegance-assistant-ui-ai-sdk-clean` preview, rebuilt on this project's validated stream (no AI SDK dependency).
- **Memory in the assistant.** For a signed-in customer who opted in, saved `favourite_colour` and `budget_max_pkr` only re-order results the assistant already found (never filter), and it says so ("Using your saved preference ..."). A colour named in the query wins. The assistant saves nothing itself: only an explicit "remember ..." / "yaad rakho ..." produces a Save card, and the memory API still applies consent, validation and audit. Saved values enter an LLM prompt only if every model in the personal chain clears the use-case gate; training-enabled models require `LLM_PROVIDER_CONTROL_RECORDS` and the memory consent gate.
- **Customer sign-in and memory.** Create a Google OAuth web client, set `NEXT_PUBLIC_GOOGLE_CLIENT_ID` and the five `CUSTOMER_AUTH_*` values in `apps/backend/.env.example`; `/account` then offers sign-in and leads to `/memory`.

## Local AI platform services (optional)

PostgreSQL 17 + pgvector, Redis and the arq worker run from `compose.ai.yaml` for local development only (internal network, no published ports; the production stack is `compose.yaml`).

```bash
cp .env.ai.example .env.ai      # replace placeholders with `openssl rand -hex 32`
docker compose --env-file .env.ai -f compose.ai.yaml up -d --wait
docker compose --env-file .env.ai -f compose.ai.yaml run --rm migrate            # alembic upgrade head
docker compose --env-file .env.ai -f compose.ai.yaml --profile worker up -d worker
```

To run the API, worker or Alembic **on your host** against that database, add the loopback-only override and use `127.0.0.1:5433`:

```bash
docker compose --env-file .env.ai -f compose.ai.yaml -f compose.ai.host.yaml up -d --wait postgres
cd apps/backend && export DATABASE_URL=postgresql+asyncpg://elegance_app:<POSTGRES_APP_PASSWORD>@127.0.0.1:5433/elegance_shawls
alembic upgrade head && uvicorn main:app --port 8000
python -m ingestion.worker      # long-running ingestion worker (separate process)
```

Backend integration tests (real PostgreSQL and Redis through Testcontainers; skipped cleanly without Docker) and the evaluation runner:

```bash
cd apps/backend && pytest -q -m integration      # default `pytest -q` stays container-free
python evals/run_evals.py                        # from the repo root; recorded responses, no LLM quota
```

## Health and readiness

### Frontend
- `/api/health`
- `/api/ready`

### Backend
- `/health/`: liveness, dependency-free.
- `/ready/`: 503 when PostgreSQL (the database for the catalogue, staged products and ingestion jobs) is down; `{"status": "not_ready", "database": "unavailable"}`. It also reports `redis` and `worker` as `disabled`, `connected`/`alive` or `unavailable`/`not_seen`; those never fail readiness because the catalogue works without them. Startup fails fast if `DATABASE_URL` is unset.

Use these endpoints for deployment checks, uptime probes, and alerting.

## Docker-based deployment

A compose-based deployment path is included in `compose.yaml`.

### Required runtime values
The compose stack expects these values:
- `SITE_URL`
- `API_URL`
- `WHATSAPP_NUMBER`
- `ADMIN_API_KEY` (still required by `compose.yaml`; it is only the legacy fallback)
- `POSTGRES_ADMIN_PASSWORD`, `POSTGRES_APP_PASSWORD`, `POSTGRES_BACKUP_PASSWORD` (see `.env.example`; the backend gets `DATABASE_URL` from them)

### Typical flow
```bash
docker compose build --pull
docker compose up -d
```

The compose file:
- runs PostgreSQL on an internal network with no published port (least-privilege application and backup roles)
- builds the backend from `apps/backend` and the frontend from `apps/frontend`
- publishes host ports only on the Caddy proxy
- ships a one-shot `migrate` service (`alembic upgrade head`) that is never started by `up`; running it is a deliberate, approved step (`DEPLOYMENT.md`, "Database migrations")

For a real production rollout, read `DEPLOYMENT.md` and `OPERATIONS.md` first.

## CI

GitHub Actions CI runs on pull requests and on pushes to `main`, `staging` and `staging-integration`.

Current pipeline covers:
- frontend install, lint, typecheck, build, and tests
- backend dependency install, tests, and Python compile checks
- Playwright E2E execution when present
- backend and frontend container builds

CI definition:
- `.github/workflows/ci.yml`

## Security notes

- Never commit `.env` files or real credentials
- Admins sign in with individual accounts (scrypt password hashes, opaque server-side sessions, roles `viewer`/`editor`/`owner`, durable audit log). Create the first owner with `python scripts/admin_accounts.py bootstrap-owner --email you@example.com` from `apps/backend` after `alembic upgrade head` (see `DEPLOYMENT.md`)
- `ADMIN_API_KEY` is a legacy, expiring fallback: treat it as a production secret, rotate it if exposed, and retire it by leaving it and `ADMIN_LEGACY_KEY_EXPIRES_AT` empty once accounts exist
- Keep PostgreSQL private (internal network, no published port) and use the least-privilege application role
- Restrict `ALLOWED_ORIGINS` to exact HTTPS origins
- Do not place credentials in screenshots, logs, tickets, or browser-delivered code

## Production operations

For launch and maintenance, use the dedicated docs instead of relying only on this README:
- `DEPLOYMENT.md` — environment and rollout requirements
- `OPERATIONS.md` — monitoring, backups, incidents, and key rotation
- `LAUNCH_RUNBOOK.md` — launch gates and customer/admin acceptance checks


## Limits

- No online payment and no order confirmation on the site; ordering is by WhatsApp.
- Search has no relevance ranking yet; results are newest first.
- The WhatsApp bridge uses Baileys, an unofficial WhatsApp Web client, not the WhatsApp Business API.
- Hosted LLM providers, production deployment and release sign-off are still blocked on review (see `docs/m4-contract.md`).
- No license file. Add one before reusing or redistributing the code.

## Project layout

```text
apps/
  frontend/          Next.js storefront and admin UI (src/app, src/lib, e2e/)
  backend/           FastAPI API: routes/, repositories/, catalog/ (search), ingestion/,
                     assistant/, whatsapp/, workers/, security/, migrations/, tests/
  whatsapp-bridge/   Node.js Baileys bridge to Redis
compose.yaml         Production-style stack: PostgreSQL, backend, frontend, Caddy
compose.ai.yaml      Local PostgreSQL + pgvector, Redis, worker
evals/               Search and assistant evaluation runners
docs/                Architecture (ELEGANCE_AI_COMMERCE_ARCHITECTURE.md), release workflow, QA
plans/               Roadmap
DEPLOYMENT.md, OPERATIONS.md, LAUNCH_RUNBOOK.md
```

## What this project shows

- Full-stack web development: Next.js, React, TypeScript, FastAPI, PostgreSQL, REST API design.
- Security work: role-based access control, session handling, audit logging, CSP, rate limiting, SSRF protection.
- Search and applied AI: multilingual query parsing, vector search with pgvector, grounded LLM use, evaluation sets.
- Backend engineering: async SQLAlchemy, Alembic migrations, Redis Streams, background workers.
- Testing and DevOps: unit, integration (Testcontainers) and end-to-end (Playwright) tests, Docker Compose, CI with dependency audits, staged release branches.

## Author

Muhammad Hamza Khan, Full-Stack AI Engineer, Lahore, Pakistan · [Portfolio](https://muhammadhamzakhan.vercel.app/) · [LinkedIn](https://www.linkedin.com/in/muhammadhamzakhan/) · [GitHub](https://github.com/Muhammad-Hamza-Khan-03)
