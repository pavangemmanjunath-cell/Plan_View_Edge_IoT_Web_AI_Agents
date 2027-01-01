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
Plans one busy hour of departures at a ride, gallery or viewing platform by simulated annealing.

People come in groups ("trains" of seats). Each group gets one start, in five-minute slots, and one level.
A level holds a fixed number of groups at a time. The plan keeps every level within that number
and keeps waits short, counting each wait squared so that nobody is left waiting to help the average.
One group in five needs step-free access and always uses level 1. Nobody can pay for an earlier start.

The same problem is also solved first come first served, so the answer can compare the two.
The random numbers come from a fixed seed: the same question always gets the same plan.
"""

import math
import random
from logging import getLogger
from typing import Any
from typing import Dict
from typing import List
from typing import Tuple
from typing import Union

from coded_tools.industry.crowd_visit_planner.crowd_math import SIMULATION_NOTE
from coded_tools.industry.crowd_visit_planner.crowd_math import CrowdTool
from coded_tools.industry.crowd_visit_planner.crowd_math import refuse
from coded_tools.industry.crowd_visit_planner.crowd_math import round_half_up
from coded_tools.industry.crowd_visit_planner.crowd_math import whole_number

SLOT_MINUTES = 5
HOUR_SLOTS = 12
SPILL = 6  # slots after the hour in which a late start may still fall
LATEST = 6  # the most slots a group may be held
RIDE_SLOTS = 2  # how long a group stays on its level
STEP_FREE_EVERY = 5
OVER_PRICE = 30.0
START_HEAT, END_HEAT = 6.0, 0.25
Option = Tuple[int, int]  # (start slot, level)


class Problem:
    """One busy hour: when each group arrives, where it may start, and how much each level holds."""

    def __init__(self, people: int, levels: int, group_size: int, per_level: int, arrival: str):
        count = max(1, round_half_up(people / group_size))
        rng = random.Random(7)
        self.levels = levels
        self.per_level = per_level
        self.slots = HOUR_SLOTS + SPILL
        self.arrives: List[int] = []
        self.step_free: List[bool] = []
        self.options: List[List[Option]] = []
        for index in range(count):
            share = (index + 0.5) / count
            if arrival == "steady":
                at = int(share * HOUR_SLOTS)
            else:
                at = (0, 4, 8)[int(share * 3)] + (1 if rng.random() < 0.35 else 0)
            step_free = index % STEP_FREE_EVERY == 2
            last = min(self.slots - RIDE_SLOTS, at + LATEST)
            self.arrives.append(at)
            self.step_free.append(step_free)
            self.options.append(
                [(start, level) for start in range(at, last + 1) for level in range(1 if step_free else levels)]
            )

    def cells(self, option: Option) -> List[int]:
        """The slot and level cells a group fills when it takes this option."""
        start, level = option
        return [(start + d) * self.levels + level for d in range(RIDE_SLOTS)]

    def over(self, load: int) -> float:
        """The price of putting more groups on a level than it holds."""
        return OVER_PRICE * (load - self.per_level) ** 2 if load > self.per_level else 0.0

    def cost(self, plan: List[int]) -> Tuple[float, List[int]]:
        """Squared waits plus the price of any over-full level, and the load of every cell."""
        load = [0] * (self.slots * self.levels)
        total = 0.0
        for group, choice in enumerate(plan):
            option = self.options[group][choice]
            total += (option[0] - self.arrives[group]) ** 2
            for cell in self.cells(option):
                load[cell] += 1
        return total + sum(self.over(value) for value in load), load


def first_come(problem: Problem) -> List[int]:
    """Each group, in order of arrival, takes the first start and level with room."""
    load = [0] * (problem.slots * problem.levels)
    plan = [0] * len(problem.options)
    for group in sorted(range(len(plan)), key=lambda g: (problem.arrives[g], g)):
        options = problem.options[group]
        choice = next(
            (k for k, option in enumerate(options) if all(load[c] < problem.per_level for c in problem.cells(option))),
            len(options) - 1,
        )
        plan[group] = choice
        for cell in problem.cells(options[choice]):
            load[cell] += 1
    return plan


def move(problem: Problem, load: List[int], group: int, from_choice: int, to_choice: int) -> float:
    """Moves one group to another option, updates the load, and returns the change in cost."""
    before, after = problem.options[group][from_choice], problem.options[group][to_choice]
    arrives = problem.arrives[group]
    change = float((after[0] - arrives) ** 2 - (before[0] - arrives) ** 2)
    for cell, step in [(cell, -1) for cell in problem.cells(before)] + [(cell, 1) for cell in problem.cells(after)]:
        change -= problem.over(load[cell])
        load[cell] += step
        change += problem.over(load[cell])
    return change


def anneal(problem: Problem, steps: int, seed: int = 1) -> List[int]:
    """Moves one group at a time, accepting worse plans early on so the search can leave a dead end."""
    rng = random.Random(seed)
    plan = first_come(problem)
    cost, load = problem.cost(plan)
    best, lowest = list(plan), cost if max(load) <= problem.per_level else math.inf
    heat = START_HEAT
    for step in range(steps):
        if step % 256 == 0:
            heat = START_HEAT * (END_HEAT / START_HEAT) ** (step / steps)
        group = rng.randrange(len(plan))
        if len(problem.options[group]) < 2:
            continue
        old = plan[group]
        new = rng.randrange(len(problem.options[group]) - 1)
        new += new >= old
        change = move(problem, load, group, from_choice=old, to_choice=new)
        if change <= 0 or rng.random() < math.exp(-change / heat):
            plan[group] = new
            cost += change
            if cost < lowest - 1e-9 and max(load) <= problem.per_level:
                lowest, best = cost, list(plan)
        else:
            move(problem, load, group, from_choice=new, to_choice=old)
    return best


def judge(problem: Problem, plan: List[int]) -> Dict[str, Any]:
    """What a plan means for people: waits, and how full the fullest level gets."""
    _, load = problem.cost(plan)
    waits = [(problem.options[g][k][0] - problem.arrives[g]) * SLOT_MINUTES for g, k in enumerate(plan)]
    return {
        "score": sum((wait // SLOT_MINUTES) ** 2 for wait in waits),
        "average_wait_minutes": round(sum(waits) / len(waits), 1),
        "longest_wait_minutes": max(waits),
        "groups_waiting_ten_minutes_or_more": sum(1 for wait in waits if wait >= 10),
        "fullest_level_percent": round_half_up(max(load) / problem.per_level * 100),
        "fits": max(load) <= problem.per_level,
    }


class DepartureAnnealer(CrowdTool):
    """
    Plans when each group starts in one busy hour, and on which level, by simulated annealing.
    """

    def invoke(self, args: Dict[str, Any], sly_data: Dict[str, Any]) -> Union[Dict[str, Any], str]:
        """
        :param args: a dictionary with keys:
                "people": people arriving in the hour, from 200 to 9000.
                "levels" (optional, default 2): levels that run, from 1 to 6.
                "arrival" (optional, default "buses"): "buses" for three waves, or "steady".
                "group_size" (optional, default 36): people who start together.
                "groups_per_level" (optional, default 10): groups one level holds at a time.
        :param sly_data: not used.
        :return: a dictionary with "ok" and either both plans compared or a "reason".
        """
        getLogger(self.__class__.__name__).debug("args: %s", args)
        people = whole_number(args.get("people"), 200, 9000)
        levels = whole_number(args.get("levels", 2), 1, 6)
        group_size = whole_number(args.get("group_size", 36), 4, 200)
        per_level = whole_number(args.get("groups_per_level", 10), 1, 100)
        arrival = str(args.get("arrival", "buses")).lower()
        if None in (people, levels, group_size, per_level) or arrival not in ("buses", "steady"):
            return refuse("Give 200 to 9000 people in the hour, 1 to 6 levels, and buses or steady.")

        problem = Problem(people, levels, group_size, per_level, arrival)
        queue = first_come(problem)
        annealed = anneal(problem, steps=min(200_000, 800 * len(queue)))
        first, best = judge(problem, queue), judge(problem, annealed)
        if not first["fits"] and not best["fits"]:
            return refuse(
                f"{people} people in one hour did not fit on {levels} level(s) with either plan. "
                "Send fewer people in that hour or open more levels."
            )
        if best["score"] > first["score"] and first["fits"]:
            annealed, best = queue, first
        return {
            "ok": True,
            "people": people,
            "levels": levels,
            "arrival": arrival,
            "groups": len(queue),
            "first_come_first_served": first,
            "annealed": best,
            "plan": [
                {
                    "group": g + 1,
                    "arrives_minute": problem.arrives[g] * SLOT_MINUTES,
                    "starts_minute": problem.options[g][k][0] * SLOT_MINUTES,
                    "level": problem.options[g][k][1] + 1,
                    "step_free": problem.step_free[g],
                }
                for g, k in enumerate(annealed)
            ],
            "rules": "Nobody can buy an earlier start. Step-free groups always use level 1.",
            "note": "This is a proposal. It moves nobody. " + SIMULATION_NOTE,
        }
