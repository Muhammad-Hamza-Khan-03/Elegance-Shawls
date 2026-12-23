"""Pluggable, privacy-safe application error reporting with a no-op default."""
from collections.abc import Mapping
from typing import Protocol

from observability.tracing import scrub_text


class ErrorReporter(Protocol):
    def report(self, record: dict[str, object]) -> None: ...


class NoopErrorReporter:
    def report(self, record: dict[str, object]) -> None:
        return None


_reporter: ErrorReporter = NoopErrorReporter()
_SENSITIVE_CONTEXT_PARTS = (
    "authorization", "api_key", "body", "content", "cookie", "header",
    "password", "payload", "prompt", "query", "secret", "token",
)
_SAFE_CONTEXT_KEYS = {"request_id", "route_template", "release_sha", "trace_id", "span_id", "status"}


def _is_sensitive_context_key(name: object) -> bool:
    lowered = str(name).lower()
    return any(part in lowered for part in _SENSITIVE_CONTEXT_PARTS)


def _scrub_context(value: object) -> object:
    """Keep only non-sensitive context and scrub strings recursively."""
    if isinstance(value, Mapping):
        return {
            key: _scrub_context(item)
            for key, item in value.items()
            if not _is_sensitive_context_key(key)
        }
    if isinstance(value, (list, tuple, set)):
        return [_scrub_context(item) for item in value]
    if isinstance(value, str):
        return scrub_text(value)
    return value


def set_error_reporter(reporter: ErrorReporter) -> None:
    global _reporter
    _reporter = reporter


def report_error(exception: BaseException, **context: object) -> None:
    record = {
        key: value if key in _SAFE_CONTEXT_KEYS else _scrub_context(value)
        for key, value in context.items()
        if not _is_sensitive_context_key(key)
    }
    record.update({"exception_type": type(exception).__name__, "message": scrub_text(str(exception))})
    _reporter.report(record)