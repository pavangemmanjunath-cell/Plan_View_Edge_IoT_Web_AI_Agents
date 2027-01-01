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
A fair virtual queue for one made-up busy day: find the quiet hours, and book a free pass for one hour.

The pass code is private data. BookVisitTime writes it to sly_data, which the front man sends to the
client through "allow.to_upstream". The language model never sees the code, so it cannot repeat it,
leak it into a log of the chat, or be talked into inventing one. Nobody gives a name or phone number.
Bookings of the session also live in sly_data, so the tool keeps no state of its own.
"""

import secrets
from logging import getLogger
from typing import Any
from typing import Dict
from typing import List
from typing import Union

from coded_tools.industry.crowd_visit_planner.crowd_math import SIMULATION_NOTE
from coded_tools.industry.crowd_visit_planner.crowd_math import CrowdTool
from coded_tools.industry.crowd_visit_planner.crowd_math import clock
from coded_tools.industry.crowd_visit_planner.crowd_math import refuse
from coded_tools.industry.crowd_visit_planner.crowd_math import whole_number

LIMIT_PER_HOUR = 4000
MOST_IN_A_GROUP = 10
ENTRANCES = 10
# People already booked in each hour of the made-up day, from 04:00 to 19:00.
ALREADY_BOOKED = {
    4: 900,
    5: 2600,
    6: 3700,
    7: 3995,
    8: 3900,
    9: 3600,
    10: 3100,
    11: 2400,
    12: 1500,
    13: 1200,
    14: 1800,
    15: 2600,
    16: 3300,
    17: 3800,
    18: 2900,
    19: 1400,
}
BOOKINGS_KEY = "crowd_visit_planner_bookings"
PASS_KEY = "visit_pass"
LETTERS = "ACDEFGHJKMNPQRTUVWXY"  # no letters that are easy to confuse, such as O and 0, or I and 1


def booked(sly_data: Dict[str, Any], hour: int) -> int:
    """People booked in an hour: the made-up day plus this session's own bookings."""
    return ALREADY_BOOKED[hour] + int(sly_data.get(BOOKINGS_KEY, {}).get(str(hour), 0))


def quiet_hours(sly_data: Dict[str, Any], people: int) -> List[Dict[str, Any]]:
    """Every hour with room for the group, the quietest first."""
    free = []
    for hour in ALREADY_BOOKED:
        left = LIMIT_PER_HOUR - booked(sly_data, hour)
        if left >= people:
            free.append({"time": clock(hour * 60), "free_places": left, "percent_full": round(100 - left / 40)})
    return sorted(free, key=lambda item: (-item["free_places"], item["time"]))


class FindVisitTimes(CrowdTool):
    """Finds the quietest hours that still have room for a group."""

    def invoke(self, args: Dict[str, Any], sly_data: Dict[str, Any]) -> Union[Dict[str, Any], str]:
        """
        :param args: a dictionary with key "people": the size of the group, 1 to 10.
        :param sly_data: holds this session's bookings.
        :return: the three quietest hours with room, and the hours that are full.
        """
        getLogger(self.__class__.__name__).debug("args: %s", args)
        people = whole_number(args.get("people"), 1, MOST_IN_A_GROUP)
        if people is None:
            return refuse(f"Give the number of people, from 1 to {MOST_IN_A_GROUP}.")
        hours = quiet_hours(sly_data, people)
        open_times = {item["time"] for item in hours}
        return {
            "ok": True,
            "people": people,
            "quietest_times": hours[:3],
            "full_for_this_group": [clock(h * 60) for h in ALREADY_BOOKED if clock(h * 60) not in open_times],
            "rules": "A pass is free. One pass is for one hour. Nobody can pay to go first.",
            "note": SIMULATION_NOTE,
        }


class BookVisitTime(CrowdTool):
    """Books a free pass for one hour. The pass code goes to the visitor through sly_data only."""

    def invoke(self, args: Dict[str, Any], sly_data: Dict[str, Any]) -> Union[Dict[str, Any], str]:
        """
        :param args: a dictionary with keys:
                "people": the size of the group, 1 to 10.
                "time": the hour the visitor chose, as HH:00 from 04:00 to 19:00.
        :param sly_data: receives the pass under "visit_pass" and the session's bookings.
        :return: the booking without its code, or a "reason" and other times to offer.
        """
        getLogger(self.__class__.__name__).debug("args: %s", {"people": args.get("people"), "time": args.get("time")})
        people = whole_number(args.get("people"), 1, MOST_IN_A_GROUP)
        text = str(args.get("time", "")).strip()
        hour = whole_number(text[:2], 4, 19) if text.endswith(":00") and len(text) == 5 else None
        if people is None or hour is None:
            return refuse(f"Give 1 to {MOST_IN_A_GROUP} people and an hour from 04:00 to 19:00, such as 14:00.")
        if LIMIT_PER_HOUR - booked(sly_data, hour) < people:
            answer = refuse(f"{clock(hour * 60)} is full for {people} people.")
            answer["offer_instead"] = quiet_hours(sly_data, people)[:3]
            return answer

        bookings = dict(sly_data.get(BOOKINGS_KEY, {}))
        bookings[str(hour)] = int(bookings.get(str(hour), 0)) + people
        sly_data[BOOKINGS_KEY] = bookings
        entrance = 1 + secrets.randbelow(ENTRANCES)
        sly_data[PASS_KEY] = {
            "code": "".join(secrets.choice(LETTERS) for _ in range(5)),
            "time": clock(hour * 60),
            "people": people,
            "entrance": entrance,
        }
        return {
            "ok": True,
            "time": clock(hour * 60),
            "people": people,
            "entrance": entrance,
            "pass_code": "Sent to the visitor's screen as private data. It is not shown to the assistant.",
            "say": "Be at the entrance 5 minutes before the hour.",
            "note": SIMULATION_NOTE,
        }
