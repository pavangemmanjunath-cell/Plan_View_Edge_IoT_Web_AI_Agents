"""Limits, staff key and security headers."""
from __future__ import annotations
import hmac, time
from collections import deque
from fastapi import HTTPException, Request


class Window:
    """At most `limit` calls in `seconds` for each name. Kept in memory, so a restart clears it."""
    def __init__(self, limit: int, seconds: int, names: int = 20_000):
        self.limit, self.seconds, self.names, self.seen = limit, seconds, names, {}

    def allow(self, name: str) -> bool:
        now, q = time.monotonic(), self.seen.pop(name, None) or deque()
        while q and q[0] <= now - self.seconds: q.popleft()
        ok = len(q) < self.limit
        if ok: q.append(now)
        self.seen[name] = q  # last used goes to the end
        while len(self.seen) > self.names: del self.seen[next(iter(self.seen))]
        return ok


def visitor(request) -> str:
    """The visitor's address. A sender can fake the forwarded header, so the limit for the whole day is the one that protects the money."""
    if request.app.state.settings.public:
        first = request.headers.get("x-forwarded-for", "").split(",")[0].strip()
        if first: return first[:64]
    return request.client.host if request.client else "unknown"


def staff(request: Request):
    """Locally everything is open. In public mode a change to shared data needs the X-Staff-Key header."""
    s = request.app.state.settings
    if not s.public: return
    if not s.staff_key or not hmac.compare_digest(request.headers.get("x-staff-key", "").encode(), s.staff_key.encode()):
        raise HTTPException(403, "Only staff can change this on the public site.")


class BodyLimit:
    """Refuses a request body over the limit, also when the sender does not state its size."""
    def __init__(self, app, limit: int = 400_000): self.app, self.limit = app, limit

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["method"] in ("GET", "HEAD", "OPTIONS"): return await self.app(scope, receive, send)
        parts, size = [], 0
        while True:
            m = await receive()
            if m["type"] == "http.disconnect": return
            parts.append(m); size += len(m.get("body", b""))
            if size > self.limit:
                await send({"type": "http.response.start", "status": 413, "headers": [(b"content-type", b"text/plain; charset=utf-8")]})
                return await send({"type": "http.response.body", "body": b"This request is too large. Start a new chat and try again."})
            if not m.get("more_body"): break
        async def replay(): return parts.pop(0) if parts else await receive()
        await self.app(scope, replay, send)


HEADERS = {"X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "X-Frame-Options": "DENY", "Cache-Control": "no-store"}
class Headers:
    def __init__(self, app): self.app = app

    async def __call__(self, scope, receive, send):
        async def out(m):
            if m["type"] == "http.response.start": m["headers"] = [*m.get("headers", []), *((k.lower().encode(), v.encode()) for k, v in HEADERS.items())]
            await send(m)
        await self.app(scope, receive, out if scope["type"] == "http" else send)
