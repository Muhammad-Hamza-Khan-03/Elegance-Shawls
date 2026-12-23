import json

import pytest

from configuration.config import settings
from ingestion.refresh import enabled_sources
from ingestion.sources import SourceConfigError, configured_sources, get_source

LIST = [
    {"id": "a", "name": "A", "domain": "A.example.", "authorized": True, "allowed_hosts": ["www.a.example"],
     "image_hosts": ["cdn.shopify.com"]},
    {"id": "b", "domain": "b.example", "authorized": "true"},  # a string is not an authorization
]


def use(monkeypatch, value):
    monkeypatch.setattr(settings, "ingestion_sources", value if isinstance(value, str) else json.dumps(value))


def test_legacy_single_source_when_list_empty(monkeypatch):
    use(monkeypatch, "")
    monkeypatch.setattr(settings, "ingestion_source_domain", "shop.example")
    assert [s.id for s in configured_sources()] == [settings.ingestion_source_id]


def test_list_parsed_and_default_is_first(monkeypatch):
    use(monkeypatch, LIST)
    assert [s.id for s in configured_sources()] == ["a", "b"]
    a = get_source()
    assert a.id == "a" and a.policy.domain == "a.example" and a.policy.hosts == {"a.example", "www.a.example"}
    assert get_source("b").name == "b.example" and get_source("nope") is None


def test_only_json_true_authorizes(monkeypatch):
    use(monkeypatch, LIST)
    assert [s[0] for s in enabled_sources()] == ["a"]


@pytest.mark.parametrize("bad", ["not json", "[]", '[{"id":"x"}]', json.dumps([LIST[0], LIST[0]])])
def test_bad_config_rejected(monkeypatch, bad):
    use(monkeypatch, bad)
    with pytest.raises(SourceConfigError):
        configured_sources()
