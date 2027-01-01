# Roadmap

This roadmap lists what exists, what is planned, and what is only proposed. Items marked **Proposed** are ideas, not commitments.

## Current stable capabilities (v1.0.0)

- Two open agentic websites: EqualView, with seven agents, and the Arrival Bus Desk, with one. Both follow the Open Agentic Web Challenge specification and pass its Stage 1 conformance check.
- 35 page functions for the agents: 31 on EqualView and 4 on the bus desk. Nine EqualView reads and two bus desk reads are shared with other websites.
- A confirmation dialog before every change, and refusals that say why and change nothing.
- A virtual queue with hourly limits, bus spacing to an hourly limit, a day simulation, pod scheduling by simulated annealing and by simulated quantum annealing, an exact alarm-response planner, and an energy estimate.
- An embed script, a panel mode and a browser extension, so other websites can open EqualView's agents.
- An optional FastAPI server: AI gateway, the same planning model as the browser, and staff functions.
- Tests: unit, seeded simulation, documented-number, browser (Playwright) and server tests. Benchmarks against an exact optimum.

## Near-term improvements

- Host both websites and the server, and record the addresses in the README.
- Run the browser tests in continuous integration, not only on the developer's computer.
- Offer a second bus-spacing rule that checks only the rolling hour. Today's rule caps every half hour at half the hourly limit, so it holds buses even when no hour is over the limit. That keeps the gate wait short, but the site should be able to choose (see [benchmarks/README.md](benchmarks/README.md#bus-spacing)).
- Scale the step count of simulated quantum annealing with the size of the problem. At the website's fixed step count it finishes further from the optimum on larger problems than simulated annealing does (see [benchmarks/README.md](benchmarks/README.md#pod-planner)).
- Make the film scripts take their folders as arguments, not as paths of the computer they ran on.
- Send the proposed Crowd Visit Planner example to neuro-san-studio, after a discussion with its maintainers ([contrib/neuro-san-studio/](contrib/neuro-san-studio/README.md)).

## Research extensions

- **Proposed:** calibrate the crowd, walking and ride times with data from a site that agrees to share it, and measure the error of the simulation.
- **Proposed:** arrivals with random variation, and plans that stay within the limit with a stated probability.
- **Proposed:** solve the pod problem's QUBO form (`podQubo` in `web/src/anneal.js`) on quantum annealing hardware, and compare it with the exact optimum and both simulated annealers. No quantum hardware has been used so far.
- **Proposed:** agreements between more than two organisations, such as rail, parking and the site, each with its own agent and limit.
- **Proposed:** a user study with visitors and staff on whether the confirmation dialogs are understood.

## Community contributions welcome

- New baselines for the pod problem, such as greedy rules, tabu search or a time-limited exact solver.
- Tests for refusals and limits that the present tests miss.
- Accessibility review of both websites.
- Translations of the websites' text.
- Reproducing the benchmarks on other computers, and reporting the results in an issue.

## Long-term research direction

Study how independent organisations, each with its own AI agent, can agree on one shared safety limit while a person approves every change. The aim is a method that is open, tested and honest about its assumptions, which a real site could evaluate with its own data.
