# Local multilingual-e5 evaluation manifest (redacted)

Evidence for one local, offline run of the synthetic embedding gate. It is not independent QA, not semantic-quality sign-off, and changes no release flag (`release_ready` stays false in the report).

| Item | Value |
|---|---|
| Model | `intfloat/multilingual-e5-base` (the only name `local_e5` accepts) |
| Snapshot path pattern | `<hf-cache>/models--intfloat--multilingual-e5-base/snapshots/<upstream-commit>` (the directory passed as `--local-model-path`) |
| Model revision (sha256 tree digest) | `3d11724217c5941fba4a83d1ec0b9baa8dacb07fb7985c56b987188324d0107d` |
| Dimension | 768 |
| Runtime | CPU only, `local_files_only`, `HF_HUB_OFFLINE=1`, outbound sockets blocked while loading and encoding, no hosted fallback |
| Provider allowlist | `local_e5` is selected by `--provider local_e5`; any other model name, dimension or revision is refused |

The revision is a digest of the files on the evaluation machine (`python -m embeddings.providers.local_e5 <model dir>`), recomputed on every load. It is not an upstream Hugging Face commit hash; the upstream source of the weights is not recorded here.

## Command shape

All `EMBEDDING_EVAL_*_API_KEY` variables and app/database configuration must be unset (the runner refuses otherwise):

```
env -u EMBEDDING_EVAL_GEMINI_API_KEY -u EMBEDDING_EVAL_GROQ_API_KEY EMBEDDING_EVAL_LIVE=1 \
  python evals/run_embedding_eval.py --synthetic-only --live --no-fallback \
  --provider local_e5 --model intfloat/multilingual-e5-base \
  --local-model-path <snapshot dir> --local-model-revision 3d11724217c5941fba4a83d1ec0b9baa8dacb07fb7985c56b987188324d0107d \
  --batch-size 16 --timeout 20 --max-input-chars 256 --repeats 3 --max-requests 32 --report <path outside the repo>
```

The `--repeats 3` value is read from the report (`reproducibility.repeats`); the other flag values follow the template and are not recorded in the report.

## v2 report (kept outside the repo)

- Path: `/tmp/embedding-eval-local-e5-v2-20261030.json`
- sha256: `912f721fe47511993721308c96b3d361b60ca50d92ebe42df0f86845e3a0d0fa`
- Recorded: outcome `passed`, mode `live`, 96 records, 53 queries, 27 requests, top-10 Jaccard 1.0 over 3 repeats, no errors, `release_ready: false`, `release_flags_changed: false`, fallback not used.
- Fixture sha256 in the report: `a8511afd90b58e0bb82d4c15de5081ab20de92268c0449138f9610fbf054bdac`.

## Not reproducible from this tree

The committed fixture (`evals/datasets/embedding_synthetic.jsonl`) and v1 thresholds (`evals/embedding_thresholds.yaml`) hash to `c5382437d5bad1ee823b9286fe163e4bc69b11162bdcbdb152ba4b283ab78b96` with 64 queries. The v2 report was produced against a different fixture (above) that is not in this tree, so running the command above here gives a v1 result, not the v2 report. The v2 fixture (and whatever thresholds accompany it; not checked here) must be committed before this report can be reproduced. The v1 thresholds in this tree are unchanged.
