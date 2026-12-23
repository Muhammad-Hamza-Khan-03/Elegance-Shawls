# M2 Integrated Promotion / Readiness Packet

**Verdict: PARTIAL — local M2 code/integration QA passed; release promotion is not approved.**

## Exact scope

- QA worktree: `/home/hamza/qa-m2-integrated-44c0d1374e6d478658b10121bb4c8d40c24a3850`
- Accepted tip: `44c0d1374e6d478658b10121bb4c8d40c24a3850`
- Parent: `d7ebaefa67901132a05aaf32c1ac374227ff3dcd`
- Tip commit scope: M2-S5 enrichment contract/eval files (`semantic/enrichment.py`, `tests/test_enrichment.py`, `evals/enrichment_eval.py`, synthetic fixture + SHA sidecar).
- M2 integrated ancestry exercised: S1 representation/evaluator, S2 pgvector persistence/backfill/freshness, S3 hybrid retrieval/fusion, S4 parser, S5 enrichment.
- Canonical checkout was not changed, pushed, merged, deployed, or connected to live providers/customer data.

## Evidence run

### Backend / M2 focused

- `python -m pytest -q tests/test_enrichment.py tests/test_query_parser.py tests/test_embedding_backfill.py` — **79 passed**.
- `python -m pytest -q tests/test_semantic_contract.py tests/test_hybrid_ranking.py tests/test_pagination.py tests/test_embedding_backfill.py tests/test_query_parser.py tests/test_enrichment.py` — **145 passed**.
- `python -m pytest -q -m integration tests/integration/test_repo_embeddings.py tests/integration/test_repo_hybrid.py tests/integration/test_api_search.py` — **12 passed**, 2 deprecation warnings from testcontainers.
- `python -m pytest -q` — **700 passed, 382 deselected**.
- `python -m pytest -q -m integration` — **382 passed, 700 deselected**, 8 deprecation warnings from testcontainers/arq.
- `PYTHONPYCACHEPREFIX=/tmp/qa-m2-pycache python -m compileall -q apps/backend` — **pass**.
- `git diff --check` before packet creation — **pass**.

The integration run exercised real disposable PostgreSQL/pgvector and Redis through Testcontainers. It did not use customer data or live providers.

### Frontend

From `apps/frontend`, after `npm ci --ignore-scripts` in the isolated worktree:

- `npm test` — **23 files / 245 tests passed**.
- `npm run lint` — **pass**.
- `npm run typecheck` — **pass**.
- `npm run build` — **pass**; Next.js 16.4.3 production build completed and generated 27 routes.
- `npm run test:e2e` — **14 passed** across Chromium and mobile Chromium. Browser/server warnings were non-fatal: React development `eval()` CSP warning and remote placeholder SVG optimization warnings.
- `npm audit --audit-level=high` — **0 vulnerabilities**.

### Evaluation / fixtures / flags

- `python evals/enrichment_eval.py --release-ready` — exit **0**, `PASS`, 8 cases, field accuracy **1.0**, unsupported-photo leaks **0**, provenance gaps **0**, output privacy leaks **0**, checksum matched:
  - dataset SHA-256: `0a44687863ba76c6ced8c67c572b2d6b4138b43501479869bce46aee4212ae86`
- `python evals/semantic_eval.py --release-ready` — exit **3**, expected **NOT_EVALUATED**, recall@3 **1.0**, because cases are not human-reviewed and provider is test-only fake; `release_ready=false`.
  - fixture SHA-256: `a27e3ceb36eece21386bd0e3bc3716d4e6ab3790fe578f4d294e6aeadb3d6209`
- `python evals/run_evals.py --release-ready` — exit **3**, expected global `release_ready=false`: `filter_parsing` is fixture-backed/not model output; `variant_constraints`, `retrieval`, `grounding`, and `action_safety` have no datasets and are `NOT_EVALUATED`.
- Independent fixture scan: enrichment and semantic IDs are synthetic; enrichment cases are all `reviewed=true`; enrichment sidecar matches. The enrichment raw input intentionally includes synthetic email/phone/URL strings to exercise privacy stripping; no such values appeared in evaluator outputs and the evaluator reported zero output privacy leaks.
- Release flag source behavior was independently confirmed: any failed suite or `NOT_EVALUATED` suite prevents global release readiness; `--release-ready` returns code 3 for the semantic/global gates.

### Tooling / static coverage

- `pip-audit -r requirements.txt` — **no known vulnerabilities**.
- `ruff` — **NOT_EVALUATED**: command unavailable in the QA environment.
- `mypy` — **NOT_EVALUATED**: command unavailable in the QA environment. Prior slice context also recorded these as unavailable; no installation or manifest changes were made.

## Locally proven

- Representation/privacy contract and synthetic-only evaluator boundaries, including no raw private input leakage in enrichment outputs.
- pgvector migration/repository persistence, deterministic fake backfill, same-revision stale-hash exclusion, retry/worker behavior covered by the repository/integration suites.
- Hybrid lexical/semantic fusion, overflow-safe weight normalization, hard variant/visibility/freshness filters, lexical fallback, and cursor/pagination behavior covered by focused + disposable integration tests.
- Natural-language parser normalization, controlled vocabulary, English/Roman Urdu/Urdu parsing, contradictory/ambiguous input review, provenance, and hard-filter handoff.
- Enrichment provenance, photo no-guessing for material/fabric, bounded input/privacy handling, explicit human approval boundary, deterministic repeatability, and synthetic enrichment gate.
- Backend full suite, backend integration suite, frontend unit tests, lint, typecheck, production build, frontend E2E, compileall, and high-severity dependency audits.

## NOT_EVALUATED / blockers

1. **Semantic retrieval release evidence:** synthetic fixture is not human-reviewed and uses a test-only fake embedding provider. Mechanical recall is not a human/provider quality claim.
2. **Global AI release gate:** several suites are empty or fixture-backed; `release_ready=false` by design.
3. **Live provider compatibility and cost/latency:** prohibited for this QA; no live model, embedding, enrichment provider, staging API, hosted database, or customer data was touched.
4. **Staging/production readiness:** no hosted SHA/environment/DB isolation, deployment health, provider credentials, queue capacity, alerting, or operational canary was evaluated.
5. **Ruff and mypy:** unavailable locally; static coverage is incomplete for those tools.

## Release decision

**Do not promote or activate M2 semantic/enrichment release flags from this packet.** The code and disposable local integration evidence are strong, but strict release readiness remains **PARTIAL** because semantic and global evaluation gates are `NOT_EVALUATED`, and staging/provider evidence is absent by explicit boundary.

Enrichment's synthetic gate itself is mechanically PASS, but that does not override the semantic/global release blockers or prove live provider behavior.

## Rollback / next steps

1. Before any staging action, obtain human/domain review of the semantic retrieval fixture and run a reviewed, non-test-provider evaluation with pinned model/fixture provenance. Populate missing global suites or explicitly approve their deferred gate policy.
2. Install/run the repository-pinned Ruff and mypy tooling in a disposable QA environment, without changing the candidate tree, and rerun their checks.
3. Provision an isolated staging tuple (exact frontend/backend SHA, staging-only database and credentials, provider configuration) and run a bounded provider canary. Never reuse production credentials/data.
4. If the candidate must be withdrawn, the prior accepted local baseline is the parent SHA `d7ebaefa67901132a05aaf32c1ac374227ff3dcd`. A provider operator may redeploy that exact SHA only through the approved deployment process, then verify `/health/` and `/ready/` against the resulting deployment. No rollback was executed by QA.
5. Local reproduction of the baseline without changing canonical checkout: `git worktree add --detach /tmp/elegance-m2-parent d7ebaefa67901132a05aaf32c1ac374227ff3dcd`.

## Integrity / side effects

- No implementation files were modified by QA.
- The only intentional worktree artifact created is this packet under `qa-artifacts/`; ignored dependency/build/test caches may exist in the isolated worktree.
- Canonical checkout `/home/hamza/worktrees/elegance-m2-s5-claude` remained untouched.
- No push, merge, deploy, provider mutation, live model call, or customer-data access occurred.
