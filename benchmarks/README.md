# Benchmarks

These benchmarks measure EqualView's two planning models on **synthetic problems from the simulation**. They compare methods with each other and with an exact optimum. They are not measurements of any real place, bus company or crowd.

| File | What it does |
| --- | --- |
| `run.mjs` | Runs the pod planners and bus spacing, prints tables, and writes `results/pod-planner.json`, `results/bus-spacing.json` and `results/pod-instances.json` |
| `exact_optimum.py` | Solves each pod problem in `results/pod-instances.json` exactly, as an integer program, and writes `results/exact-optimum.json` |
| `requirements.txt` | NumPy and SciPy, for `exact_optimum.py` only |
| `results/` | The recorded results quoted below |

## Commands

```shell
npm run bench                                        # about 6 seconds
python -m pip install -r benchmarks/requirements.txt
python benchmarks/exact_optimum.py                   # about 2 seconds of solving
```

`npm test` checks that the recorded bus-spacing results still match the code, and that no recorded pod score is below the exact optimum.

## Environment of the recorded results

| | |
| --- | --- |
| Date | 1 January 2027 |
| EqualView | v1.0.0 (unreleased) |
| Node.js | v24.20.0 |
| Python, SciPy | 3.13.5, SciPy 1.18.1 (HiGHS) |
| Computer | Windows 11, x64, 13th Gen Intel Core i7-1355U |

The scores are deterministic and should be identical on any computer. Run times will differ.

## Pod planner

**Objective.** Plan one busy hour of pod trains: each train gets a five-minute start and a rail level. Minimise the sum of squared waits, with no level above its viewing-bay capacity and the trains of elders and wheelchair users on level 1. The code is `podProblem`, `firstCome`, `anneal`, `quantumAnneal` and `podCost` in `web/src/anneal.js`: the wait of each train is squared, a level over its capacity is penalised, and a plan fits when no level is over.

**Methods.**
- **First come, first served (FCFS):** the baseline.
- **Simulated annealing (SA):** 400,000 steps, seeds 1 to 5.
- **Simulated quantum annealing (SQA):** path-integral Monte Carlo on an ordinary computer, 20 copies, 600,000 steps, seeds 1 to 5. No quantum hardware.
- **Exact optimum:** SciPy `milp` (HiGHS), proven optimal.

The step counts are the ones the website uses.

**Metric.** The score is the sum of squared waits in five-minute slots. Lower is better. Every plan below fits: no level goes above capacity.

| People in the hour | Levels | Arrival | Trains | Choices | Exact optimum | FCFS | SA best / median / worst | SQA best / median / worst |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2,000 | 1 | bus waves | 54 | 378 | 77 | 82 | 77 / 77 / 77 | 77 / 77 / 77 |
| 4,000 | 2 | bus waves | 109 | 1,372 | 196 | 217 | 196 / 196 / 202 | 196 / 196 / 198 |
| 4,000 | 2 | steady | 109 | 1,356 | 5 | 18 | 5 / 6 / 12 | 6 / 6 / 7 |
| 6,000 | 3 | bus waves | 163 | 2,961 | 279 | 414 | 279 / 280 / 291 | 290 / 299 / 301 |
| 8,000 | 4 | bus waves | 217 | 5,173 | 393 | 559 | 393 / 398 / 399 | 438 / 441 / 444 |

**Median gap to the exact optimum, and median run time.**

| Case | FCFS gap | SA gap | SQA gap | SA time | SQA time | Exact solver time |
| --- | --- | --- | --- | --- | --- | --- |
| 2,000, 1 level | 6.5% | 0.0% | 0.0% | 131 ms | 212 ms | 0.04 s |
| 4,000, 2 levels, bus waves | 10.7% | 0.0% | 0.0% | 123 ms | 219 ms | 0.32 s |
| 4,000, 2 levels, steady | 260% (18 vs 5) | 20% (6 vs 5) | 20% (6 vs 5) | 64 ms | 105 ms | 0.16 s |
| 6,000, 3 levels | 48.4% | 0.4% | 7.2% | 66 ms | 111 ms | 0.36 s |
| 8,000, 4 levels | 42.2% | 1.3% | 12.2% | 69 ms | 119 ms | 0.68 s |

**What the results show.**
- Both annealers improve on FCFS in every case. SA's median is within 1.3% of the optimum in the bus-wave cases.
- At the website's fixed step counts, SQA falls further behind as the problem grows: 7.2% above the optimum with 3 levels and 12.2% with 4. The website uses whichever annealer scores better, so its plan is SA's in those cases.
- The longest wait is 15 minutes in most plans, FCFS included. The objective spreads the waiting, so fewer trains wait long, but it does not shorten the single longest wait. In the sample hour, 40 trains wait 10 minutes or more under FCFS and 35 under the website's plan.
- At these sizes, the exact solver is fast. The annealers are used because they run in the visitor's browser with no solver and no server, not because they are faster. This benchmark gives no evidence of any quantum advantage, and none is claimed.

## Bus spacing

**Objective.** On the made-up festival day, hold buses at their starting points so that the gate is never sent more people than its hourly limit. **Baseline:** the planned timetable. **Method:** `Desk.space`, first come, first served, at most `limit / 2` people for each half hour. **Gate model:** `gateDay`, a minute-by-minute queue at the gate.

| Limit (people an hour) | Busiest hour, planned → spaced | Longest gate wait, planned → spaced | Buses held | Average hold |
| --- | --- | --- | --- | --- |
| 2,500 | 7,000 → 2,500 | 208 → 2 min | 551 | 102 min |
| 3,000 | 7,000 → 3,000 | 138 → 1 min | 518 | 69 min |
| 3,500 | 7,000 → 3,500 | 97 → 2 min | 406 | 53 min |
| 4,000 | 7,000 → 4,000 | 75 → 2 min | 358 | 45 min |
| 5,000 | 7,000 → 5,000 | 54 → 1 min | 269 | 40 min |
| 6,000 | 7,000 → 6,000 | 40 → 1 min | 226 | 34 min |
| 7,000 | 7,000 → 7,000 | 30 → 1 min | 186 | 30 min |
| 8,000 | 7,000 → 7,000 | 23 → 1 min | 148 | 30 min |
| 10,000 | 7,000 → 7,000 | 12 → 1 min | 88 | 30 min |

All 16 limits from 2,500 to 10,000, in steps of 500, are in `results/bus-spacing.json`. No bus is left without a slot at any of them.

**What the results show.**
- Spacing moves the wait from a crowd at the gate to the buses' starting points. At 4,000 an hour, the longest gate wait falls from about 75 minutes to about 2, and 358 buses wait 45 minutes on average before they leave.
- **A trade-off found by this benchmark:** the rule caps every half hour at half the hourly limit. So at limits of 7,000 and above, where no hour of the planned day is over the limit, it still holds 88 to 186 buses for 30 minutes. Those holds are what keep the gate wait at about 1 minute, because one half hour can still bring more than half the hourly limit. A rule that checks only the rolling hour would hold fewer buses but let longer gate queues form. Which is better is a choice for the site. Offering both is listed in [ROADMAP.md](../ROADMAP.md).

## Limitations

- Synthetic problems from one generator, with a fixed seed. Real demand may rank the methods differently.
- Five pod problem sizes and one bus day.
- Run times are from one laptop and include no repeated-measurement statistics.
- The exact optimum is for the same model as the annealers. It says nothing about how good the model is for a real site.
