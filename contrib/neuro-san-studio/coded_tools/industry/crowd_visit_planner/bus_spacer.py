# Copyright © 2025-2026 Cognizant Technology Solutions Corp, www.cognizant.com.
#
# Licensed under the Apache License, Version 2.0 (the "License");
# you may not use this file except in compliance with the License.
# You may obtain a copy of the License at
#
#     http://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing, software
# distributed under the License is distributed on an "AS IS" BASIS,
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
# See the License for the specific language governing permissions and
# limitations under the License.
#
# END COPYRIGHT
# Contributed by Pavan Manjunath.

"""
Spaces the buses of a busy day so that no hour brings more people to a gate than it can let in.

Buses that would come too early are held at the start of their route, first come first served.
People then wait in a bus bay with seats instead of in a crowd at the gate.
The tool also runs the day minute by minute at the gate, before and after spacing,
so the answer states the longest queue and wait instead of guessing them.
"""

from logging import getLogger
from typing import Any
from typing import Dict
from typing import List
from typing import Tuple
from typing import Union

from coded_tools.industry.crowd_visit_planner.crowd_math import SIMULATION_NOTE
from coded_tools.industry.crowd_visit_planner.crowd_math import CrowdTool
from coded_tools.industry.crowd_visit_planner.crowd_math import clock
from coded_tools.industry.crowd_visit_planner.crowd_math import minutes_of
from coded_tools.industry.crowd_visit_planner.crowd_math import refuse
from coded_tools.industry.crowd_visit_planner.crowd_math import round_half_up
from coded_tools.industry.crowd_visit_planner.crowd_math import whole_number

SEATS = 50
SLOT = 30
FIRST = 330  # 05:30
LAST = 1230  # 20:30, the last half hour in which a bus may arrive

# A made-up festival day: where the buses start, and how many reach the gate in each half hour.
ROUTES = [
    ("Railway station", [(330, 24), (420, 60), (480, 74), (600, 66), (720, 30), (960, 58), (1080, 40)]),
    ("City bus stand", [(360, 30), (420, 52), (480, 70), (600, 58), (780, 28), (960, 62), (1080, 34)]),
    ("Highway car park", [(390, 20), (480, 56), (600, 62), (660, 30), (960, 48), (1020, 30)]),
]
SAMPLE_DAY: List[Dict[str, Any]] = sorted(
    ({"from": start, "at": at, "buses": round_half_up(buses * 0.7)} for start, times in ROUTES for at, buses in times),
    key=lambda group: group["at"],
)


def arrivals(groups: List[Dict[str, Any]]) -> List[Dict[str, int]]:
    """People reaching the gate in each half hour of the day."""
    slots: Dict[int, int] = {at: 0 for at in range(FIRST, LAST + 1, SLOT)}
    for group in groups:
        slots[group["at"]] = slots.get(group["at"], 0) + group["buses"]
    return [{"at": at, "buses": buses, "people": buses * SEATS} for at, buses in slots.items()]


def busiest_hour(groups: List[Dict[str, Any]]) -> Dict[str, Any]:
    """The hour, as two half hours in a row, in which most people arrive."""
    slots = arrivals(groups)
    best_at, best = 0, 0
    for index, slot in enumerate(slots):
        people = slot["people"] + (slots[index + 1]["people"] if index + 1 < len(slots) else 0)
        if people > best:
            best_at, best = slot["at"], people
    return {"from": clock(best_at), "people_arriving": best}


def space(groups: List[Dict[str, Any]], limit: int) -> Tuple[List[Dict[str, Any]], Dict[str, int]]:
    """Holds buses back, first come first served, so that no half hour brings more than half the hourly limit."""
    room_per_slot = limit // 2 // SEATS
    queue: List[Dict[str, Any]] = []
    out: List[Dict[str, Any]] = []
    held = {"buses": 0, "minutes": 0, "longest": 0}
    for at in range(FIRST, LAST + 1, SLOT):
        queue.extend(dict(group) for group in groups if group["at"] == at)
        room = room_per_slot
        while room and queue:
            group = queue[0]
            buses = min(room, group["buses"])
            wait = at - group["at"]
            out.append({"from": group["from"], "at": at, "buses": buses, "planned": group["at"]})
            if wait:
                held["buses"] += buses
                held["minutes"] += buses * wait
                held["longest"] = max(held["longest"], wait)
            group["buses"] -= buses
            room -= buses
            if not group["buses"]:
                queue.pop(0)
    held["left"] = sum(group["buses"] for group in queue)
    return out, held


def gate_day(groups: List[Dict[str, Any]], limit: int) -> Dict[str, Any]:
    """
    The day at the gate, minute by minute. The buses of one half hour arrive spread over it.
    The gate lets in `limit` people an hour and everyone else queues there.
    """
    per_minute = limit / 60
    coming: Dict[int, int] = {}
    for group in groups:
        for k in range(group["buses"]):
            arrive = group["at"] + (k * SLOT) // group["buses"]
            coming[arrive] = coming.get(arrive, 0) + SEATS
    line, worst_at, worst = 0.0, FIRST - SLOT, 0
    for minute in range(FIRST - SLOT, LAST + 61):
        line = max(0.0, line + coming.get(minute, 0) - per_minute)
        if line > worst:
            worst_at, worst = minute, round_half_up(line)
    return {"at": clock(worst_at), "people_waiting": worst, "wait_minutes": round_half_up(worst / per_minute)}


def read_groups(given: Any) -> Union[List[Dict[str, Any]], str]:
    """Reads the visitor's own bus groups, or returns why they cannot be used."""
    if not isinstance(given, list) or not given:
        return "Give the buses as a list of {from, time, buses}."
    groups = []
    for item in given:
        at = minutes_of(item.get("time")) if isinstance(item, dict) else None
        buses = whole_number(item.get("buses"), 1, 1000) if isinstance(item, dict) else None
        if at is None or buses is None or at < FIRST or at > LAST or (at - FIRST) % SLOT:
            return "Each group needs a time on the half hour from 05:30 to 20:30 and 1 to 1000 buses."
        groups.append({"from": str(item.get("from") or "Unnamed stop")[:40], "at": at, "buses": buses})
    return sorted(groups, key=lambda group: group["at"])


class BusSpacer(CrowdTool):
    """
    Proposes a bus timetable that keeps the people arriving at a gate within what it can let in each hour.
    """

    def invoke(self, args: Dict[str, Any], sly_data: Dict[str, Any]) -> Union[Dict[str, Any], str]:
        """
        :param args: a dictionary with keys:
                "limit_per_hour": the people the gate lets in each hour, from 500 to 50000.
                "buses" (optional): a list of {"from", "time" as HH:MM on the half hour, "buses"}.
                        Without it, the tool plans a made-up festival day.
        :param sly_data: not used.
        :return: a dictionary with "ok" and either the proposal or a "reason".
        """
        getLogger(self.__class__.__name__).debug("args: %s", args)
        limit = whole_number(args.get("limit_per_hour"), 500, 50000)
        if limit is None:
            return refuse("The limit must be from 500 to 50000 people an hour.")
        groups = SAMPLE_DAY if args.get("buses") in (None, [], "") else read_groups(args.get("buses"))
        if isinstance(groups, str):
            return refuse(groups)

        spaced, held = space(groups, limit)
        return {
            "ok": True,
            "day": "Made-up festival day" if groups is SAMPLE_DAY else "The buses you gave",
            "seats_per_bus": SEATS,
            "limit_people_per_hour": limit,
            "every_bus_fits": not held["left"],
            "buses_without_a_slot": held["left"],
            "busiest_hour_before": busiest_hour(groups),
            "busiest_hour_after": busiest_hour(spaced),
            "longest_gate_queue_before": gate_day(groups, limit),
            "longest_gate_queue_after": gate_day(spaced, limit),
            "buses_held": held["buses"],
            "average_hold_minutes": round_half_up(held["minutes"] / held["buses"]) if held["buses"] else 0,
            "longest_hold_minutes": held["longest"],
            "timetable": [
                {
                    "from": group["from"],
                    "arrives": clock(group["at"]),
                    "buses": group["buses"],
                    "planned": clock(group["planned"]),
                }
                for group in spaced
            ],
            "note": "Passengers wait at the start of their route, not in a crowd at the gate. "
            "This is a proposal for a person to approve. " + SIMULATION_NOTE,
        }
