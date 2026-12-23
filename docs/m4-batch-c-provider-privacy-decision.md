# M4 Batch C provider-training policy decision (reconciled)

**Task ID:** `t_m4c_provider_training_policy_relaxation`
**Parent:** `t_m4c_production_memory_privacy_gate`
**Idempotency key:** `m4c-provider-training-policy-relaxation/v1`
**Target:** `staging-integration`
**Decision state:** `POLICY_RELAXED_CONTROLS_REQUIRED`
**Provider selection:** none

This record supersedes only the prior M4 rule that required a paid no-training or self-hosted provider. It does **not** select a provider, approve spend, add credentials, make a live call, activate memory, deploy, touch `main`, or set `release_ready`.

## Hamza's approved policy

A training-enabled (`may_train`) provider is permissible for production assistant calls, customer memory, and extraction only when the applicable user-facing disclosure/consent and control evidence is complete. No-training and self-hosted providers remain permissible under the existing explicit declarations.

The exact control record is provider/account/endpoint/model-specific and must contain all of:

- explicit disclosure language and consent confirmation where applicable;
- retention schedule and deletion behavior for prompts, outputs, logs, queues, caches, backups and legal-hold exceptions;
- residency, subprocessors/operators, access, encryption and incident/security controls;
- exact provider/account/endpoint/model terms recorded and dated;
- data classification (`assistant`, `customer_memory`, or `extraction`) and minimization boundary;
- auditable opt-out, deletion and tombstone behavior;
- rollback/disable switch and queued-work rejection behavior;
- audit evidence with owner, timestamp and reproducible verification;
- exactly one independent QA review of the immutable candidate.

Missing, unknown, malformed, conflicting, free-tier, or unverified entries deny. Disclosure confirmation is required for a training-enabled path; customer memory additionally requires explicit memory consent.

## Implementation contract

`apps/backend/memory/policy.py` is the deterministic gate. `may_train` is accepted only when `LLM_PROVIDER_TRAINING_POLICIES` declares it and `LLM_PROVIDER_POLICY_CONTROLS` contains the complete record for the provider and requested data classification. `apps/backend/llm/gateway.py` applies the same gate to personal assistant chains. Defaults remain fail-closed.

The JSON control record is operator-owned evidence, not a provider choice. Example shape (illustrative only; no provider is named or approved):

```json
{
  "provider-name": {
    "disclosure": true, "consent": true, "retention": true, "deletion": true,
    "residency": true, "security": true, "terms": true, "opt_out": true,
    "audit": true, "rollback": true, "independent_qa": true,
    "data_classification": ["assistant", "customer_memory", "extraction"]
  }
}
```

## Reconciliation and remaining gates

The prior provider decision and promotion packet on the release-candidate line remain the historical source evidence; this integration-tier record carries the approved policy delta forward without rewriting historical QA. Production memory remains disabled (`MEMORY_EXTRACTION_ENABLED=false`). The deterministic and integration evidence in the release packet is not model-backed provider evidence and is not relabeled as such.

Still required before any provider evaluation or activation:

1. Hamza or product names an exact candidate for evaluation only.
2. Privacy/security records and independently checks the exact account/model terms, retention/deletion, residency and security boundary.
3. Engineering records data classification, disclosure/consent copy, opt-out/deletion evidence and rollback/disable rehearsal.
4. Model-backed synthetic evaluation is non-empty, reproducible and human-reviewed.
5. One independent QA owner reviews the immutable packet and returns `QA VERDICT: PASS|FAIL|PARTIAL`.
6. Separate written activation approval names environment, exact provider/model, flag change, rollback owner and monitoring window.

Until then: no provider selection, credentials, spend, live call, customer data, production activation, deployment, `main` change, or `release_ready=true`.
