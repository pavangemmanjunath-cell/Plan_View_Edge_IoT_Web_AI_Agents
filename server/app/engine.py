"""Day simulation. Mirrors web/src/engine.js; tests/test_all.py checks that both give the same answers."""
from __future__ import annotations
import heapq, math

TIERS = [("open", 0, 1), ("plus", 200, 2), ("extended", 1000, 5), ("reserved", 0, 10)]  # id, price in rupees, minutes
DEFAULTS = dict(people=100_000, levels=2, gates=10, seats=4, bays=24, berths=2, fill=0.92, mix=[0.85, 0.10, 0.04, 0.01],
                swap=12, board=25, open=5.5, close=22, pauses=[[13, 13.5], [18, 18.5]], booked=True, bonus=True)
TRAVEL_IN = [161, 257, 325, 366, 379, 365]
TRAVEL_OUT = [126, 217, 280, 316, 324, 305]
WALKIN = [4, 8, 11, 12, 12, 11, 9, 7, 5, 3, 3, 3, 4, 4, 3, 1]  # assumed share of arrivals per hour from 04:00


def _walk_in(u: float) -> float:
    need = u * sum(WALKIN)
    for i, w in enumerate(WALKIN):
        if need <= w:
            return (4 + i + need / w) * 3600
        need -= w
    return (4 + len(WALKIN)) * 3600


def free_seconds(per_hour, levels, seats, mix, bays=24, fill=0.92, swap=12) -> int:
    """Quiet-time bonus: the longest free view, 60 to 120 s, that still clears arrivals with 10% to spare."""
    allowed = levels * bays * seats * fill * 3600 / (1.1 * max(1, per_hour)) - swap
    paid = mix[1] * 120 + mix[2] * 300 + mix[3] * 600
    return max(60, min(120, math.floor((allowed - paid) / mix[0] / 5 + 1e-9) * 5)) if mix[0] > 0 else 60


def simulate(**given) -> dict:
    p = {**DEFAULTS, **given}
    per_pod = p["seats"] * p["fill"]
    n = math.ceil(p["people"] / per_pod)
    open_s, close_s = p["open"] * 3600, p["close"] * 3600
    tin, tout = (sum(t[: p["levels"]]) / p["levels"] for t in (TRAVEL_IN, TRAVEL_OUT))
    gate = [open_s - p["board"] - tin] * (p["gates"] * p["berths"])
    bay = [open_s] * (p["levels"] * p["bays"])
    credit, counts, waits = [0.0] * 4, [0.0] * 4, []
    slots = 240
    arr, gone = [0.0] * slots, [0.0] * slots
    finish = served = busy = free_time = 0.0
    free_pods = 0

    def rate(at):
        return p["people"] * 3600 / (close_s - open_s - 1800) if p["booked"] else p["people"] * WALKIN[min(15, max(0, int(at // 3600) - 4))] / sum(WALKIN)

    for k in range(n):
        u = (k + 0.5) / n
        at = open_s - 900 + u * (close_s - open_s - 1800) if p["booked"] else _walk_in(u)
        c = 0
        for i in range(4):
            credit[i] += p["mix"][i]
            if credit[i] > credit[c] + 1e-9:
                c = i
        credit[c] -= 1
        counts[c] += per_pod
        start = max(at, gate[0])
        heapq.heapreplace(gate, start + p["board"])
        view = max(start + p["board"] + tin, bay[0])
        for a, z in p["pauses"]:
            if a * 3600 <= view < z * 3600:
                view = z * 3600
        wait = max(0.0, view - at - p["board"] - tin)
        dwell = TIERS[c][2] * 60
        if c == 0:
            if p["bonus"] and wait < 120:
                dwell = free_seconds(rate(at), p["levels"], p["seats"], p["mix"], p["bays"], p["fill"], p["swap"])
            free_time += dwell
            free_pods += 1
        busy += dwell
        heapq.heapreplace(bay, view + dwell + p["swap"])
        waits.append(wait)
        finish = max(finish, view + dwell)
        if view + dwell <= close_s:
            served += per_pod
        arr[min(slots - 1, int(at // 600))] += per_pod
        gone[min(slots - 1, int((at + wait) // 600))] += per_pod
    queue, q = [], 0.0
    for a, g in zip(arr, gone):
        q += a - g
        queue.append(max(0, round(q)))
    waits.sort()
    mean = sum(t[2] * 60 * m for t, m in zip(TIERS, p["mix"]))
    bays = p["levels"] * p["bays"]
    pods_h = bays * 3600 / (mean + p["swap"])
    avg = sum(waits) / n
    return dict(
        params=p, pods=n, bays=bays, waitAvg=avg / 60, waitP95=waits[int(n * 0.95)] / 60, waitMax=waits[-1] / 60,
        finishHour=finish / 3600, served=min(p["people"], round(served)),
        doorToDoor=(avg + p["board"] + tin + busy / n + tout) / 60, rideMinutes=(tin + tout) / 60,
        podsPerHour=pods_h, galleryPerHour=pods_h * per_pod, gatesPerHour=p["gates"] * p["berths"] * per_pod * 3600 / p["board"],
        fleet=math.ceil(pods_h * (p["board"] + tin + mean + p["swap"] + tout) / 3600),
        queue=queue, queuePeak=max(queue), counts=[round(c) for c in counts],
        freeView=free_time / free_pods if free_pods else 0,
        timeShare=[free_time / busy] + [t[2] * 60 * k / per_pod / busy for t, k in zip(TIERS[1:], counts[1:])],
        ticketIncome=sum(t[1] * p["people"] * m for t, m in zip(TIERS, p["mix"])))


def fit(**base) -> dict:
    """Smallest build that ends before closing with an average wait of 20 minutes or less."""
    for seats in (4, 5, 6):
        for levels in range(1, 7):
            for gates in (10, 15, 20, 25, 30):
                r = simulate(**{**base, "seats": seats, "levels": levels, "gates": gates})
                if r["finishHour"] <= r["params"]["close"] and r["waitAvg"] <= 20:
                    return dict(seats=seats, levels=levels, gates=gates)
    return dict(seats=6, levels=6, gates=30)


def staff(levels: int, gates: int) -> dict:
    """People on duty per shift. Ratios are planning assumptions."""
    return dict(host=math.ceil(gates / 2), access=math.ceil(gates / 5), gallery=levels * 2, exit=levels * 2 + 4,
                secure=levels + 4, rail=max(2, math.ceil(levels / 2)), offer=levels * 2 + 2, control=3)
