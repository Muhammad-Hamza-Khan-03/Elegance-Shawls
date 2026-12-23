import logging
import secrets
from collections import defaultdict, deque
from time import monotonic, time

from fastapi import Request
from starlette.responses import JSONResponse

from configuration.config import settings
from database.redis_client import get_redis

logger = logging.getLogger("elegance.rate_limit")
_WINDOW_SECONDS = 60.0
_REDIS_RETRY_AFTER_FAILURE_SECONDS = 10.0
_PUBLIC_WRITE_PREFIXES = ("/v1/assistant", "/v1/me/")


def _is_internal(request: Request) -> bool:
    """Public reads from the storefront server; admin routes are always limited."""
    token = settings.internal_api_token
    provided = request.headers.get("x-internal-api-token", "")
    return bool(token and provided) and secrets.compare_digest(provided, token)


class RateLimitMiddleware:
    """Redis-backed fixed-window limiter shared across replicas.

    When Redis is not configured or is down it falls back to a per-instance sliding window,
    so the API keeps working (and keeps limiting) without Redis.
    """

    def __init__(self, app):
        self.app = app
        self.requests: dict[str, deque[float]] = defaultdict(deque)
        self._redis_down_until = 0.0
        self._next_sweep = monotonic() + _WINDOW_SECONDS

    async def _hit_redis(self, key: str, limit: int) -> bool | None:
        """True = allowed, False = limited, None = Redis unavailable (use the fallback)."""
        client = get_redis()
        if client is None or monotonic() < self._redis_down_until:
            return None
        window_key = f"ratelimit:{key}:{int(time() // 60)}"
        try:
            await client.set(window_key, 0, ex=60, nx=True)   # TTL set with the key: a crash cannot leave a counter that never expires
            count = await client.incr(window_key)
        except Exception:
            self._redis_down_until = monotonic() + _REDIS_RETRY_AFTER_FAILURE_SECONDS
            logger.warning("Redis rate limiter unavailable; using the in-process fallback")
            return None
        return count <= limit

    def _sweep(self, now: float) -> None:
        """Drop keys with no request in the last window, so distinct clients cannot grow memory without bound."""
        self._next_sweep = now + _WINDOW_SECONDS
        for key in [k for k, b in self.requests.items() if not b or b[-1] <= now - _WINDOW_SECONDS]:
            del self.requests[key]

    def _hit_local(self, key: str, limit: int) -> bool:
        now = monotonic()
        if now >= self._next_sweep:
            self._sweep(now)
        if key not in self.requests and len(self.requests) >= settings.local_rate_limit_max_keys:
            oldest_key = min(self.requests, key=lambda candidate: self.requests[candidate][-1])
            del self.requests[oldest_key]
        bucket = self.requests[key]
        while bucket and bucket[0] <= now - 60:
            bucket.popleft()
        if len(bucket) >= limit:
            return False
        bucket.append(now)
        return True

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        request = Request(scope)
        client = request.client.host if request.client else "unknown"
        # Event batches are anonymous POSTs with their own, tighter limit (never exempted).
        # /v1/enquiries is the same kind of anonymous write, in its own bucket so tracking cannot starve a handoff.
        # Customer sign-in/out is anonymous-reachable too and gets its own, tighter bucket (never exempted, never shared with admin).
        bucket = ("enquiries" if request.url.path.startswith("/v1/enquiries") else "events" if request.url.path.startswith("/v1/events")
                  else "customer_auth" if request.url.path.startswith("/v1/customer/auth") else None)
        is_events = bucket is not None
        is_search = request.url.path.startswith("/v1/search")  # anonymous read-only search (GET, POST, /hybrid): public limit
        # Admin paths always use the strict bucket, as do other writes, except anonymous assistant/memory POSTs, which
        # would otherwise drain the bucket an administrator signs in with from the same address.
        is_admin = not is_events and not is_search and (
            request.url.path.startswith(("/products/admin", "/v1/admin"))
            or (request.method != "GET" and not request.url.path.startswith(_PUBLIC_WRITE_PREFIXES))
        )
        limit = (
            settings.customer_auth_rate_limit_per_minute
            if bucket == "customer_auth"
            else settings.events_rate_limit_per_minute
            if is_events
            else settings.admin_rate_limit_per_minute
            if is_admin
            else settings.public_rate_limit_per_minute
        )
        if not is_admin and not is_events and _is_internal(request):
            await self.app(scope, receive, send)
            return
        key = f"{client}:{bucket or ('admin' if is_admin else 'public')}"
        allowed = await self._hit_redis(key, limit)
        if allowed is None:
            allowed = self._hit_local(key, limit)
        if not allowed:
            response = JSONResponse(
                status_code=429,
                content={"detail": "Rate limit exceeded"},
                headers={"Retry-After": "60"},
            )
            await response(scope, receive, send)
            return
        await self.app(scope, receive, send)
