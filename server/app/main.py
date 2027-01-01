"""EqualView API. Start both sites and this server with start.bat (Windows) or: npm start

The websites work without this server. It adds three things: the AI gateway (ai.py), the same planning model in Python
for other systems to call, and the staff functions. API pages: http://127.0.0.1:8000/docs
"""
from __future__ import annotations
import asyncio
from contextlib import asynccontextmanager
from typing import Literal
import httpx
from fastapi import Depends, FastAPI, HTTPException, Request, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import PlainTextResponse
from pydantic import BaseModel, Field, field_validator
from . import ai
from .agents import Council
from .dispatch import decide
from .edge import EdgeNode
from .engine import DEFAULTS, fit, free_seconds, simulate, staff
from .guard import BodyLimit, Headers, Window, staff as staff_only, visitor
from .ledger import ITEMS, Ledger
from .settings import Settings


@asynccontextmanager
async def life(app):
    async with httpx.AsyncClient(timeout=httpx.Timeout(90, connect=10), follow_redirects=False) as client:
        app.state.ai_client = client
        yield


settings = Settings()
app = FastAPI(title="EqualView", version="1.0.0", lifespan=life, description="Planning model and AI gateway for places that draw big crowds. A simulation, not a safety-certified control system.")
app.state.settings = settings
app.state.ai_visitor, app.state.ai_day = Window(settings.ai_per_visitor, 3600), Window(settings.ai_per_day, 86400)
app.state.calls, app.state.heavy = Window(240, 60), Window(6, 60)
app.include_router(ai.router)
council, nodes = Council(), {}
ledger = Ledger(settings.db)  # set EQUALVIEW_DB to a file to keep sales after a restart
only_staff = [Depends(staff_only)]


@app.middleware("http")
async def not_too_often(request: Request, call_next):
    if request.method != "OPTIONS" and request.url.path != "/api/health" and not request.app.state.calls.allow(visitor(request)):
        return PlainTextResponse("Too many requests. Please wait a minute.", 429)
    return await call_next(request)

# The last one added runs first.
app.add_middleware(BodyLimit)
app.add_middleware(CORSMiddleware, allow_origins=settings.origins, allow_methods=["GET", "POST"], allow_headers=["Content-Type", "X-Staff-Key"], max_age=600)
app.add_middleware(Headers)


class Plan(BaseModel):
    people: int = Field(100_000, ge=1_000, le=500_000)
    levels: int = Field(2, ge=1, le=6)
    gates: int = Field(10, ge=2, le=60)
    seats: int = Field(4, ge=4, le=6)
    booked: bool = True
    bonus: bool = True
    mix: list[float] = Field(default_factory=lambda: list(DEFAULTS["mix"]), min_length=4, max_length=4)

    @field_validator("mix")
    @classmethod
    def adds_up(cls, v):
        if min(v) < 0 or abs(sum(v) - 1) > 1e-6: raise ValueError("ticket shares must be positive and add up to 1")
        return v


class Event(BaseModel):
    event: Literal["surge", "unwell", "screen", "fault", "ceremony", "offline", "stand", "accounts"]
    params: Plan = Plan()
    info: dict = {}


class Decision(BaseModel):
    ticket: int
    role: str
    yes: bool


class Check(BaseModel):
    pod: int
    scores: dict[str, float | None]


class Line(BaseModel):
    item: str
    qty: int = Field(ge=1, le=100_000)

    @field_validator("item")
    @classmethod
    def known(cls, v):
        if v not in ITEMS: raise ValueError("unknown item")
        return v


class Sale(BaseModel):
    order: str = Field(pattern=r"^[A-Za-z0-9-]{1,24}$")
    time: str = Field(pattern=r"^\d\d:\d\d$")
    lines: list[Line] = Field(min_length=1, max_length=20)


class Cabin(BaseModel):
    pod: int
    seat_empty: bool | None = None
    posture_up: bool | None = None
    belt_open: bool | None = None


class Zone(BaseModel):
    speed: float = Field(ge=0, le=5)
    gap_m: float = Field(ge=0)
    obstacle: bool = False
    smoke: bool = False


class Alarm(BaseModel):
    pod: int
    type: Literal["medical", "smoke", "child", "button", "standing"]
    eta: list[float] = Field(min_length=3, max_length=3)


class Alarms(BaseModel):
    alarms: list[Alarm] = Field(min_length=1, max_length=4)


class Crowd(Plan):
    per_hour: float = Field(gt=0, le=60_000)


def node(name: str) -> EdgeNode:
    if name not in nodes and len(nodes) >= 200: raise HTTPException(409, "too many edge computers")
    return nodes.setdefault(name, EdgeNode(name))

@app.get("/", include_in_schema=False)
def home(): return dict(service="EqualView API", simulation=True, pages="/docs")


@app.get("/api/health")
def health(): return dict(ok=True, ai=bool(app.state.settings.ai_key))

@app.post("/api/simulate")
def run_day(p: Plan): return simulate(**p.model_dump())

@app.post("/api/fit")
def run_fit(p: Plan, request: Request):
    if not app.state.heavy.allow(visitor(request)): raise HTTPException(429, "This calculation is heavy. Please wait a minute.")
    return fit(people=p.people, booked=p.booked, mix=p.mix)

@app.post("/api/staff")
def run_staff(p: Plan): return staff(p.levels, p.gates)

@app.post("/api/agents/event", dependencies=only_staff)
def agent_event(e: Event): return council.handle(e.event, e.params.model_dump(), e.info)

@app.post("/api/agents/decide", dependencies=only_staff)
def agent_decide(d: Decision):
    # The role comes from the request. A real site needs a sign-in for each person before any live use.
    try: return council.decide(d.ticket, d.role, d.yes)
    except KeyError as e: raise HTTPException(404, str(e))
    except PermissionError as e: raise HTTPException(403, str(e))

@app.post("/api/control/dispatch")
def control_dispatch(a: Alarms): return decide([x.model_dump() for x in a.alarms])

@app.post("/api/control/free-view")
def control_free_view(c: Crowd): return dict(seconds=free_seconds(c.per_hour, c.levels, c.seats, c.mix))

@app.get("/api/agents/audit", dependencies=only_staff)
def agent_audit(): return council.audit[-200:]

@app.post("/api/edge/{name}/first-check", dependencies=only_staff)
def edge_check(name: str, c: Check): return node(name).first_check(c.pod, c.scores)

@app.post("/api/edge/{name}/cabin", dependencies=only_staff)
def edge_cabin(name: str, c: Cabin): return node(name).cabin(**c.model_dump())

@app.post("/api/ledger/sale", dependencies=only_staff)
def ledger_sale(s: Sale): return ledger.sell(s.order, s.time, [(x.item, x.qty) for x in s.lines])

@app.get("/api/ledger/day", dependencies=only_staff)
def ledger_day(): return ledger.close_day()

@app.post("/api/edge/{name}/zone", dependencies=only_staff)
def edge_zone(name: str, z: Zone): return node(name).zone(**z.model_dump())

@app.post("/api/edge/{name}/link/{state}", dependencies=only_staff)
def edge_link(name: str, state: Literal["up", "down"]):
    n = node(name); n.online = state == "up"
    return dict(node=name, online=n.online, delivered=n.sync(), waiting=len(n.outbox))

@app.websocket("/ws/day")
async def day_stream(ws: WebSocket):
    """Send a plan as JSON, get the queue back in 10-minute steps, one step every 0.1 s."""
    if ws.headers.get("origin") and ws.headers["origin"] not in app.state.settings.origins: return await ws.close(1008)
    if not app.state.heavy.allow(visitor(ws)): return await ws.close(1013)
    await ws.accept()
    try:
        r = simulate(**Plan(**await ws.receive_json()).model_dump())
        for i, q in enumerate(r["queue"][:156]):
            await ws.send_json(dict(hour=i / 6, waiting=q)); await asyncio.sleep(0.1)
        await ws.close()
    except WebSocketDisconnect: pass
    except ValueError as e:
        await ws.send_json(dict(error=str(e))); await ws.close(1008)
