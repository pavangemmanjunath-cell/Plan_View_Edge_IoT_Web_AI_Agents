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
Small helpers shared by the crowd visit planner tools.

Language models often send numbers as text, so every tool reads its numbers through whole_number().
A tool that cannot use its arguments returns {"ok": False, "reason": ...} and changes nothing.
"""

import asyncio
import math
from typing import Any
from typing import Dict
from typing import Optional
from typing import Union

from neuro_san.interfaces.coded_tool import CodedTool

SIMULATION_NOTE = "This is a simulation. It books, moves and controls nothing real."


def whole_number(value: Any, low: int, high: int) -> Optional[int]:
    """
    Reads a whole number from a tool argument.
    :param value: an int, a float with no fraction, or text such as "4000" or "4,000".
    :param low: the smallest value allowed.
    :param high: the largest value allowed.
    :return: the number, or None when it is missing, not whole, or out of range.
    """
    if isinstance(value, bool) or value is None:
        return None
    if isinstance(value, str):
        text = value.replace(",", "").replace("_", "").strip()
        if not text.lstrip("-").isdigit():
            return None
        value = int(text)
    if isinstance(value, float):
        if not value.is_integer():
            return None
        value = int(value)
    if not isinstance(value, int) or value < low or value > high:
        return None
    return value


def round_half_up(value: float) -> int:
    """Rounds like JavaScript's Math.round, so results match the browser version of these tools."""
    return math.floor(value + 0.5)


def clock(minutes: int) -> str:
    """Formats minutes after midnight as HH:MM."""
    return f"{minutes // 60:02d}:{minutes % 60:02d}"


def minutes_of(text: Any) -> Optional[int]:
    """Reads HH:MM as minutes after midnight, or returns None."""
    if not isinstance(text, str) or len(text.strip()) != 5 or text.strip()[2] != ":":
        return None
    hours = whole_number(text.strip()[:2], 0, 23)
    mins = whole_number(text.strip()[3:], 0, 59)
    if hours is None or mins is None:
        return None
    return hours * 60 + mins


def refuse(reason: str) -> Dict[str, Any]:
    """The answer of a tool that changed nothing."""
    return {"ok": False, "reason": reason}


class CrowdTool(CodedTool):
    """A coded tool whose work is plain, synchronous Python, run off the event loop."""

    async def async_invoke(self, args: Dict[str, Any], sly_data: Dict[str, Any]) -> Union[Dict[str, Any], str]:
        """Runs invoke() in a worker thread so a long plan never blocks other conversations."""
        return await asyncio.to_thread(self.invoke, args, sly_data)
