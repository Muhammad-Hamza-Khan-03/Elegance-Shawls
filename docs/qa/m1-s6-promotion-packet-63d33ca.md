# M1-S6 pre-promotion verification packet

**Verdict: PARTIAL — local integrated QA PASS; staging promotion BLOCKED.**

## Scope and immutability

- Reviewed exact accepted tip: `63d33cacbec8b7d237f81be4cd62a403e5ce1789`.
- Parent: `fe59764e916960b3c760f4ca38a0d712f89bf463`.
- Exact accepted-tip scope: one file, `docs/ELEGANCE_AI_COMMERCE_ARCHITECTURE.md` (`git diff-tree --no-commit-id --name-status -r parent tip` => `M` only). It is the documentation correction recording M1-S5 backup/restore as built but not activated.
- QA checkout: detached fresh worktree at `/home/hamza/qa-m1-s6-63d33ca`; canonical dirty checkout was not modified.
- No push, merge, deploy, provider write, production-data access, credential read/exposure, or WhatsApp send was performed.
- The M1 chain from server search through backup correction is ancestrally continuous. The chain range (`69b7b37^..63d33ca`) is 93 tracked paths; the accepted tip itself is docs-only. The chain's functional areas are represented by the repository paths below and were tested from the accepted tree.

## Evidence run

### Backend focused contract checks

Command:

```text
pytest -q tests/test_product_selection.py tests/test_colour_vocabulary.py tests/test_admin_security.py tests/test_backup.py tests/test_product_contract.py tests/test_pagination.py tests/test_operability.py
```

Result: **180 passed** in 19.13s.

### Backend full unit/non-integration suite

Command: `pytest -q` from `apps/backend`.

Result: **587 passed, 376 deselected** in 26.80s. Deselection is the repository's integration marker split, not a failure.

### Backend integrated local QA ladder

Command:

```text
pytest -q -m integration tests/integration/test_api_search.py tests/integration/test_api_variant_filters.py tests/integration/test_admin_accounts.py tests/integration/test_admin_migration.py tests/integration/test_api_enquiries.py tests/integration/test_backup_restore.py
```

Result: **53 passed** in 33.26s, using disposable Testcontainers PostgreSQL/Redis resources.

This proves locally:

- Catalogue pagination/search traverses more than 100 disposable records without gaps or duplicates.
- Same-variant hard constraints and variant filters work, including controlled colour vocabulary behavior.
- Individual admin accounts, roles/sessions, account administration, audit behavior and migration coverage pass.
- Enquiry references and no-sensitive-snapshot behavior pass at the backend boundary.
- Backup/restore integration coverage passes with disposable PostgreSQL resources.

Dedicated backup evidence command:

```text
pytest -q -m integration tests/integration/test_backup_restore.py -vv
```

Result: **3 passed**: backup role contract, application-role refusal, and encrypted backup restore into a disposable instance with evidence. Two Testcontainers deprecation warnings only.

### Frontend regression/build ladder

From `apps/frontend`:

- `npm ci --no-audit --no-fund`: completed; 415 packages added.
- `npm test`: **23 files / 245 tests passed** in 1.25s.
- `npm run lint`: passed.
- `npm run typecheck`: passed.
- `npm run build`: passed; Next.js generated 27 static pages/routes successfully.
- `npm run test:e2e`: **14 passed** in 26.0s across Chromium and mobile Chromium.

The E2E evidence includes storefront browse/search/filter, admin shell/session/navigation, cart persistence, and the enquiry-first WhatsApp handoff. The WhatsApp origin was intercepted at `https://wa.me/**`; the test asserted the enquiry request happened first and the encoded message contained the returned reference. No external WhatsApp request was sent.

Warnings recorded, non-blocking for this local verdict: Vitest config-loader warning; Next development CSP/eval notices; placeholder-image SVG optimization warnings; Next `metadataBase` warning during build; Testcontainers deprecation warnings.

## Staging/hosted blockers (not proven locally)

Promotion is **blocked**, not because the local code ladder failed, but because hosted state is not release-ready:

1. Read-only Render audit context reports the API's current live SHA is stale and newer deploys failed. A local pass cannot promote that stale live service.
2. Staging key inventory is missing `ADMIN_API_KEY` and `ALLOWED_ORIGINS` by name. Do not infer values or repair provider settings in this QA task.
3. Legacy Mongo configuration keys were observed in provider state; current code is PostgreSQL-only. Provider cleanup/reconciliation must be performed by the owner through the approved change path.
4. The staging database is Free and expires **2026-11-29**; durability/expiry must be resolved before promotion.
5. M1-S5 backup is intentionally **not activated**: no approved off-server destination, no scheduled backup, no alerting, no production backup, and no real off-server restore drill. Local disposable restore evidence is not production backup evidence.
6. Live provider/frontend-to-backend acceptance, hosted admin account bootstrap, and staging cleanup were not claimed from local tests.

## Required provider configuration key names (names only; no values)

Backend/staging application:

- `DATABASE_URL`
- `ALLOWED_ORIGINS`
- `ENVIRONMENT`
- `ADMIN_API_KEY`
- `ADMIN_LEGACY_KEY_EXPIRES_AT`
- `SESSION_SIGNING_KEY`
- `REDIS_URL`
- `INGESTION_SOURCE_ID`
- `INGESTION_SOURCE_NAME`
- `INGESTION_SOURCE_DOMAIN`
- `INGESTION_SOURCE_AUTHORIZED`
- `INGESTION_IMAGE_HOSTS`
- `INGESTION_ALLOWED_HOSTS`

Frontend/staging deployment:

- `NEXT_PUBLIC_API_URL`
- `NEXT_PUBLIC_WHATSAPP_NUMBER`
- `NEXT_PUBLIC_SITE_URL`

Compose/provider release metadata where applicable:

- `APP_VERSION`
- `SITE_URL`
- `API_URL`
- `INTERNAL_API_TOKEN`
- `WHATSAPP_NUMBER`

Backup activation (owner approval required; not activated by this QA):

- `BACKUP_DATABASE_URL`
- `BACKUP_ENCRYPTION_PASSPHRASE`
- `BACKUP_ENCRYPTION_PASSPHRASE_FILE`
- `BACKUP_STORE_DIR`
- `BACKUP_PREFIX`
- `BACKUP_KEEP_DAILY`
- `BACKUP_KEEP_WEEKLY`
- `BACKUP_MAX_AGE_HOURS`
- `BACKUP_WORK_DIR`
- `RESTORE_DRILL_DATABASE_URL`
- `BACKUP_S3_ENDPOINT`
- `BACKUP_S3_BUCKET`
- `BACKUP_S3_PREFIX`
- `BACKUP_S3_REGION`
- `BACKUP_S3_ACCESS_KEY_ID`
- `BACKUP_S3_SECRET_ACCESS_KEY`

No values are included in this packet.

## Exact rollback steps

Rollback is to an **existing immutable image/version**, not to a newly built or unreviewed commit:

1. Identify the prior known-good application version/commit and confirm the corresponding local images exist: `elegance-backend:<version>` and `elegance-frontend:<version>`.
2. From the deployment repository root, run:

```text
deploy/rollback.sh <previous-version>
```

3. The script refuses if either image is unavailable, sources `.env`, replaces only backend/frontend with `docker compose up -d --no-build --no-deps`, leaves PostgreSQL/proxy/certificates untouched, and probes all four endpoints until healthy:
   - `$SITE_URL/api/health`
   - `$SITE_URL/api/ready`
   - `$API_URL/health/`
   - `$API_URL/ready/`
4. Require the script's `now serving <version>; all readiness probes pass` result. Persist `APP_VERSION=<previous-version>` in the deployment secret/config store so restarts remain rolled back.
5. If readiness does not recover, stop retrying blindly, preserve logs/evidence, and roll to another already-known-good immutable version or invoke the incident owner. Do not restore data unless using a separately verified backup and an approved destructive-recovery procedure.

No rollback was executed during this QA run.

## Next bounded action

Owner/operator should first reconcile the staging Render service to the reviewed SHA and required key inventory (names above), remove/retire legacy Mongo configuration without exposing values, and establish an isolated non-expiring staging database decision. Then run the approved staging acceptance ladder with disposable fixtures, followed by the separately approved backup activation/off-server restore drill. Until those provider-side gates are evidenced, retain **PARTIAL / staging-blocked** and do not promote.
