# Fresh read-only re-QA record: EmbeddingGemma 2 staging candidate

Artifact inspected: `/home/hamza/GitHub-Repositories/Elegance-Shawls/.claude/worktrees/local-ai-search-integration`  
Re-QA mode: read-only verification after manager-controlled bounded rework. No service provisioning, database writes, deployment, merge, push, or release flag changes.

## Results

- Exact three regression findings: **7 passed** (the E5 refusal test is parameterized over five refused environments; staging is no longer asserted as refused).
- EmbeddingGemma-focused: **12 passed, 1 skipped** (real pinned model test skipped because model/dependency availability gate; injected/offline behavior passed).
- Hybrid unit regression: **13 passed**.
- Broader focused regression: **47 passed**.
- Backend suite: **801 passed, 1 skipped, 391 deselected**.
- `python -m compileall -q .`: **passed** from `apps/backend`.
- Integration marker: **1 passed, 390 skipped**; no disposable PostgreSQL was available.

## Runtime/database criterion

Read-only probes of the preserved unrelated service on port 18080 returned:

- `/health/`: HTTP 200, `{"status":"ok"}`
- `/ready/`: HTTP 503, `{"status":"not_ready","database":"unavailable"}`
- `/v1/search/hybrid`: HTTP 500 (`Internal Server Error`) because DB-backed acceptance cannot run without PostgreSQL.

Docker CLI is installed but the daemon is unavailable at `unix:///home/hamza/.docker/desktop/docker.sock`; `postgres`, `pg_ctl`, and `psql` are absent. The DB readiness and DB-backed hybrid criteria are therefore **BLOCKED**, not PASS. No database was provisioned or touched.

`release_ready` remains false. Existing implementation worktree changes remain uncommitted and preserved.
