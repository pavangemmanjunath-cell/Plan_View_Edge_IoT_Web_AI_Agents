"""Plan for several alarms at once: one lift and one response team per pod. Mirrors frontend/src/dispatch.js."""
from __future__ import annotations
from itertools import product

LIFTS, TEAMS = ("north", "east", "south"), ("Medical A", "Medical B", "Security", "Stewards")
WEIGHT = dict(medical=5, smoke=8, child=3, button=4, standing=2)
TEAM_TIME = ((20, 45, 70), (70, 45, 20), (40, 25, 40), (30, 30, 30))
FIT = dict(medical=(0, 0, 60, 40), smoke=(30, 30, 0, 20), child=(10, 10, 20, 0), button=(0, 0, 10, 5), standing=(30, 30, 20, 0))


def cost(alarms, plan) -> float:
    e, lifts, teams = 0.0, [0] * 3, [0] * 4
    for a, c in zip(alarms, plan):
        lift, team = c % 3, c // 3
        e += WEIGHT[a["type"]] * (max(a["eta"][lift], TEAM_TIME[team][lift]) + FIT[a["type"]][team] + 25 * lifts[lift]) + 400 * teams[team]
        lifts[lift] += 1; teams[team] += 1
    return e


def exact(alarms): return min((cost(alarms, p), p) for p in product(range(12), repeat=len(alarms)))


def decide(alarms: list[dict]) -> dict:
    """Compares all 12**n plans. Four alarms are 20,736 plans, so the best one is certain."""
    if not 1 <= len(alarms) <= 4: raise ValueError("plan one to four alarms at a time")
    e, plan = exact(alarms)
    return dict(cost=e, options=12 ** len(alarms), steps=[dict(pod=a["pod"], type=a["type"], lift=c % 3, team=c // 3, seconds=round(max(a["eta"][c % 3], TEAM_TIME[c // 3][c % 3]))) for a, c in zip(alarms, plan)])
