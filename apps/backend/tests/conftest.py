import os
import sys
from pathlib import Path

import pytest

BACKEND_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_ROOT))


@pytest.fixture(autouse=True)
def isolate_optional_runtime_configuration(monkeypatch):
    """Keep the default suite independent of a developer's local .env.

    Local embedding and Redis are opt-in runtime features. Tests that exercise
    either feature must enable or inject it explicitly; no test should inherit
    those settings from the process environment or a cached client.
    """
    from configuration.config import settings
    from llm import gateway
    from security import rate_limit

    for name, value in (
        ("embedding_enabled", False),
        ("embedding_provider", ""),
        ("local_semantic_search_enabled", False),
        ("local_e5_model_path", ""),
        ("local_e5_model_revision", ""),
        ("local_gemma_model_path", ""),
        ("local_gemma_model_revision", ""),
        ("redis_url", ""),
    ):
        monkeypatch.setattr(settings, name, value)

    # Prevent a cached client created from .env from leaking shared state into
    # tests; feature-specific tests replace these call sites with fakes.
    monkeypatch.setattr(gateway, "get_redis", lambda: None)
    monkeypatch.setattr(rate_limit, "get_redis", lambda: None)
