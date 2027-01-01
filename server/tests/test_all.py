import json, shutil, subprocess
from pathlib import Path
import numpy as np, pytest
from fastapi.testclient import TestClient
from app.edge import EdgeNode
from app.engine import fit, simulate
from app.main import app

api, WEB = TestClient(app), Path(__file__).resolve().parents[2] / "web" / "src"
BUILDS = [(50_000, 2, 10), (100_000, 2, 10), (200_000, 4, 20), (300_000, 6, 30)]

@pytest.mark.parametrize("people,levels,gates", BUILDS)
def test_reference_builds_finish_before_closing(people, levels, gates):
    r = simulate(people=people, levels=levels, gates=gates)
    assert r["finishHour"] <= 22 and r["served"] == people and r["waitAvg"] < 20

def test_too_small_build_is_reported():
    r = simulate(people=300_000, levels=2, gates=10)
    assert r["finishHour"] > 22 and r["served"] < 300_000

@pytest.mark.skipif(not shutil.which("node"), reason="needs node")
@pytest.mark.parametrize("booked", [True, False])
@pytest.mark.parametrize("people,levels,gates", BUILDS)
def test_python_and_browser_agree(people, levels, gates, booked):
    a = dict(people=people, levels=levels, gates=gates, booked=booked)
    js = f"import {{simulate}} from '{WEB.as_uri()}/engine.js'; console.log(JSON.stringify(simulate({json.dumps(a)})))"
    b = json.loads(subprocess.run(["node", "--input-type=module", "-e", js], capture_output=True, text=True, check=True).stdout)
    p = simulate(**a)
    for k in ("waitAvg", "waitMax", "finishHour", "doorToDoor", "galleryPerHour", "fleet", "queuePeak", "ticketIncome", "freeView"):
        assert p[k] == pytest.approx(b[k], rel=1e-6, abs=1.01 if k == "queuePeak" else 1e-6), k

def test_first_check_fails_safe():
    n, ok = EdgeNode("arch"), dict(metal=0.1, vapour=0, imaging=0.2, underside=0)
    assert n.first_check(1, ok)["route"] == "clear"
    assert n.first_check(2, {**ok, "imaging": 0.8})["route"] == "re-check"
    assert n.first_check(3, {**ok, "vapour": None})["route"] == "re-check"

def test_edge_works_offline_then_syncs():
    n = EdgeNode("z", online=False)
    assert n.zone(1, 0.5, False, False)["action"] == "stop" and n.zone(1, 3, False, False)["action"] == "run"
    assert n.sync() == []; n.online = True; assert len(n.sync()) == 2 and not n.outbox

def test_agents_need_the_right_human():
    a = api.post("/api/agents/event", json=dict(event="screen", info=dict(pod=9, level=1, seconds=40))).json()["ask"][0]
    assert api.post("/api/agents/decide", json=dict(ticket=a["ticket"], role="event host", yes=True)).status_code == 403
    assert api.post("/api/agents/decide", json=dict(ticket=a["ticket"], role="security officer", yes=True)).json()["approved"]
    assert api.post("/api/agents/decide", json=dict(ticket=a["ticket"], role="security officer", yes=True)).status_code == 404

def test_api_validates_and_answers():
    assert api.post("/api/simulate", json=dict(mix=[1, 1, 0, 0])).status_code == 422
    assert api.post("/api/fit", json=dict(people=100_000)).json() == dict(seats=4, levels=2, gates=10)

def test_stream():
    with api.websocket_connect("/ws/day") as ws:
        ws.send_json(dict(people=20_000)); assert ws.receive_json()["hour"] == 0

def test_standing_up_stops_the_level():
    n = EdgeNode("pod")
    assert n.cabin(1, False, False, False)["action"] == "run"
    assert n.cabin(1, False, True, False)["restart_needs"] == "steward"
    assert n.cabin(1, False, None, False)["action"] == "stop level"

def test_ledger_shows_tampering_and_matches_browser_format():
    from app.ledger import Ledger
    b = Ledger(); b.sell("A-1", "05:42", [("plus", 4), ("food", 2)]); b.sell("A-2", "05:50", [("lamp", 1)])
    assert b.close_day() | {"seal": 0} == dict(ok=True, bad=0, rows=3, total=1350, by_source={"Tickets": 800, "Food": 100, "Shop": 450}, seal=0)
    if shutil.which("node"):
        js = f"import {{append}} from '{WEB.as_uri()}/ledger.js'; let r=[]; for (const [o,t,i,q] of [['A-1','05:42','plus',4],['A-1','05:42','food',2],['A-2','05:50','lamp',1]]) r=await append(r,o,t,i,q); console.log(r[2].hash)"
        assert subprocess.run(["node", "--input-type=module", "-e", js], capture_output=True, text=True, check=True).stdout.strip() == b.rows()[-1]["hash"]
    b.db.execute("UPDATE sale SET amount=1 WHERE n=2")
    assert b.close_day()["bad"] == 2

def test_sales_reject_unknown_items():
    assert api.post("/api/ledger/sale", json=dict(order="A-1", time="10:00", lines=[dict(item="gold", qty=1)])).status_code == 422
    assert api.post("/api/ledger/sale", json=dict(order="A-1", time="10:00", lines=[dict(item="food", qty=2)])).json()[0]["amount"] == 100

def test_quiet_days_give_free_visitors_longer():
    quiet, busy = simulate(people=50_000), simulate(people=100_000)
    assert quiet["freeView"] > 110 and 60 <= busy["freeView"] < 75 and quiet["finishHour"] <= 22

def test_alarm_planner_finds_the_best_plan():
    alarms = [dict(pod=i, type=t, eta=[30, 20 + 9 * i, 60]) for i, t in enumerate(("medical", "smoke", "child"))]
    r = api.post("/api/control/dispatch", json=dict(alarms=alarms)).json()
    assert r["options"] == 12 ** 3 and len({x["team"] for x in r["steps"]}) == 3
    assert api.post("/api/control/dispatch", json=dict(alarms=alarms * 2)).status_code == 422
