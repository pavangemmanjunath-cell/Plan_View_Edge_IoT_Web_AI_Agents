"""Append-only sales ledger in SQLite. Each record holds the hash of the one before, so any later change shows.

Same record format as web/src/ledger.js. The chain proves that records were not edited after the last published
hash. It does not prove that a sale was entered in the first place, so ticket scans and bank totals must be compared too.
"""
from __future__ import annotations
import hashlib, sqlite3, threading

ITEMS = {"open": 0, "plus": 200, "extended": 1000, "food": 50, "guide": 100, "donation": 1, "tour": 300, "lamp": 450, "book": 120, "cloth": 900}
GROUP = {"open": "Tickets", "plus": "Tickets", "extended": "Tickets", "food": "Food", "guide": "Guides", "donation": "Donations", "tour": "Video tours", "lamp": "Shop", "book": "Shop", "cloth": "Shop"}
COLS = ("n", "time", "order", "item", "qty", "amount", "prev", "hash")


def seal(r: dict) -> str:
    return hashlib.sha256("|".join(str(r[k]) for k in COLS[:-1]).encode()).hexdigest()


class Ledger:
    def __init__(self, path: str = ":memory:"):
        self.db, self.lock = sqlite3.connect(path, check_same_thread=False), threading.Lock()
        self.db.execute('CREATE TABLE IF NOT EXISTS sale(n INTEGER PRIMARY KEY, time TEXT, "order" TEXT, item TEXT, qty INTEGER, amount INTEGER, prev TEXT, hash TEXT)')

    def rows(self) -> list[dict]:
        return [dict(zip(COLS, r)) for r in self.db.execute("SELECT * FROM sale ORDER BY n")]

    def sell(self, order: str, time: str, lines: list[tuple[str, int]]) -> list[dict]:
        """Prices come from the server, never from the caller."""
        with self.lock, self.db:
            last = self.db.execute("SELECT n, hash FROM sale ORDER BY n DESC LIMIT 1").fetchone() or (0, "0")
            out = []
            for item, qty in lines:
                r = dict(n=last[0] + 1, time=time, order=order, item=item, qty=qty, amount=ITEMS[item] * qty, prev=last[1])
                r["hash"] = seal(r); self.db.execute("INSERT INTO sale VALUES (?,?,?,?,?,?,?,?)", [r[k] for k in COLS]); last = (r["n"], r["hash"]); out.append(r)
            return out

    def verify(self) -> int:
        """0 when every record is intact, otherwise the number of the first broken one."""
        prev = "0"
        for r in self.rows():
            if r["prev"] != prev or seal(r) != r["hash"]: return r["n"]
            prev = r["hash"]
        return 0

    def close_day(self) -> dict:
        rows, totals = self.rows(), {}
        for r in rows: totals[GROUP[r["item"]]] = totals.get(GROUP[r["item"]], 0) + r["amount"]
        bad = self.verify()
        return dict(ok=not bad, bad=bad, rows=len(rows), total=sum(totals.values()), by_source=totals, seal=rows[-1]["hash"] if rows else "0")
