"""Exact optimum of each pod problem, as a baseline for the annealers.

Reads benchmarks/results/pod-instances.json (written by `npm run bench`), solves each problem
as an integer program with SciPy's HiGHS solver, and writes benchmarks/results/exact-optimum.json.

    python -m pip install -r benchmarks/requirements.txt
    python benchmarks/exact_optimum.py

The integer program is the pod problem of web/src/anneal.js with its capacity as a hard rule:
    x[i, k] = 1 when train i takes option k (a five-minute start s and a rail level l)
    minimise   sum over i, k of (s - arrival of train i)^2 * x[i, k]
    subject to sum over k of x[i, k] = 1                    for every train i
               sum of the pod-minutes in each slot and level <= capacity
The annealers' score is the same sum of squared waits, so the two numbers can be compared directly.
"""

import json
import sys
import time
from pathlib import Path

import numpy as np
from scipy.optimize import Bounds, LinearConstraint, milp
from scipy.sparse import lil_matrix

HERE = Path(__file__).resolve().parent
RESULTS = HERE / "results"


def solve(instance):
    jobs, options = instance["jobs"], instance["options"]
    levels, slots, capacity = instance["levels"], instance["slots"], instance["capacity"]
    columns = [(i, s, l) for i, opts in enumerate(options) for s, l in opts]
    cost = np.array([(s - jobs[i]["arrives"]) ** 2 for i, s, _ in columns], dtype=float)

    one_each = lil_matrix((len(jobs), len(columns)))
    room = lil_matrix((slots * levels, len(columns)))
    for c, (i, s, l) in enumerate(columns):
        one_each[i, c] = 1
        for d, minutes in enumerate(jobs[i]["use"]):
            room[(s + d) * levels + l, c] += minutes

    start = time.perf_counter()
    result = milp(
        cost,
        integrality=np.ones(len(columns)),
        bounds=Bounds(0, 1),
        constraints=[
            LinearConstraint(one_each.tocsr(), 1, 1),
            LinearConstraint(room.tocsr(), -np.inf, capacity),
        ],
    )
    seconds = time.perf_counter() - start
    if not result.success:
        return {"case": instance["case"], "status": result.message, "seconds": round(seconds, 2)}
    return {
        "case": instance["case"],
        "status": "optimal",
        "optimumScore": int(round(result.fun)),
        "variables": len(columns),
        "seconds": round(seconds, 2),
    }


def main():
    source = RESULTS / "pod-instances.json"
    if not source.exists():
        sys.exit("Run `npm run bench` first: it writes benchmarks/results/pod-instances.json.")
    data = json.loads(source.read_text(encoding="utf-8"))
    rows = [solve(instance) for instance in data["instances"]]
    out = {"note": data["note"], "solver": "SciPy milp (HiGHS)", "results": rows}
    (RESULTS / "exact-optimum.json").write_text(json.dumps(out, indent=2) + "\n", encoding="utf-8")
    print("| People | Levels | Arrival | Optimum score | Variables | Seconds |")
    print("| --- | --- | --- | --- | --- | --- |")
    for r in rows:
        c = r["case"]
        print(f"| {c['people']} | {c['levels']} | {c['arrival']} | {r.get('optimumScore', r['status'])} "
              f"| {r.get('variables', '')} | {r['seconds']} |")


if __name__ == "__main__":
    main()
