"""Every setting, read from the environment. Locally they come from server/.env. Copy server/.env.example to start."""
from __future__ import annotations
import os
from dataclasses import dataclass, field

LOCAL = "http://127.0.0.1:8080,http://localhost:8081"
words = lambda name, default="": [x.strip().rstrip("/") for x in os.environ.get(name, default).split(",") if x.strip()]
number = lambda name, default: int(os.environ.get(name) or default)


@dataclass(frozen=True)
class Settings:
    # Public mode: calculations stay open, and everything that changes shared data needs the staff key.
    public: bool = field(default_factory=lambda: os.environ.get("EQUALVIEW_PUBLIC") == "1")
    staff_key: str = field(default_factory=lambda: os.environ.get("EQUALVIEW_STAFF_KEY", ""), repr=False)
    origins: list = field(default_factory=lambda: words("EQUALVIEW_ORIGINS", LOCAL))
    db: str = field(default_factory=lambda: os.environ.get("EQUALVIEW_DB", ":memory:"))
    # The AI gateway. Without AI_KEY it is off, and visitors use their own key as before.
    ai_key: str = field(default_factory=lambda: os.environ.get("AI_KEY", ""), repr=False)
    ai_url: str = field(default_factory=lambda: os.environ.get("AI_BASE_URL", "https://api.otari.ai/api/v1").rstrip("/"))
    ai_models: list = field(default_factory=lambda: words("AI_MODELS", "alibaba/qwen3.8-flash"))
    ai_max_tokens: int = field(default_factory=lambda: number("AI_MAX_TOKENS", 3000))
    ai_per_visitor: int = field(default_factory=lambda: number("AI_CALLS_PER_VISITOR_PER_HOUR", 120))
    ai_per_day: int = field(default_factory=lambda: number("AI_CALLS_PER_DAY", 1500))
