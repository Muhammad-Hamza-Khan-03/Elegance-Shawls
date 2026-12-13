"""Configured ingestion sources.

``INGESTION_SOURCES`` (a JSON list) defines every source. When it is empty the legacy single-source
``INGESTION_SOURCE_*`` settings define exactly one, so existing deployments keep working unchanged.
"""
import json
from dataclasses import dataclass

from configuration.config import settings
from ingestion.safe_fetch import SourcePolicy, _host_set


@dataclass(frozen=True)
class Source:
    id: str
    name: str
    policy: SourcePolicy


class SourceConfigError(ValueError):
    pass


def configured_sources() -> list[Source]:
    raw = settings.ingestion_sources.strip()
    if not raw:
        policy = SourcePolicy.from_settings()
        return [Source(settings.ingestion_source_id, settings.ingestion_source_name or policy.domain, policy)]
    try:
        entries = json.loads(raw)
    except ValueError as exc:
        raise SourceConfigError("INGESTION_SOURCES is not valid JSON") from exc
    if not isinstance(entries, list) or not entries:
        raise SourceConfigError("INGESTION_SOURCES must be a non-empty JSON list")
    sources: list[Source] = []
    for e in entries:
        if not isinstance(e, dict) or not str(e.get("id", "")).strip() or not str(e.get("domain", "")).strip():
            raise SourceConfigError("Each INGESTION_SOURCES entry needs an id and a domain")
        domain = str(e["domain"]).strip().lower().rstrip(".")
        sources.append(Source(
            id=str(e["id"]).strip(),
            name=str(e.get("name") or domain),
            policy=SourcePolicy(
                domain=domain,
                authorized=e.get("authorized") is True,  # only a real JSON true; "true" or 1 do not authorize
                image_hosts=_host_set(",".join(e.get("image_hosts", []))),
                extra_hosts=_host_set(",".join(e.get("allowed_hosts", []))),
            ),
        ))
    if len({s.id for s in sources}) != len(sources):
        raise SourceConfigError("INGESTION_SOURCES ids must be unique")
    return sources


def get_source(source_id: str | None = None) -> Source | None:
    """The source with this id, or the first (default) source when no id is given."""
    sources = configured_sources()
    if source_id is None:
        return sources[0]
    return next((s for s in sources if s.id == source_id), None)
