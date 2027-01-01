"""Agent team. Each agent is a small rule-based worker with one job, and the coordinator merges their proposals.

Low-risk actions run at once. Anything that changes capacity, reopens a rail or clears a person needs a named human role.
Rules, not a language model, make every decision, so each one can be tested and audited.
"""
from __future__ import annotations
import math
from dataclasses import dataclass, field
from itertools import count
from .engine import simulate

f = lambda n: f"{round(n):,}"


@dataclass
class Case:
    event: str
    p: dict
    info: dict
    day: dict
    log: list = field(default_factory=list)
    ask: list = field(default_factory=list)


class Agent:
    name = "Agent"
    def say(self, c: Case, text: str): c.log.append(dict(who=self.name, text=text))
    def act(self, c: Case): ...


class Flow(Agent):
    name = "Flow"
    def act(self, c):
        cap = c.day["galleryPerHour"]
        if c.event == "surge": self.say(c, f"5,000 extra visitors at the gates. At {f(cap)} an hour that adds {math.ceil(5000 / cap * 60)} minutes to the queue.")
        if c.event == "fault":
            l = c.p["levels"]
            self.say(c, f"Capacity falls from {f(cap)} to {f(cap * (l - 1) / l)} an hour." if l > 1 else "This is the only level, so visits stop. Waiting visitors are told now.")
        if c.event == "ceremony": self.say(c, f"A 30-minute pause holds back about {f(cap / 2)} visits. Booked slots already allow for it.")


class Boarding(Agent):
    name = "Boarding"
    def act(self, c):
        if c.event == "surge": self.say(c, ("Spare entrances are ready." if c.p["gates"] < 30 else "All 30 entrances are already open.") + " Single riders are filling empty seats.")
        if c.event == "stand": self.say(c, 'Voice message in the family\'s language: "Please sit down and close your belt. We will move when everyone is seated."')
        if c.event == "offline": self.say(c, "Entrances check signed QR tickets offline and store the scans.")


class Rail(Agent):
    name = "Rail"
    def act(self, c):
        t = {"stand": "Stopping distance at 1 m/s is 0.55 m and the clear gap is 1.1 m, so no pod can touch the next.", "unwell": "Its bay is held. Every other pod keeps moving.", "screen": "The siding points are set for that pod only. The pods behind keep their spacing.",
             "fault": f"Fault on level {c.p['levels']}. No new pods go there and the pods on it finish their visit and leave.",
             "offline": "Central link lost. Each level keeps its own spacing, doors and stops on its local edge computer."}.get(c.event)
        if t: self.say(c, t)


class Security(Agent):
    name = "Security"
    def act(self, c):
        if c.event == "screen":
            i = c.info
            self.say(c, f"First check is unsure about pod {i['pod']}. It drops below the plaza and reaches the re-check yard in about {i['seconds']} seconds, before it can climb." if i.get("pod") else "No pod is near the first check right now.")


class Safety(Agent):
    name = "Safety"
    def act(self, c):
        if c.event == "stand":
            i = c.info
            self.say(c, f"Seat and posture sensors in pod {i['pod']} show someone standing. Level {i['level']} is braking gently, all pods together." if i.get("pod") else "No pod is on the climb right now.")
        if c.event == "unwell":
            i = c.info
            self.say(c, f"Pod {i['pod']} on level {i['level']} asked for help. The {i['lift']} lift gets it to the ground in about {i['seconds']} seconds." if i.get("pod") else "No pod is in the gallery right now.")


class Staff(Agent):
    name = "Staff"
    def act(self, c):
        t = {"stand": "A steward walks along the side path to the pod.", "surge": "Two hosts move from the way out to the entrances.", "unwell": "Medical team is walking to the lift. A family rebooking is ready at no charge.",
             "screen": "Two trained officers are at the yard. The family is told politely that this is a routine second look."}.get(c.event)
        if t: self.say(c, t)


class Events(Agent):
    name = "Events"
    def act(self, c):
        if c.event == "ceremony": self.say(c, "Closing for a ceremony. No new pod leaves an entrance. Pods already in the gallery finish their time.")


class Accounts(Agent):
    name = "Accounts"
    def act(self, c):
        if c.event == "accounts":
            i = c.info
            self.say(c, f"{i['rows']} sales checked. Every record links to the one before it, and the total is ₹{f(i['total'])}." if i.get("ok") else f"Record {i.get('bad', '?')} has been changed after it was written. The day cannot be closed.")


class Coordinator(Agent):
    name = "Coordinator"
    def act(self, c):
        p, ask = c.p, lambda role, text, **k: c.ask.append(dict(role=role, text=text, **k))
        if c.event == "surge":
            if p["levels"] < 6 or p["gates"] < 30:
                nxt = dict(levels=min(6, p["levels"] + 1), gates=min(30, p["gates"] + 5))
                m = math.ceil(5000 / simulate(**{**p, **nxt})["galleryPerHour"] * 60)
                self.say(c, f"Opening level {nxt['levels']} with {nxt['gates']} entrances clears it in {m} minutes. Needs a person to approve.")
                ask("control room", f"Open level {nxt['levels']} and {nxt['gates']} entrances?", set=nxt)
            else: self.say(c, "The build is at full size. Later booking slots are being offered to people who have not left home.")
        if c.event == "stand" and c.info.get("pod"): ask("steward", "Steward: is everyone seated and belted?", seated=True)
        if c.event == "accounts":
            ok = c.info.get("ok")
            self.say(c, "Two people sign the day: one from the site office, one outside auditor." if ok else "Site office and auditor are both alerted. Nobody can switch this alert off alone.")
            ask("auditor", "Auditor: publish today's accounts?" if ok else "Auditor: open an investigation?", **({"publish": True} if ok else {"investigate": True}))
        if c.event == "screen":
            self.say(c, "Only a security officer can clear or hold the pod. Software never decides that a person is a threat."); ask("security officer", "Security officer: belongings checked and clear?", clear=True)
        if c.event == "fault":
            self.say(c, "Only a rail technician can clear the level."); ask("rail technician", f"Technician: is level {p['levels']} safe to reopen?", reopen=p["levels"] - 1)
        if c.event == "ceremony":
            self.say(c, "Only the event host ends the pause."); ask("event host", "Event host: is the ceremony over?", release=True)
        if c.event == "offline":
            self.say(c, "No new levels or price changes until the link is back. Safety does not depend on the link."); ask("control room", "Control room: restore the central link?", online=True)


class Council:
    EVENTS = ("surge", "unwell", "screen", "fault", "ceremony", "offline", "stand", "accounts")

    def __init__(self):
        self.team = [Security(), Safety(), Events(), Rail(), Flow(), Boarding(), Staff(), Accounts(), Coordinator()]
        self.pending: dict[int, dict] = {}
        self.audit: list[dict] = []
        self._ids = count(1)

    def handle(self, event: str, params: dict, info: dict | None = None) -> dict:
        if event not in self.EVENTS: raise ValueError(f"unknown event: {event}")
        day = simulate(**params)
        c = Case(event, day["params"], info or {}, day)
        for agent in self.team: agent.act(c)
        for a in c.ask:
            a["ticket"] = next(self._ids); self.pending[a["ticket"]] = a
        self.audit.append(dict(event=event, log=c.log, asked=[a["ticket"] for a in c.ask]))
        return dict(log=c.log, ask=c.ask)

    def decide(self, ticket: int, role: str, yes: bool) -> dict:
        a = self.pending.get(ticket)
        if not a: raise KeyError("no such open question")
        if role != a["role"]: raise PermissionError(f"only the {a['role']} can answer this")
        if yes: del self.pending[ticket]
        self.audit.append(dict(ticket=ticket, role=role, yes=yes))
        return dict(ticket=ticket, approved=yes, action={k: v for k, v in a.items() if k not in ("role", "text", "ticket")} if yes else None)
