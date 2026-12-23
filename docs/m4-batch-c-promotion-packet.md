# M4 Batch C promotion packet — provider-training policy revision

**Task ID:** `t_m4c_provider_training_policy_relaxation`
**Idempotency key:** `m4c-provider-training-policy-relaxation/v1`
**Target branch:** `staging-integration`
**State:** `BLOCKED_PENDING_EVIDENCE_AND_APPROVALS`
**`release_ready`:** `false`
**Production memory:** disabled

## Scope

This packet records Hamza's explicit policy decision: training-enabled providers may serve production assistant calls, customer memory and extraction when the complete disclosure/consent, retention/deletion, residency/security, terms, data-classification, opt-out/deletion, audit, rollback/disable and independent-QA record exists. It is a policy/config gate change, not provider rollout.

No provider is selected. No credentials, spend, live provider calls, customer data, deployment, `main` change, production-memory activation or release flag change is authorized.

## Gate matrix

| Gate | Required evidence | Current status |
|---|---|---|
| Policy declaration | Exact provider policy is `no_training`, `self_hosted`, or `may_train`; unknown/opt-out/conflict denies | **PASS for code contract; no provider declared** |
| Disclosure/consent | User-facing disclosure and explicit confirmation where applicable; memory opt-in remains required | **PARTIAL — contract/test only; copy and owner approval pending** |
| Retention/deletion | Provider/account plus app/log/queue/cache/backup schedule, deletion/opt-out/tombstone evidence | **BLOCKED — no provider selected** |
| Residency/security/terms | Exact account/endpoint/model terms, regions, subprocessors/operators, access, encryption, incident controls | **BLOCKED — no provider selected** |
| Data classification | Requested path is exactly `assistant`, `customer_memory`, or `extraction`; minimization recorded | **PASS for fail-closed code boundary** |
| Audit evidence | Dated owner/evidence record and reproducible verification | **BLOCKED — candidate evidence absent** |
| Rollback/disable | Default-off flag, kill switch, queue rejection/drain, safe PostgreSQL path and runbook owner | **PASS for existing disabled boundary; rehearsal pending** |
| Independent QA | One read-only QA review of exact immutable candidate | **PENDING for this policy revision** |
| Activation approval | Separate written approval naming exact environment/provider/model/flag/owner/window | **BLOCKED** |

## Verification contract

The focused tests must prove:

- `may_train` denies without a complete control record or disclosure confirmation;
- missing, malformed, conflicting, free-tier and wrong-classification records deny;
- a complete record permits only the requested classification;
- `no_training`/`self_hosted` behavior remains compatible;
- gateway personal chains apply the same policy before any call;
- defaults remain disabled and no live call or database write is performed.

The packet is idempotent: re-applying it updates this task/key and never creates a second task or changes production state.

## QA handoff

Independent QA must use the exact PR head, inspect only the scoped files, run the focused policy/gateway tests, run the disposable structural disclosure/control probe, verify `MEMORY_EXTRACTION_ENABLED=false` and `release_ready=false`, and report a terminal `QA VERDICT: PASS|FAIL|PARTIAL`. QA must not choose a provider, add credentials, call a provider, deploy, activate memory or set `release_ready`.
