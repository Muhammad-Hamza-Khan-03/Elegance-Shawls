"""Evaluation runner. Usage (from the repo root):

  python evals/run_evals.py                  # recorded responses, no network or LLM quota
  python evals/run_evals.py --release-ready  # also fail while any suite is "not evaluated"
  python evals/run_evals.py --json out.json

Statuses: pass | fail | not_evaluated. A missing or empty dataset is "not evaluated", and so is a
suite whose recorded responses are not genuine model output (provenance other than "model", for
example the reference-copy "fixture" rows): the metrics still run as a harness check and can fail,
but they never count as evidence. "Not evaluated" does not fail an ordinary pull request, but it
always blocks AI release readiness (--release-ready).
Exit codes: 0 ok, 1 an enabled (--features) suite failed, 4 --baseline drift, 2 usage/live mode unavailable, 3 not release-ready.
"""
import argparse
import hashlib
import json
import math
import os
import sys
from pathlib import Path

import yaml

HERE = Path(__file__).resolve().parent


def load_jsonl(path: Path) -> list[dict]:
    if not path.is_file():
        return []
    return [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]


def validate_metadata(examples: list[dict]) -> list[str]:
    """Reject rows whose provenance or split is unknown instead of guessing."""
    errors = []
    for row in examples:
        if row.get("provenance") not in {"synthetic", "human_reviewed"}:
            errors.append(f"{row.get('id', '<unknown>')}: invalid provenance")
        if row.get("split") not in {"train", "dev", "held_out", "test"}:
            errors.append(f"{row.get('id', '<unknown>')}: invalid split")
    return errors


def wilson_interval(successes: int, n: int, z: float = 1.96) -> list[float | None]:
    if not n:
        return [None, None]
    p = successes / n
    denominator = 1 + z * z / n
    centre = (p + z * z / (2 * n)) / denominator
    margin = z * math.sqrt((p * (1 - p) + z * z / (4 * n)) / n) / denominator
    return [round(max(0.0, centre - margin), 4), round(min(1.0, centre + margin), 4)]


def _cohort(example: dict) -> str:
    return example.get("cohort") or example.get("lang") or "all"


def heldout_vocabulary_overlap(examples: list[dict], vocabulary: set[str]) -> list[str]:
    """Return held-out ids containing generator vocabulary terms."""
    overlaps = []
    for row in examples:
        if row.get("split") == "held_out":
            tokens = set(row.get("query", "").lower().split())
            if tokens & {term.lower() for term in vocabulary}:
                overlaps.append(row["id"])
    return overlaps


def _norm(filters: dict) -> dict:
    return {k: sorted(v) if isinstance(v, list) else v for k, v in filters.items() if v not in (None, [], "")}


def _pairs(filters: dict) -> set[tuple[str, str]]:
    out = set()
    for key, value in _norm(filters).items():
        for item in value if isinstance(value, list) else [value]:
            out.add((key, json.dumps(item)))
    return out


def filter_parsing_metrics(examples: list[dict], responses: dict[str, dict]) -> dict[str, float]:
    exact = tp = predicted = expected_total = 0
    for example in examples:
        expected, got = example["expected"], responses.get(example["id"], {})
        exact += _norm(expected) == _norm(got)
        e, g = _pairs(expected), _pairs(got)
        tp, predicted, expected_total = tp + len(e & g), predicted + len(g), expected_total + len(e)
    return {
        "exact_match": exact / len(examples),
        # With nothing to predict (or nothing predicted) the vacuous value is 1.0, never a crash.
        "constraint_precision": tp / predicted if predicted else 1.0,
        "constraint_recall": tp / expected_total if expected_total else 1.0,
    }


def filter_parsing_cohorts(examples: list[dict], responses: dict[str, dict]) -> dict[str, dict]:
    cohorts = {}
    for cohort in sorted({_cohort(example) for example in examples}):
        rows = [example for example in examples if _cohort(example) == cohort]
        metrics = filter_parsing_metrics(rows, responses)
        exact = sum(_norm(row["expected"]) == _norm(responses.get(row["id"], {})) for row in rows)
        cohorts[cohort] = {
            "n": len(rows),
            "low_n": len(rows) < 30,
            "metrics": metrics,
            "uncertainty": {name: wilson_interval(exact if name == "exact_match" else round(value * len(rows)), len(rows))
                            for name, value in metrics.items()},
        }
    return cohorts


SCORERS = {"filter_parsing": filter_parsing_metrics}


def _check(metrics: dict[str, float], limits: dict) -> list[str]:
    failures = []
    for name, limit in limits.items():
        value = metrics.get(name)
        if value is None:
            failures.append(f"{name}: not produced")
        elif "min" in limit and value < limit["min"]:
            failures.append(f"{name}={value:.3f} < min {limit['min']}")
        elif "max" in limit and value > limit["max"]:
            failures.append(f"{name}={value:.3f} > max {limit['max']}")
    return failures


def evaluate(root: Path, thresholds: dict) -> list[dict]:
    results = []
    for name, suite in thresholds["suites"].items():
        examples = load_jsonl(root / suite["dataset"])
        if not examples:
            results.append({"suite": name, "status": "not_evaluated", "examples": 0, "metrics": {}, "failures": []})
            continue
        metadata_errors = validate_metadata(examples)
        if metadata_errors:
            results.append({"suite": name, "status": "not_evaluated", "examples": len(examples), "metrics": {},
                            "failures": metadata_errors[:3]})
            continue
        if name not in SCORERS:
            results.append({"suite": name, "status": "not_evaluated", "examples": len(examples), "metrics": {},
                            "failures": ["no scorer implemented for this suite"]})
            continue
        recorded = load_jsonl(root / "recorded" / f"{name}.jsonl")
        responses = {r["id"]: r["response"] for r in recorded}
        metrics = SCORERS[name](examples, responses)
        failures = _check(metrics, suite["metrics"])
        genuine = bool(recorded) and all(r.get("provenance") == "model" for r in recorded)
        status = "fail" if failures else "pass" if genuine else "not_evaluated"
        if status == "not_evaluated":
            failures = ["recorded responses are fixtures, not model output (harness check only)"]
        results.append({"suite": name, "status": status, "examples": len(examples),
                        "metrics": metrics, "cohorts": filter_parsing_cohorts(examples, responses),
                        "failures": failures})
    return results


def enabled_features(value: str | None) -> set[str]:
    raw = value if value is not None else os.environ.get("AI_EVAL_FEATURES", "")
    return {item.strip() for item in raw.split(",") if item.strip()}


def stable_report(root: Path, results: list[dict]) -> str:
    """Byte-stable report: sorted keys plus SHA-256 of every input file, so drift in data or scoring is visible."""
    inputs = sorted(p for d in ("datasets", "recorded") for p in (root / d).glob("*.jsonl"))
    digests = {f"{p.parent.name}/{p.name}": hashlib.sha256(p.read_bytes()).hexdigest() for p in inputs}
    return json.dumps({"inputs": digests, "suites": results}, indent=2, sort_keys=True) + "\n"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", type=Path, default=HERE)
    parser.add_argument("--thresholds", type=Path)
    parser.add_argument("--mode", choices=["recorded", "live"], default="recorded")
    parser.add_argument("--release-ready", action="store_true")
    parser.add_argument("--features", help="comma-separated AI features enabled for this release")
    parser.add_argument("--json", type=Path)
    parser.add_argument("--baseline", type=Path, help="committed deterministic report to compare against (exit 4 on drift)")
    parser.add_argument("--write-baseline", action="store_true", help="rewrite --baseline from this run")
    args = parser.parse_args(argv)
    if args.write_baseline and not args.baseline:
        parser.error("--write-baseline requires --baseline")
    if args.mode == "live":
        print("live mode is not available yet: no parser prompt exists. Pull requests use recorded responses.")
        return 2
    thresholds = yaml.safe_load((args.thresholds or args.root / "thresholds.yaml").read_text(encoding="utf-8"))
    results = evaluate(args.root, thresholds)
    for r in results:
        detail = ", ".join(f"{k}={v:.3f}" for k, v in r["metrics"].items()) or "-"
        print(f"{r['suite']:<22} {r['status'].upper():<14} n={r['examples']:<4} {detail}")
        for failure in r["failures"]:
            print(f"    - {failure}")
    not_evaluated = [r["suite"] for r in results if r["status"] == "not_evaluated"]
    failed = [r["suite"] for r in results if r["status"] == "fail"]
    feature_set = enabled_features(args.features)
    required_suites = {suite for feature in feature_set for suite in thresholds.get("features", {}).get(feature, [])}
    gated_not_evaluated = [suite for suite in not_evaluated if suite in required_suites]
    gated_failed = [suite for suite in failed if suite in required_suites]
    release_ready = not gated_failed and not gated_not_evaluated
    print(f"\nrelease_ready={str(release_ready).lower()}"
          + (f" (not evaluated: {', '.join(gated_not_evaluated)})" if gated_not_evaluated else ""))
    if args.json:
        args.json.write_text(json.dumps({"release_ready": release_ready, "features": sorted(feature_set), "suites": results}, indent=2), encoding="utf-8")
    # Only enabled (gated) failures block; disabled or unmapped suites are reported but never fail the run.
    if gated_failed:
        return 1
    if args.json or args.baseline:
        stable = stable_report(args.root, results)
        if args.write_baseline:
            args.baseline.write_text(stable, encoding="utf-8")
        elif args.baseline and args.baseline.read_text(encoding="utf-8") != stable:
            print(f"baseline mismatch: {args.baseline} differs from this run; review and rerun with --write-baseline")
            return 4
    return 3 if args.release_ready and gated_not_evaluated else 0


if __name__ == "__main__":
    sys.exit(main())
