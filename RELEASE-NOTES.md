# EqualView release notes

Each release has its own section, newest first. The short list of changes is in [CHANGELOG.md](CHANGELOG.md).

---

# EqualView v1.0.0

**Release title:** EqualView v1.0.0: two agentic websites that share one hourly limit
**Tag:** `v1.0.0` · **Release date:** set on publication · **Licence:** Apache 2.0

## Overview

The first public release, prepared as the Stage 1 entry to the Open Agentic Web Challenge. **EqualView** is two open agentic websites run by two separate organisations, a visitor site and a bus company. Their AI agents keep one hourly limit for a crowded place. They run in the visitor's browser, use only grounded page functions, and ask the visitor before anything changes.

> A working simulation with example numbers. It is not connected to any real place, bus company or booking system, and nothing in it is certified, deployed or endorsed.

## Highlights

- **Two agentic websites, eight agents.**
  - EqualView, the visitor site, has seven agents: a coordinator, the virtual queue, the crowd planner, the pod optimiser, the energy manager, the safety dispatcher and the visitor helper.
  - The Arrival Bus Desk, a separate site and organisation, has one agent of its own.
- **Follows the open agentic web specification.**
  - Both networks are written in HOCON and published as data-only JSON, with `agent-manifest.json` and `links.json`, public with CORS open.
  - They run on the challenge's own browser runtime, unchanged.
  - EqualView calls the bus desk by its network URL, and only after the visitor presses **Allow**.
- **Grounded and safe.**
  - The agents call 35 page functions, 31 on EqualView and 4 on the bus desk: the same ones the buttons use. Business rules live in code, never in prompts.
  - Every change opens a confirmation dialog with the details.
  - A function that refuses says why, and changes nothing.
- **Bring your own AI model.** Connect Otari (US or EU) or OpenRouter, or paste any key. The key goes only to the model router. An optional FastAPI server can pay for visitors' calls instead.
- **Stage 1 conformance: PASS on both sites,** with the challenge's own `conformance/check_site.mjs`, run locally.
- **Measured against an exact optimum.** New benchmarks compare the pod planners with a proven optimum, and record bus spacing at 16 limits.

## New features

**Simulation desktop, the front page**
- A ten-chapter story plays over the live 3D model. It moves the camera, and its captions show numbers the page has just worked out, so the story changes when you change the crowd.
- A control desk below it:
  - crowd and build: visitor numbers, booked times or walk-in, rail levels and entrances;
  - sun, wind and grid power at the current hour, a power-cut drill and "grid back";
  - run, half speed or stop for each rail level;
  - safety drills.
- The Day planner, Virtual queue, Agents, Arrival Bus Desk, Control room, Pod records and Ask the agents tabs.

**Arrival Bus Desk**
- It opens on a **simulated day at the gate**:
  - buses leave three places, travel to the gate, and the people they bring wait there until the gate can let them in;
  - play, pause, three speeds and a time-of-day slider;
  - a dot for each busload, coloured by how long those people wait.
- The chat sits beside the simulation, with ready-made questions, and a link goes back to EqualView.

**EqualView's Arrival Bus Desk tab**
- Shows the bus desk's live day from the bus desk's own website. Only EqualView's address may frame it.
- Has buttons that put a question for the bus desk into EqualView's chat.

**EqualView agents on any website**
- **For travel agents and any website:** one line, `<script src="https://<EqualView>/embed.js" defer></script>`, adds an "ask the agents" button.
  - A click opens EqualView's agents in a small window of their own, on EqualView's address.
  - The button reads nothing from the host page.
  - `plugin.html` gives the line with the site's own address, and a Copy button.
- **For anyone:** a Chrome and Edge extension in `extension/`. One click, or Alt+Shift+E, opens the agents. It asks for no permissions.
- **Panel mode:** `?panel=1` shows only the chat, while the page's functions keep working underneath.

**Shared reads**
- Nine EqualView functions and two bus desk functions that any agentic website may call.

**Optional server**
- An AI gateway with per-answer, per-visitor and daily caps, the same planning model as the browser, and staff functions that need a staff key in public mode.

**Hosting**
- Vercel, with a `vercel.json` for each site, or Render, through `render.yaml`. The steps are in `docs/publish.md`.
- `npm run connect` writes every address: the manifests, the network, `web/config.js`, the bus desk's framing header and back link, and the extension's address.

## Research improvements

- **Bus spacing and the gate.** `gateDay()` in `bus-desk/js/timetable.js` models the queue at the gate minute by minute. At a limit of 4,000 people an hour:

  | Timetable | Worst moment at the gate |
  | --- | --- |
  | As planned | 5,000 people wait about 75 minutes |
  | Spaced to 4,000 an hour | 133 people wait about 2 minutes, while 358 buses wait at their start for 45 minutes on average |

- **Pod planning.** First come, first served, simulated annealing and simulated quantum annealing (path-integral Monte Carlo on an ordinary computer) plan one busy hour. The same problem is also written as a QUBO. No quantum hardware is used.
- **Energy.** For 2 lakh (200,000) visitors on 4 levels, resting quiet levels and recovering brake energy cut the estimated electricity from 3,143 to 2,362 kWh, 25% less. Sun and wind cover about 68% of the rest.

## Benchmark changes

New in this release: `benchmarks/run.mjs` (`npm run bench`), `benchmarks/exact_optimum.py`, and the recorded results in `benchmarks/results/`.

| Pod problem | Exact optimum | First come, first served | Simulated annealing (median of 5 seeds) | Simulated quantum annealing (median of 5 seeds) |
| --- | --- | --- | --- | --- |
| 2,000 people, 1 level, bus waves | 77 | 82 | 77 | 77 |
| 4,000 people, 2 levels, bus waves | 196 | 217 | 196 | 196 |
| 4,000 people, 2 levels, steady | 5 | 18 | 6 | 6 |
| 6,000 people, 3 levels, bus waves | 279 | 414 | 280 | 299 |
| 8,000 people, 4 levels, bus waves | 393 | 559 | 398 | 441 |

Scores are sums of squared waits in five-minute slots; lower is better. Simulated quantum annealing falls further from the optimum on the larger problems at the website's step count. The bus-spacing benchmark found that the half-hour cap holds buses even at limits no hour exceeds; that keeps the gate wait at about 1 minute. Details: [benchmarks/README.md](benchmarks/README.md).

## Documentation changes

- `README.md` reorganised: research problem, contributions, comparison, methodology, dataset, reproduction, benchmarks, citation.
- New: `docs/methodology.md`, `docs/novelty.md`, `docs/use-cases.md`, `docs/reproducibility.md`, `docs/limitations.md`, `docs/research-impact.md` and `docs/release-guide.md`.
- New: `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `SUPPORT.md`, `AUTHORS.md`, `ROADMAP.md` and `CHANGELOG.md`.
- `docs/architecture.md`: how each submission requirement is met, plus storage, dependencies and design decisions.
- `docs/neuro-san-studio.md`: EqualView in Neuro SAN terms, with a diagram in the shape of Neuro SAN's own.
- `docs/DEVPOST/`: the entry, field by field, with 16 gallery images at 3:2, a one-page PDF and a final checklist.
- `examples/` with a quick-start script, and `benchmarks/` with its own README.
- GitHub issue forms, a pull request template and Dependabot settings.

**Proposed contribution to neuro-san-studio (not yet sent).** `contrib/neuro-san-studio/` holds the Crowd Visit Planner, an industry network with AAOSA specialists, five Python coded tools and 12 tests. The pass code travels only in `sly_data`. Checked against `neuro-san` 0.7.32: tests pass, ruff is clean, pylint gives 10/10.

## Bug fixes

- A browser tries `localhost` on IPv6 first. The bus desk is now also served on `::1`, so its bridge answers the runtime's 10-second handshake in time.
- The browser tests wait for the chat and the 3D view before they act, and never send a message twice.
- Code comments pointed to `backend/app/`; they now point to `server/app/`.

## Reproducibility

| Suite | Command | Result |
| --- | --- | --- |
| Unit, seeded simulation and documented-number tests | `npm test` | 38 / 38 pass |
| Browser tests (Playwright) | `npm run test:e2e` | 23 / 23 pass |
| Server | `python -m pytest` in `server/` | 33 pass |
| Quick-start example | `npm run example` | Output matches `examples/README.md` |
| Benchmarks | `npm run bench`, `python benchmarks/exact_optimum.py` | Results in `benchmarks/results/` |
| Neuro SAN contribution | `pytest tests/coded_tools/industry/crowd_visit_planner`, with `neuro-san` 0.7.32 | 12 / 12 pass |
| The challenge's checker | `node conformance/check_site.mjs <site> --local-site --scripted-only` | Stage 1 PASS, both sites |

- The seeded simulation tests cover 3,000 random queue actions with no hourly limit ever broken, 80 random day builds, bus spacing at every limit from 2,000 to 10,000 with no bus lost, the gate day from 2,500 to 10,000, 400 random alarm drills checked against the exact answer, and energy days where every kWh is counted.
- The browser tests check the GUI on desktop and phone, the entry story and control desk, every tab, a pass booked, checked at the gate and cancelled, no blocked script, the bus desk's day and tab, the embed button on a stand-in travel site, and a booking through the panel window. A script stands in for the AI model, to test what a model must never decide on its own: dialogs, refusals, and asking before a partner is contacted.
- All models are deterministic or use fixed seeds. Step-by-step instructions: `docs/reproducibility.md`.

## Removed

- The "Earlier work" section of the EqualView page.
- Every mention of a real place of worship, a deity's name and news figures, from the websites, the film script, the film scene and the documents. `docs/problem-and-sources.md` keeps the research sources for the problem statement.
- `.zenodo.json`. Zenodo reads `CITATION.cff`, which now carries the author's ORCID.

## Known limitations

- All numbers are examples from a simulation. The pods and rails have not been engineered, and no result has been validated with data from a real place.
- Passes live in one browser tab. A real queue needs a server, sign-in and an audit.
- Headless Chrome without a GPU draws the 3D view in software, which can slow the partner bridge. The tests account for it. Chrome with a GPU is fine.
- The real-model check of the challenge's checker (P2) needs an Otari key, and has not been run.
- The browser tests and benchmarks run on the developer's computer, not in CI.
- The first cut of the demo video still names a real place from 0:12.5 to 0:23. It must be cut before it is uploaded. See `docs/DEVPOST/FINAL-CHECKLIST.md`. The video is not in the repository.

Full list: `docs/limitations.md`.

## Citation

Cite with `CITATION.cff`, or GitHub's **Cite this repository** button. A software DOI will be added after Zenodo archives this release.

## Contributors

- Pavan Manjunath (ORCID [0000-0002-2694-8807](https://orcid.org/0000-0002-2694-8807)): concept, design, code, tests, documentation and film.
- An AI coding assistant helped write the code. The concept, the design decisions and the review are the author's.

## License

Concept, design, text and code © 2026 Pavan Manjunath, under the Apache License 2.0. See `LICENSE` and `NOTICE`. It is built on the Open Agentic Web Challenge's browser runtime and scripts (cognizant-ai-labs/agentic-web), under Apache 2.0, with React, htm and three.js, and the Mukta and Baloo Tamma 2 fonts, each under its own licence.

## Full changelog

First release: see [CHANGELOG.md](CHANGELOG.md).
