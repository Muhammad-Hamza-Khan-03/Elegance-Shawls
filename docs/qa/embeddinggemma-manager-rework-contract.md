# Engineering-manager rework contract: local EmbeddingGemma 2 QA FAIL

Status: **REWORK_IN_PROGRESS**  
Owner: **backend-developer**  
Controller: **engineering-manager**  
Artifact: `/home/hamza/GitHub-Repositories/Elegance-Shawls/.claude/worktrees/local-ai-search-integration`  
Baseline: `bca4c03d26565f905bafd656bc2c53e49b0f5fba`  
Scope: existing uncommitted EmbeddingGemma 2 staging candidate only. Preserve all existing worktree changes. No main/VPS/deploy/merge/push/shared DB.

## Idempotent rework rule

This contract is the single bounded rework record. Re-running the manager loop must reconcile this file and the same three checks; it must not create a second worktree, broaden scope, reset/discard files, or claim release readiness. The implementation owner may modify only the failing-test isolation/contract assertions listed below and must preserve the production search architecture and EmbeddingGemma model/revision/dimension contract.

## Exact findings routed to implementation owner

1. **`tests/test_local_semantic_search.py::test_refused_outside_local_environments[staging]`**
   - Class: **implementation-test** (stale E5 assertion; production code intentionally treats `staging` as an explicit local rehearsal environment).
   - Required bounded action: reconcile the assertion with the documented local-environment allowlist; keep production/unknown environments refused. Do not weaken the EmbeddingGemma gate.

2. **`tests/test_postgres_layer.py::test_ready_reports_postgres_as_the_database_and_optional_services_as_disabled`**
   - Class: **repo-environment** (test inherits configured-but-unavailable Redis from the checkout environment while asserting the unconfigured optional-service contract).
   - Required bounded action: isolate the test by explicitly disabling optional Redis/worker configuration. PostgreSQL readiness semantics remain unchanged; no Redis/PostgreSQL service may be provisioned.

3. **`tests/test_repositories_static.py::test_a_stale_env_file_with_retired_mongo_keys_does_not_break_settings`**
   - Class: **implementation-test** (test is not isolated from the process-level `ADMIN_API_KEY`; Pydantic settings precedence is being observed rather than the temporary env-file fixture).
   - Required bounded action: remove the ambient process key for this test before constructing settings from the stale env file. Keep `extra="ignore"` and retired Mongo-key rejection intact; do not alter database architecture.

## Acceptance gates

- The exact three regression tests pass, plus focused Gemma and hybrid regression suites.
- Relevant backend regression suite is rerun; any unrelated failure is recorded, not masked.
- `compileall` remains green.
- `/health` may pass without dependencies. `/ready` and DB-backed `/v1/search/hybrid` require PostgreSQL evidence. If Docker and local PostgreSQL remain unavailable, readiness and DB-backed hybrid acceptance are **BLOCKED**, never PASS.
- Fresh read-only QA must inspect this exact worktree after rework, rerun the exact three tests and relevant focused checks, and attempt readiness/hybrid only through a disposable isolated PostgreSQL path if one is already available. No shared database, deployment, release flag, merge, push, or issue closure.

## Current evidence / blocker

QA previously recorded Docker unavailable (`unix:///home/hamza/.docker/desktop/docker.sock`), Docker service masked/inactive, and no local PostgreSQL binaries. The existing unrelated uvicorn on port 18080 is preserved. `release_ready` remains false.
