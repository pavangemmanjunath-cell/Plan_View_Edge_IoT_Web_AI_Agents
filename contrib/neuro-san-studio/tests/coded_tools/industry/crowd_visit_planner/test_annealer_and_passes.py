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

from unittest import TestCase

from coded_tools.industry.crowd_visit_planner.departure_annealer import DepartureAnnealer
from coded_tools.industry.crowd_visit_planner.visit_pass_desk import BookVisitTime
from coded_tools.industry.crowd_visit_planner.visit_pass_desk import FindVisitTimes


class TestDepartureAnnealer(TestCase):
    """The annealed plan is never worse than first come first served, and keeps its rules."""

    def test_bus_waves(self) -> None:
        """Three bus waves on two levels: annealing shortens the waits and every level stays within its size."""
        result = DepartureAnnealer().invoke({"people": 4000, "levels": 2, "arrival": "buses"}, {})
        self.assertTrue(result["ok"])
        self.assertTrue(result["annealed"]["fits"])
        self.assertLessEqual(result["annealed"]["score"], result["first_come_first_served"]["score"])
        self.assertTrue(all(row["level"] == 1 for row in result["plan"] if row["step_free"]))
        self.assertTrue(all(row["starts_minute"] >= row["arrives_minute"] for row in result["plan"]))

    def test_same_answer(self) -> None:
        """The same question always gets the same plan."""
        args = {"people": 3000, "levels": 3, "arrival": "steady"}
        self.assertEqual(DepartureAnnealer().invoke(args, {}), DepartureAnnealer().invoke(dict(args), {}))

    def test_refuses(self) -> None:
        """Too many people for the levels, or bad arguments, are refused."""
        self.assertFalse(DepartureAnnealer().invoke({"people": 9000, "levels": 1}, {})["ok"])
        self.assertFalse(DepartureAnnealer().invoke({"people": 10}, {})["ok"])
        self.assertFalse(DepartureAnnealer().invoke({"people": 4000, "arrival": "vip"}, {})["ok"])


class TestVisitPassDesk(TestCase):
    """The pass code goes to sly_data only."""

    def test_find_and_book(self) -> None:
        """Booking fills the hour, and the code is never in the answer the language model reads."""
        sly_data: dict = {}
        found = FindVisitTimes().invoke({"people": 4}, sly_data)
        self.assertTrue(found["ok"])
        self.assertEqual(found["quietest_times"][0]["time"], "04:00")
        self.assertEqual(found["full_for_this_group"], [])
        self.assertEqual(FindVisitTimes().invoke({"people": 10}, sly_data)["full_for_this_group"], ["07:00"])

        booked = BookVisitTime().invoke({"people": 4, "time": "13:00"}, sly_data)
        self.assertTrue(booked["ok"])
        code = sly_data["visit_pass"]["code"]
        self.assertEqual(len(code), 5)
        self.assertNotIn(code, str(booked))
        self.assertEqual(sly_data["crowd_visit_planner_bookings"], {"13": 4})

    def test_full_hour(self) -> None:
        """A full hour is refused with other times to offer, and nothing is booked."""
        sly_data: dict = {}
        result = BookVisitTime().invoke({"people": 10, "time": "07:00"}, sly_data)
        self.assertFalse(result["ok"])
        self.assertEqual(len(result["offer_instead"]), 3)
        self.assertEqual(sly_data, {})

    def test_refuses(self) -> None:
        """Bad sizes and hours are refused."""
        self.assertFalse(FindVisitTimes().invoke({"people": 11}, {})["ok"])
        self.assertFalse(BookVisitTime().invoke({"people": 2, "time": "03:00"}, {})["ok"])
        self.assertFalse(BookVisitTime().invoke({"people": 2, "time": "13:30"}, {})["ok"])
