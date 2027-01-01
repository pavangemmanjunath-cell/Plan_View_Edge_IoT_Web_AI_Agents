# Methodology

EqualView is a simulation. Every model below uses example values or stated assumptions, not data measured at a real place. The code of each model is named, so each statement here can be checked against it.

## Research objective

At places that draw very large crowds, separate organisations, such as the booking desk, the bus operators and the site gate, often plan to different numbers. The objective is to show, in working software, how each organisation's AI agent can keep **one shared hourly limit**, with a person confirming every change, and to measure what that limit costs and saves in a simulated day.

Two questions guide the models:

1. If everyone keeps one hourly limit, where does the waiting go, and how long is it?
2. Within one busy hour, how should pods be scheduled so that no level is overloaded and no group waits much longer than the others?

## Inputs

| Input | Example value | Where it is set |
| --- | --- | --- |
| Hourly limit | 4,000 people an hour in 18 open hours, 3,000 in 6 quieter hours | `web/src/queue.js` |
| Daily limit | 90,000 people | `web/src/queue.js` |
| Visitors in a day | 1,000 to 500,000, chosen by the user | Control desk, agents |
| Rail levels, entrances, seats per pod | 1 to 6 levels, 2 to 60 entrances, 4 to 6 seats | `web/src/engine.js` |
| Bus timetable | A made-up festival day: three starting points, 20 groups of buses on the half hour | `bus-desk/js/timetable.js` |
| Travel times to the gate | 25 to 40 minutes, by starting point | `bus-desk/js/timetable.js` |
| Road speed for travel advice | 35 km an hour (assumed) | `web/src/queue.js` |
| Energy constants | Pod mass, rolling resistance, drive efficiency, braking recovery, sun hours and others | `ENERGY` in `web/src/energy.js` |

## Data preparation

There is no external dataset. All inputs are constants in the code or values the user enters. The bus day is generated from a fixed table of groups, rounded to 70% of their listed size. See [Dataset](../README.md#dataset).

## Models and algorithms

### 1. Virtual queue (`web/src/queue.js`)

- Each hour has a limit. 2% of each hour is kept back for families who arrive late.
- A booking is refused with `{ ok: false, reason }` if the hour is full, and the quietest hours are offered instead.
- Pass codes use 23 letters and digits that do not look alike, with a check character, so one wrong character is always detected.
- `redistribute({ booked, arrived, dailyLimit })` is plain arithmetic: of the people who came without a booking for that day, the free places that day go to some, and the rest are offered another day.

### 2. Bus spacing (`Desk.space` in `bus-desk/js/timetable.js`)

- Arrivals are counted in 30-minute slots. Each slot may bring at most `floor(limit / 2 / 50)` buses of 50 seats.
- Buses are kept first come, first served: a group that does not fit waits at its starting point for the next slot with room.
- Output: the busiest hour before and after, the number of buses held, and their average and longest hold.

### 3. Gate queue (`gateDay` in `bus-desk/js/timetable.js`)

- A minute-by-minute fluid queue from 05:00 to 21:30. Each bus reaches the gate after its route's travel time. The buses of a group are spread evenly over its half hour.
- The gate lets in `limit / 60` people a minute: `queue(t) = max(0, queue(t-1) + arrivals(t) - limit/60)`.
- Output: the longest queue, when it happens, and the wait for the last person in it (`queue / (limit/60)` minutes).

### 4. Day simulation (`simulate` in `web/src/engine.js`, mirrored in `server/app/engine.py`)

- A deterministic discrete-event simulation with no random numbers. Every pod is followed from entrance to viewing bay to exit.
- Visitors arrive either evenly over the booked hours or by an assumed walk-in pattern.
- Each pod takes the first free boarding berth and the first free viewing bay. Set pauses close the bays twice a day.
- A quiet-time rule gives the longest free view, from 60 to 120 seconds, that still clears arrivals with 10% to spare.
- A test checks that the JavaScript and Python versions give the same results.

### 5. Pod planner for one busy hour (`web/src/anneal.js`)

**Problem.** `n` trains of 10 pods each arrive in a busy hour, either in three bus waves or steadily. Each train `i` has an arrival slot `a_i` (slots are five minutes) and needs `u_id` pod-minutes of viewing bay in slot `s+d` if it starts in slot `s`. Each train chooses one option `k = (s, l)`: a start slot `s` from `a_i` to `a_i + 6`, and a rail level `l`. Every fifth train carries elders or wheelchairs and may use level 1 only.

**Variables.** `x_ik = 1` if train `i` takes option `k`, otherwise 0.

**Objective.**

```text
minimise   sum_i sum_k (s_k - a_i)^2 x_ik  +  sum_{t,l} P(load_{t,l})
where      load_{t,l} = sum of u_id over the trains whose option puts day d of their use in slot t on level l
           P(v) = 30 ((v - C) / 10)^2  if v > C, otherwise 0,   with C = 24 bays x 5 minutes = 120 pod-minutes
subject to sum_k x_ik = 1 for every train i
```

The wait is squared so that no train is left waiting long to improve the average. The score reported is `sum (s - a_i)^2`, the wait part alone, in five-minute slots. A plan **fits** when no load is above `C`.

**Planners.**

| Planner | Function | Method |
| --- | --- | --- |
| First come, first served | `firstCome` | Trains in order of arrival take the first start and level with room |
| Simulated annealing | `anneal` | Starts from first come, first served. A move changes one train's option (40%) or swaps two trains' places (60%). Temperature falls exponentially from 6 to 0.25 over 400,000 steps. The best plan that fits is kept |
| Simulated quantum annealing | `quantumAnneal` | Path-integral Monte Carlo on an ordinary computer: 20 copies of the plan, coupled by a transverse-field term that fades to zero over 600,000 steps, at a fixed temperature of 0.03. The best plan that fits is kept. No quantum hardware is used |
| QUBO form | `podQubo` | The same problem as binary variables with pairwise costs, the input form of quantum annealers. Capacity is encoded with slack bits. Not solved in the repository |

`planPods` runs all three and returns the better of the two annealers. A fixed seed makes every answer repeatable.

### 6. Alarm-response planner (`web/src/dispatch.js`, mirrored in `server/app/dispatch.py`)

For up to four alarms at once, each alarm gets one of 3 lifts and one of 4 response teams. The cost weighs each alarm type by its urgency, the time until lift and team meet, a penalty for the wrong skill, and penalties for sharing a lift or a team. All `12^n` plans are compared, at most 20,736, so the answer is the exact optimum of that cost.

### 7. Energy estimate (`web/src/energy.js`)

- Energy per trip from simple physics: rolling resistance over a 320 m loop, climbing to the level, minus 55% recovered braking on the way down, with 80% drive efficiency.
- Before: every level runs all day. After: only the levels needed each hour run, the lowest first.
- Sun follows a half sine from 06:00 to 18:00. Wind is a constant average. CO₂ uses an assumed 0.7 kg for each kWh of grid power.

## Training and optimisation

No machine-learning model is trained. The only optimisation is the pod planner's annealing, described above, and the exhaustive search of the alarm planner.

## Inference and execution

The AI agents use a large language model chosen by the visitor or paid for by the site. The model only chooses which page function to call and phrases the answer. Every number comes from the functions above. See [architecture.md](architecture.md).

## Outputs

Each function returns JSON with the result and a note that it is a simulation. Changes are proposed, shown in a confirmation dialog, and applied only after the visitor says yes.

## Evaluation

| What | How | Where |
| --- | --- | --- |
| Rules always hold | Seeded random tests: 3,000 queue actions, 80 day builds, bus spacing at every limit from 2,000 to 10,000, the gate day from 2,500 to 10,000, 400 alarm drills against exhaustive search, energy days | `tests/simulation.test.mjs` |
| Pod planner quality | The score of first come, first served and both annealers, over 5 seeds and 5 problem sizes, against the exact optimum from an integer-program solver | [benchmarks/](../benchmarks/README.md) |
| Bus spacing | Busiest hour, gate wait, buses held and hold time at 16 limits | [benchmarks/](../benchmarks/README.md) |
| Numbers in the documents | Recomputed on every test run | `tests/documented-numbers.test.mjs` |
| Agents | A scripted model checks confirmations, refusals and the cross-site permission | `tests/e2e/agents.e2e.mjs` |
| Python and JavaScript agree | The same inputs through both engines | `server/tests/` |

## Baselines

- **First come, first served** is the baseline for both the pod planner and bus spacing.
- **The exact optimum** (SciPy's `milp`, HiGHS) is the reference for the pod planner.
- **"Send everyone at once"** is reported by `planPods` as the case with no planning. It does not fit in any of the benchmark cases.
- **The planned bus timetable** is the baseline for bus spacing.

## Metrics

- Pod planner: score (sum of squared waits in slots), average wait, longest wait, trains waiting 10 minutes or more, fullest level as a share of capacity, whether the plan fits, and run time.
- Bus spacing: people arriving in the busiest hour, longest gate queue and its wait, buses held, average and longest hold.
- Energy: kWh with all levels, kWh managed, share covered by sun and wind.

## Experimental configuration

- Seeds: `planPods` uses seed 1 for both annealers. The benchmarks use seeds 1 to 5. The simulation tests use `SIM_SEED`, by default 20270111.
- Step counts: 400,000 for simulated annealing and 600,000 for simulated quantum annealing, in both the website and the benchmarks.
- Problem sizes in the benchmarks: 2,000 people on 1 level, 4,000 on 2 levels in bus waves and steadily, 6,000 on 3 levels and 8,000 on 4 levels.

## Assumptions

- All limits, travel times, walking and ride times, the ticket mix, the arrival patterns and the energy constants are assumed example values.
- Every booking is used on its day, and visitors are told before they leave the base camp.
- Buses keep to their timetable once they leave. Roads and gates have no other disturbance.
- Arrivals in the pod problem are known for the hour being planned.

## Threats to validity

- **No real data.** None of the models has been calibrated or validated against a real site, so the results show how the methods behave, not what would happen at a real place.
- **Deterministic arrivals.** Real arrivals vary. The plans have no safety margin for that, beyond the 2% kept back each hour and the 10% in the quiet-time rule.
- **Small benchmark set.** Five problem sizes from one generator. Other shapes of demand may rank the planners differently.
- **The language model.** The agent tests use a scripted model. How well a given real model picks the right function is not measured here.
- **Single author.** The models, tests and benchmarks were written by the same person. Independent reproduction is welcome.
