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

from logging import getLogger
from typing import Any
from typing import Dict
from typing import Union

from coded_tools.industry.crowd_visit_planner.crowd_math import SIMULATION_NOTE
from coded_tools.industry.crowd_visit_planner.crowd_math import CrowdTool
from coded_tools.industry.crowd_visit_planner.crowd_math import refuse
from coded_tools.industry.crowd_visit_planner.crowd_math import whole_number

MOST = 1_000_000


class SurgeArithmetic(CrowdTool):
    """
    Works out what a daily visitor limit means on a day when more people come than were booked.
    Plain arithmetic, so the language model never has to do the sums itself.
    """

    def invoke(self, args: Dict[str, Any], sly_data: Dict[str, Any]) -> Union[Dict[str, Any], str]:
        """
        :param args: a dictionary with keys:
                "booked": people with a booking for the day.
                "arrived": people who came on the day.
                "daily_limit": the most people the place lets in on one day.
        :param sly_data: not used.
        :return: a dictionary with "ok" and either the split of the people or a "reason".
        """
        getLogger(self.__class__.__name__).debug("args: %s", args)
        booked = whole_number(args.get("booked"), 0, MOST)
        arrived = whole_number(args.get("arrived"), 0, MOST)
        limit = whole_number(args.get("daily_limit"), 1, MOST)
        if booked is None or arrived is None or limit is None or booked > limit:
            return refuse("Give whole numbers up to 1,000,000, with bookings not above the daily limit.")

        without = max(0, arrived - booked)
        same_day = min(without, limit - booked)
        return {
            "ok": True,
            "assumes": "Every booking is used that day, the limit is kept, and people are told before they travel.",
            "booked": booked,
            "arrived": arrived,
            "daily_limit": limit,
            "above_limit": max(0, arrived - limit),
            "came_without_a_booking_for_that_day": without,
            "offered_a_free_place_the_same_day": same_day,
            "offered_another_day": without - same_day,
            "note": SIMULATION_NOTE,
        }
