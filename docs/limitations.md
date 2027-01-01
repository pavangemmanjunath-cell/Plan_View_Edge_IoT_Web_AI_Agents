# Limitations

EqualView is a simulation with example values. It is not connected to a real place, bus company or booking system. Nothing in it is certified, deployed or endorsed.

## Scientific limitations

- No result has been validated against a real site. The results show how the methods behave in the simulation, not what would happen at a real place.
- The research hypothesis in [novelty.md](novelty.md) has been tested only in simulation.
- The models, tests and benchmarks were written by one person, and have not been reproduced independently.

## Data limitations

- There is no real data. Limits, timetables, travel times, walking and ride times, ticket mix, arrival patterns and energy constants are all assumed.
- The bus day is made up, with three starting points and 20 groups of buses.
- Passes hold no name or identity number. This protects privacy, but it means the two-pass limit counts one browser and does not stop a determined reseller.

## Model limitations

- **Virtual queue.** Passes live in one browser tab. A real queue needs a server, sign-in and an audit.
- **Travel advice.** It uses distance and an assumed 35 km an hour, and knows nothing about live traffic.
- **Bus spacing.** It holds buses first come, first served, and caps every half hour at half the hourly limit. So it holds buses even when no hour is over the limit (see [benchmarks](../benchmarks/README.md#bus-spacing)). It assumes buses keep to the timetable once they leave.
- **Gate queue.** A fluid model with a constant gate rate. It has no walking distances, no groups that stay together and no variation.
- **Day simulation.** Deterministic, with fixed arrival patterns and no random variation.
- **Pod planner.** Arrivals in the hour are assumed known. The objective spreads waiting but does not shorten the single longest wait. Simulated quantum annealing at the website's step count is 7% to 12% above the optimum on the two largest benchmark problems. No quantum hardware is used, and no quantum speed-up is claimed.
- **Alarm planner.** Exact only for the stated cost, and only for up to four alarms at once. Team times and weights are assumed.
- **Energy estimate.** Simple physics with assumed values. CO₂ uses an assumed 0.7 kg for each kWh of grid power, and counts running the site only. No device is connected.
- **AI agents.** A language model can still misread a request. That is why facts come from functions and changes need a "yes". How reliably a given real model picks the right function has not been measured.

## Generalisation limitations

- The example values describe one kind of place: a hill site reached by bus, with pod rails to viewing levels. Other places need their own values, and possibly other models.
- The benchmarks use five pod problem sizes from one generator and one bus day.

## Computational limitations

- The annealers run in the visitor's browser: about 0.1 to 0.3 seconds each on a laptop for the benchmark sizes. Much larger problems would be slower.
- The alarm planner compares every plan, at most 20,736, so it is limited to four alarms.
- In headless Chrome without a GPU, the software-drawn 3D view can slow the bus desk's bridge frame.

## Security and privacy considerations

- The visitor's own AI key stays in the browser and goes only to the provider the visitor chose. On a local computer it is also kept in a cookie, so a key with a low spending limit should be used.
- The site's AI key exists only on the server. A script outside a browser can fake its origin, so the daily cap and a hard spending limit at the provider are the real protection.
- The server's staff functions need a staff key in public mode. The default database is in memory.
- See [SECURITY.md](../SECURITY.md).

## Deployment limitations

- The free tier of some hosts puts the server to sleep after a quiet period, so the first chat after it can take about a minute.
- The websites must be on two different addresses, because the challenge is about two organisations.
- The bus desk's framing header and the agents' addresses must be set with `npm run connect` before hosting.
- It is not designed for production use or for real safety decisions.

## Areas requiring further validation

- Calibration with real data from a site that agrees to share it.
- Plans that stay within the limit when arrivals vary randomly.
- A user study of the confirmation dialogs and the suggested times.
- An evaluation of real language models choosing the right function.
- The challenge's real-model conformance check (P2), which needs an Otari key.
- Independent reproduction of the benchmarks.
