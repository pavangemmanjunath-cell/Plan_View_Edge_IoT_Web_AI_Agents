# Technical positioning

This document explains how EqualView's approach differs from common approaches, in terms that can be checked. It makes no claim that the approach is better in practice. That would need evidence from a real site, which does not exist yet.

## Existing approaches

| Approach class | Typical form |
| --- | --- |
| Online booking with daily quotas | A booking website sells or gives out a fixed number of places for each day or time slot |
| Separate operational planning | Transport operators, parking and the site each plan their own capacity and timetable |
| Crowd simulation | Agent-based or flow models used by planners before an event, not by visitors on the day |
| Chat assistants on websites | A language model answers questions, sometimes with access to the site's data |
| Multi-agent frameworks | Agents that call each other inside one organisation's server, such as Neuro SAN networks |
| Scheduling by metaheuristics | Simulated annealing and similar methods for timetabling and resource allocation |

## Limitations addressed

1. **Different numbers in different organisations.** When the booking desk, the buses and the gate plan separately, the crowd forms where their numbers disagree.
2. **Assistants that invent facts.** A language model asked about free places or rules may state numbers it did not look up.
3. **Agents that act without asking.** An agent that can book, change a timetable or switch a device can do harm if it misreads a request.
4. **Cross-organisation calls without consent.** One organisation's assistant contacting another's shares information the visitor may not expect to share.

## Approach implemented in this repository

- **One shared hourly limit** is the single number that the queue, the bus spacing and the pod planner all work to (`web/src/queue.js`, `bus-desk/js/timetable.js`, `web/src/anneal.js`).
- **Two independent organisations** each publish their own agent network as open data, on their own website. They agree through a cross-site call, not through a shared server.
- **Grounding in page functions.** Agents can state only numbers that a function returned. Business rules live in code, not in prompts.
- **A person confirms every change,** in a dialog that shows the details. Refusals say why and change nothing.
- **Consent before the cross-site call.** EqualView asks the bus desk only after the visitor presses **Allow**, and the bus desk shares reads only.
- **Agents run in the visitor's browser,** on the challenge's reference runtime, with a model the visitor chooses or the site pays for.
- **Pod scheduling by annealing in the browser,** with an exact optimum computed offline as a reference.

## Technical differences

| Common approach | Limitation | Approach here | Resulting difference |
| --- | --- | --- | --- |
| Daily booking quota | Arrivals can still bunch within the day | Hourly limit for the queue, the buses and the pods | Measured in simulation: at 4,000 an hour, the gate's longest wait falls from about 75 to about 2 minutes, with buses held at their start instead |
| Separate planning by each operator | No shared number | Each operator's agent reads the other's limit through an open cross-site call | The bus desk spaces its own timetable to the site's limit, on its own page |
| Free-text assistant | May invent numbers | 35 page functions, the same ones the buttons use | Every number an agent states can be traced to a function result |
| Agent acts directly | Harm from a misread request | Confirmation dialog for every change; refusals in code | Tested with a scripted model: a "no" changes nothing |
| Server-side agent network | Needs the operator's server | Runtime in the visitor's browser | The websites work as static files; the server is optional |
| Annealing alone | No measure of how good the plan is | Exact optimum from an integer-program solver as a reference | The gap to the optimum is reported (see [benchmarks](../benchmarks/README.md)) |

## Research hypothesis

If independent organisations each keep one shared hourly limit, through agents that use only grounded functions and ask a person before every change, then the waiting that would form as a crowd at the site can be moved to places where people can wait safely, such as home or the bus's starting point, at a cost in waiting time that can be stated in advance.

## Evidence currently available

- Simulation results with example values: bus spacing at 16 limits and the gate queue before and after (`benchmarks/results/bus-spacing.json`).
- Pod planning results on five synthetic problem sizes, compared with an exact optimum (`benchmarks/results/`).
- Seeded tests that the limits are never broken in thousands of random actions (`tests/simulation.test.mjs`).
- Browser tests with a scripted model that confirmations, refusals and the cross-site permission work (`tests/e2e/`).
- Stage 1 PASS of the Open Agentic Web Challenge's conformance checker on both websites, run locally.

## Evidence still required

- Any data from a real site: arrivals, bus timetables, gate rates, walking and ride times. **Not yet documented.**
- Whether visitors understand and accept the confirmation dialogs and the suggested times. **To be validated** with a user study.
- How reliably real language models choose the right function. **To be validated** with a real-model evaluation.
- Whether the gains hold when arrivals vary randomly. **To be validated.**
- Independent reproduction of the benchmarks. **Not yet documented.**

## Limitations

See [limitations.md](limitations.md). In short, this is a simulation with example values, tested by its author, and it has not been used at any real place.
