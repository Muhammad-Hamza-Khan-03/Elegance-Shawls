import json
import logging

from fastapi import FastAPI
from fastapi.testclient import TestClient

from observability.error_reporting import NoopErrorReporter, report_error, set_error_reporter
from observability.request_log import RequestLogMiddleware


class RecordingReporter:
    def __init__(self):
        self.records = []

    def report(self, record):
        self.records.append(record)


def test_backend_unhandled_exception_reports_scrubbed_request_context():
    reporter = RecordingReporter()
    set_error_reporter(reporter)
    app = FastAPI()
    app.add_middleware(RequestLogMiddleware)

    @app.get("/products/{slug}")
    async def product(slug: str):
        raise RuntimeError("failed for customer@example.com with token secret-token-value")

    try:
        with TestClient(app, raise_server_exceptions=False) as client:
            response = client.get(
                "/products/private-slug?token=private-query",
                headers={"X-Request-ID": "request-12345678", "Cookie": "session=private-cookie"},
            )
        assert response.status_code == 500
        assert len(reporter.records) == 1
        record = reporter.records[0]
        assert record == {
            "request_id": "request-12345678",
            "route_template": "/products/{slug}",
            "status": 500,
            "release_sha": "unknown",
            "exception_type": "RuntimeError",
            "message": "failed for [redacted] with token [redacted]",
        }
        assert "private-query" not in json.dumps(record)
        assert "private-cookie" not in json.dumps(record)
    finally:
        set_error_reporter(NoopErrorReporter())


def test_default_backend_reporter_is_noop(caplog):
    caplog.set_level(logging.ERROR)
    NoopErrorReporter().report({"message": "private"})
    assert not caplog.records


def test_report_error_drops_sensitive_context_and_scrubs_nested_safe_values():
    reporter = RecordingReporter()
    set_error_reporter(reporter)
    try:
        report_error(
            RuntimeError("failed for customer@example.com"),
            request_id="request-12345678",
            headers="Authorization: Bearer private-token",
            body="private-body",
            cookie="private-cookie",
            metadata={"note": "contact customer@example.com", "payload": "private-payload"},
        )
        assert reporter.records == [{
            "request_id": "request-12345678",
            "metadata": {"note": "contact [redacted]"},
            "exception_type": "RuntimeError",
            "message": "failed for [redacted]",
        }]
    finally:
        set_error_reporter(NoopErrorReporter())