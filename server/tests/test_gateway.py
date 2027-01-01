"""The AI gateway and public mode, checked against a stand-in AI provider. No real key and no internet."""
import json, re
from pathlib import Path
import httpx, pytest
from fastapi.testclient import TestClient
from app.guard import Window
from app.main import app
from app.settings import Settings

SITE, KEY, MODEL = "http://127.0.0.1:8080", "site-key-for-tests", "alibaba/qwen3.8-flash"
ASK = dict(model=MODEL, messages=[dict(role="user", content="Hello")], stream=True)
STREAM = b'data: {"choices":[{"delta":{"content":"Hi"}}]}\n\ndata: [DONE]\n\n'


@pytest.fixture
def web(monkeypatch):
    seen, reply = [], dict(status=200, body=STREAM)
    def provider(r): seen.append(r); return httpx.Response(reply["status"], content=reply["body"], headers={"content-type": "text/event-stream"})
    with TestClient(app) as c:
        was = {k: getattr(app.state, k) for k in ("settings", "ai_client", "ai_visitor", "ai_day", "calls")}
        def use(**k): app.state.settings = Settings(**{**dict(ai_key=KEY, ai_models=[MODEL], origins=[SITE]), **k})
        use(); app.state.ai_client = httpx.AsyncClient(transport=httpx.MockTransport(provider)); app.state.ai_visitor, app.state.ai_day = Window(3, 60), Window(5, 60)
        c.seen, c.reply, c.use = seen, reply, use
        c.ask = lambda origin=SITE, **k: c.post("/ai/v1/chat/completions", json={**ASK, **k}, headers={"origin": origin, "authorization": "Bearer visitor-key"})
        yield c
        for k, v in was.items(): setattr(app.state, k, v)

def test_it_streams_and_adds_only_the_sites_key(web):
    r = web.ask(max_tokens=999_999, user="x"); sent = web.seen[0]; body = json.loads(sent.content)
    assert r.status_code == 200 and r.content == STREAM and r.headers["access-control-allow-origin"] == SITE
    assert sent.headers["authorization"] == f"Bearer {KEY}" and b"visitor-key" not in sent.content
    assert body["max_tokens"] == app.state.settings.ai_max_tokens and "user" not in body

def test_it_refuses_other_sites_models_and_bad_requests(web):
    assert web.ask(origin="https://other.example").status_code == 403
    assert web.ask(model="big/expensive").status_code == 400 and web.ask(messages=[]).status_code == 400
    assert web.post("/ai/v1/chat/completions", content=b"[]", headers={"origin": SITE}).status_code == 400
    assert web.ask(messages=[dict(role="user", content="x" * 500_000)]).status_code == 413 and not web.seen

def test_it_stops_at_the_limits_with_words_for_the_visitor(web):
    for _ in range(3): assert web.ask().status_code == 200
    r = web.ask(); assert r.status_code == 429 and r.headers["content-type"].startswith("text/plain") and "own key" in r.text and "access-control-allow-origin" in r.headers

def test_the_day_limit_holds_for_faked_addresses(web):
    web.use(public=True)
    codes = [web.post("/ai/v1/chat/completions", json=ASK, headers={"origin": SITE, "x-forwarded-for": f"10.0.0.{i}"}).status_code for i in range(7)]
    assert codes == [200] * 5 + [429] * 2

def test_provider_errors_do_not_leak(web):
    web.reply.update(status=401, body=b"bad key site-key-for-tests of account 42")
    r = web.ask(); assert r.status_code == 502 and KEY not in r.text and "42" not in r.text

def test_no_key_means_off(web):
    web.use(ai_key=""); assert web.ask().status_code == 503 and web.get("/ai/v1/models").json()["data"] == [] and web.get("/api/health").json() == dict(ok=True, ai=False)

def test_public_mode_protects_shared_data(web):
    sale = dict(order="B-1", time="10:00", lines=[dict(item="food", qty=1)]); post = lambda **h: web.post("/api/ledger/sale", json=sale, headers=h).status_code
    assert post() == 200
    web.use(public=True); assert post(**{"x-staff-key": ""}) == 403
    web.use(public=True, staff_key="s3cret"); assert post() == 403 and post(**{"x-staff-key": "wrong"}) == 403 and post(**{"x-staff-key": "s3cret"}) == 200
    assert web.post("/api/simulate", json=dict(people=20_000)).status_code == 200

def test_only_our_sites_may_read_answers(web):
    ask = lambda o: web.options("/api/simulate", headers={"origin": o, "access-control-request-method": "POST", "access-control-request-headers": "content-type"})
    assert ask(SITE).headers["access-control-allow-origin"] == SITE and "access-control-allow-origin" not in ask("https://other.example").headers
    assert web.get("/api/health").headers["x-content-type-options"] == "nosniff"

def test_secrets_stay_out_of_text(): assert KEY not in repr(Settings(ai_key=KEY, staff_key=KEY))

def test_models_match_both_agent_networks():
    root = Path(__file__).resolve().parents[2]
    for f in ("web/equalview_control.hocon", "bus-desk/arrival_bus_desk.hocon"): assert re.search(r'"model_name": "([^"]+)"', (root / f).read_text(encoding="utf-8"))[1] in Settings().ai_models
