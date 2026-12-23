# Offline evaluation contract

The repository's evaluation data is an engineering signal, not evidence of customer accuracy. Every dataset row declares `provenance` (`synthetic` or `human_reviewed`) and a `split` (`train`, `dev`, `held_out`, or `test`). The current filter-parsing set is synthetic and held out; no row is human-reviewed and no real customer query data exists.

`python evals/run_evals.py --json evals-report.json` runs the deterministic recorded-response harness without network or model calls. Reports include cohort size, Wilson 95% intervals, and `low_n: true` for cohorts smaller than 30. Use `--features query_parser --release-ready` (or `AI_EVAL_FEATURES=query_parser`) when a release actually enables that feature. With no enabled features, disabled experiments do not block storefront release readiness.

## Data quality and review workflow

Before adding a human-reviewed row, privacy-scrub the enquiry, assign an independent reviewer, label the expected constraints using the review rubric, and record reviewer identity and review date in the secured intake log (not in public dataset text). A second reviewer resolves disagreements; report agreement before promoting the cohort to `human_reviewed`. Never relabel synthetic or AI-authored rows as reviewed.

Real customer-query collection is pending genuine traffic and privacy approval. Until then, reports must continue to say that real-data evidence is unavailable rather than fabricating a cohort.

Held-out phrasing must be checked against the generator vocabulary before a dataset is accepted. Regenerate the offline JSON report after any dataset or scorer change and review the committed diff; live providers and hosted measurements are out of scope for CI.

Planned suites such as retrieval, grounding, and action safety are intentionally absent from `thresholds.yaml` until each has a committed deterministic dataset and runner. This avoids a permanently red gate built from missing files.

## Reproducibility baseline

`evals/baseline_report.json` is the committed deterministic report (sorted keys, SHA-256 of every dataset and recorded file, per-suite metrics and cohorts). CI runs `python evals/run_evals.py --baseline evals/baseline_report.json`, which exits 4 if anything drifts. After an intentional dataset or scorer change, regenerate it with `--baseline evals/baseline_report.json --write-baseline` and review the diff.

## Exit codes and scope

Only suites mapped to an enabled feature (`--features` / `AI_EVAL_FEATURES`) can fail the run (exit 1) or block `--release-ready` (exit 3). Disabled or unmapped failing suites are printed but do not change the exit code. Offline runner tests live in `apps/backend/tests/test_evals_runner.py` and run as a named CI step.

## Cohorts

`synonym_heldout` is a small, clearly synthetic held-out cohort of colour synonyms (for example "chocolate", "crimson") reported separately from the language cohorts. It is not customer data, and its recorded responses are fixtures, so it counts only as a harness check.

## Known limitation: retrieval

No retrieval runner or dataset exists yet, so retrieval quality is not evaluated or gated anywhere in CI. Do not read a green eval job as retrieval evidence.
