"""Edge layer: decisions that must not wait for a server. One node per rail zone, entrance or pod.

These are simulated devices. Replace read() inputs with real drivers behind a certified safety controller.
"""
from __future__ import annotations
from collections import deque
from dataclasses import dataclass, field
from time import time

CHECKS = ("metal", "vapour", "imaging", "underside")  # normalised 0..1 scores supplied by certified equipment


@dataclass
class EdgeNode:
    id: str
    online: bool = True
    outbox: deque = field(default_factory=lambda: deque(maxlen=10_000))

    def _record(self, kind: str, **data) -> dict:
        row = dict(node=self.id, kind=kind, at=time(), **data)
        self.outbox.append(row)
        return row

    def first_check(self, pod: int, scores: dict[str, float | None], limit: float = 0.5) -> dict:
        """Send the pod to re-check if any sensor is over its limit, or if any sensor is silent."""
        silent = [c for c in CHECKS if scores.get(c) is None]
        high = [c for c in CHECKS if (scores.get(c) or 0) >= limit]
        return self._record("first_check", pod=pod, route="re-check" if silent or high else "clear", reasons=high + [f"{c}: no reading" for c in silent], decided_by="edge", human_required=bool(silent or high))

    def may_depart(self, pod: int, belts: bool, doors: bool, load_kg: float, gap_m: float) -> dict:
        why = [t for ok, t in ((belts, "belt open"), (doors, "door open"), (load_kg <= 520, "too heavy"), (gap_m >= 1.1, "pod ahead too close")) if not ok]
        return self._record("depart", pod=pod, go=not why, reasons=why)

    def zone(self, speed: float, gap_m: float, obstacle: bool, smoke: bool) -> dict:
        stopping = speed * speed / (2 * 2.0) + speed * 0.3  # 2 m/s2 braking and 0.3 s reaction
        action = "stop" if obstacle or smoke or gap_m <= stopping else "slow" if gap_m < 2 * stopping else "run"
        return self._record("zone", action=action, stoppingMetres=round(stopping, 2), evacuate=smoke)

    def cabin(self, pod: int, seat_empty: bool | None, posture_up: bool | None, belt_open: bool | None) -> dict:
        """Any one sensor is enough to stop. A silent sensor also stops the pod. Only a steward can restart it."""
        why = [t for v, t in ((seat_empty, "seat empty"), (posture_up, "standing or leaning out"), (belt_open, "belt open")) if v or v is None]
        return self._record("cabin", pod=pod, action="stop level" if why else "run", reasons=why, restart_needs="steward" if why else None)

    def cart(self, kind: str, level: float, sealed: bool = True, celsius: float = 25) -> dict:
        why = [t for bad, t in ((level < 0.15 if kind != "recycling" else level > 0.85, "refill or empty"), (kind == "food" and not sealed, "seal broken"), (kind == "food" and celsius > 60, "too hot")) if bad]
        return self._record("cart", cart=kind, serve=not any(w != "refill or empty" for w in why), reasons=why)

    def sync(self) -> list[dict]:
        """Hand stored records to the centre once the link is back."""
        if not self.online: return []
        rows = list(self.outbox); self.outbox.clear(); return rows
