# Examples

## `quick-start.mjs`

EqualView's planning models in Node.js, with no browser, no server and no AI key. These are the same functions the website's buttons and AI agents call.

```shell
npm run example          # or: node examples/quick-start.mjs
```

It needs only Node.js 22 or newer. It runs in about a second, and its output is the same on every run:

```text
1. One daily limit (virtual queue)
----------------------------------
110,000 people came for 90,000 places, 70,000 of them booked.
Came without a booking: 40,000. Offered a free place the same day: 20,000. Offered another day: 20,000.

2. Bus spacing (Arrival Bus Desk)
---------------------------------
Busiest hour: 7,000 people arriving, spaced to 4,000.
Longest queue at the gate: 5,000 people for about 75 min, spaced: 133 people for about 2 min.
Cost of spacing: 358 buses wait at their start, 45 min on average, 90 min at most.

3. Pod plan for one busy hour (pod optimiser)
---------------------------------------------
109 trains of 10 pods, 1,372 possible start-and-level choices.
Score = sum of squared waits, lower is better: {
  firstComeFirstServed: 217,
  simulatedAnnealing: 196,
  simulatedQuantumAnnealing: 196
}
First come first served: 40 trains wait 10 min or more, average wait 5.7 min.
Plan used (simulated quantum annealing): 35 trains wait 10 min or more, average wait 5.4 min. Every level has room: true.

4. Energy plan (energy manager)
-------------------------------
All levels running all day: 3,143 kWh. Managed: 2,362 kWh (25% less).
Covered by sun and wind: 68%. From simple physics and assumed values. Not a measurement of any real system.

5. A refusal
------------
{
  ok: false,
  reason: '9000 people in one hour do not fit on 1 level, whatever the plan. Send fewer people or open more levels.'
}
```

All numbers come from a simulation with example values. Change the arguments in the file to try other limits, crowd sizes or levels.

## More

- The websites themselves: `npm start`, then open http://127.0.0.1:8080/. See [README.md](../README.md#installation).
- Calling EqualView's shared functions from another agentic website: [README.md](../README.md#reuse-the-crowd-service-on-your-own-site).
- The same models in Python, as Neuro SAN coded tools: [contrib/neuro-san-studio/](../contrib/neuro-san-studio/README.md).
