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

import asyncio
from unittest import TestCase

from coded_tools.industry.crowd_visit_planner.bus_spacer import BusSpacer
from coded_tools.industry.crowd_visit_planner.surge_arithmetic import SurgeArithmetic


class TestSurgeArithmetic(TestCase):
    """The daily limit sums."""

    def test_split(self) -> None:
        """People without a booking get the free places that day first, then another day."""
        result = SurgeArithmetic().invoke({"booked": 70000, "arrived": "110,000", "daily_limit": 90000}, {})
        self.assertTrue(result["ok"])
        self.assertEqual(result["above_limit"], 20000)
        self.assertEqual(result["came_without_a_booking_for_that_day"], 40000)
        self.assertEqual(result["offered_a_free_place_the_same_day"], 20000)
        self.assertEqual(result["offered_another_day"], 20000)

    def test_refuses(self) -> None:
        """Bad numbers are refused with a reason, not an exception."""
        for args in (
            {},
            {"booked": 100, "arrived": 50, "daily_limit": 10},
            {"booked": 1.5, "arrived": 2, "daily_limit": 9},
        ):
            result = SurgeArithmetic().invoke(args, {})
            self.assertFalse(result["ok"])
            self.assertIn("reason", result)


class TestBusSpacer(TestCase):
    """Spacing the made-up festival day gives the same numbers as the browser version in EqualView."""

    def test_made_up_day(self) -> None:
        """At 4000 people an hour the busiest hour drops from 7000 to 4000 and the gate queue almost goes away."""
        result = BusSpacer().invoke({"limit_per_hour": 4000}, {})
        self.assertTrue(result["ok"])
        self.assertTrue(result["every_bus_fits"])
        self.assertEqual(result["busiest_hour_before"], {"from": "07:30", "people_arriving": 7000})
        self.assertEqual(result["busiest_hour_after"], {"from": "08:00", "people_arriving": 4000})
        self.assertEqual(result["buses_held"], 358)
        self.assertEqual(result["average_hold_minutes"], 45)
        self.assertEqual(result["longest_hold_minutes"], 90)
        before, after = result["longest_gate_queue_before"], result["longest_gate_queue_after"]
        self.assertEqual(before, {"at": "08:29", "people_waiting": 5000, "wait_minutes": 75})
        self.assertEqual(after, {"at": "17:15", "people_waiting": 133, "wait_minutes": 2})

    def test_never_worse(self) -> None:
        """Whatever the limit, spacing never makes the gate queue longer."""
        for limit in range(2500, 10001, 500):
            result = BusSpacer().invoke({"limit_per_hour": limit}, {})
            before = result["longest_gate_queue_before"]["people_waiting"]
            self.assertLessEqual(result["longest_gate_queue_after"]["people_waiting"], before)

    def test_own_buses(self) -> None:
        """A visitor's own buses are planned, and bad ones are refused."""
        buses = [{"from": "North", "time": "09:00", "buses": 60}, {"from": "South", "time": "09:00", "buses": 60}]
        result = BusSpacer().invoke({"limit_per_hour": 3000, "buses": buses}, {})
        self.assertTrue(result["ok"])
        self.assertEqual(result["busiest_hour_after"]["people_arriving"], 3000)
        off_the_half_hour = [{"time": "09:10", "buses": 5}]
        self.assertFalse(BusSpacer().invoke({"limit_per_hour": 3000, "buses": off_the_half_hour}, {})["ok"])
        self.assertFalse(BusSpacer().invoke({"limit_per_hour": 100}, {})["ok"])

    def test_async_invoke(self) -> None:
        """neuro-san calls async_invoke, which gives the same answer as invoke."""
        self.assertEqual(
            asyncio.run(BusSpacer().async_invoke({"limit_per_hour": 4000}, {})),
            BusSpacer().invoke({"limit_per_hour": 4000}, {}),
        )
