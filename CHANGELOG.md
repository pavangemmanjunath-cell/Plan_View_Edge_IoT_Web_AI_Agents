# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html). The full notes for each release are in [release-notes/](release-notes/v1.0.0.md).

## [Unreleased]

### Added

- An Energy KPIs table in the README: electricity with and without the energy plan, the share from sun and wind, the CO2 avoided, and the power-cut figures for 1 lakh and 2 lakh visitors, with a test that checks every figure against the code.
- The Zenodo DOI [10.5281/zenodo.25862473](https://doi.org/10.5281/zenodo.25862473) in the README, `CITATION.cff` and the release notes, with a BibTeX entry.
- A link to the walkthrough video on YouTube.
- `journey_notifier`, a new agent with `track_journey` and `send_journey_updates`: it follows a family from the security scan to the exit pod and sends the journey start and end, any pod fault (with a spare pod), the whole visit time and the CO2 the electric pod saved to a sample phone. A new **My journey** tab shows the stages, the visit start and end times and the phone. A simulation: no real phone or message.
- A **Connect your AI model** page (`connect.html`) on both sites: a key from any OpenAI-compatible provider, kept for the tab only or in an encrypted vault (AES-GCM, PBKDF2 600,000 rounds) that needs a passphrase, with a test button and "Forget my key".
- Lingo Bridge, another team's translation network, as a second partner network, after the visitor allows it.
- The sites are hosted on Vercel, with live links in the README.
- A README section on edge IoT, solar and wind energy and pod monitoring, and real-model test results.

- `ADOPTING.md`: the Open Agentic Web framework, which Cognizant project runs where (agentic-web, neuro-san, neuro-san-studio), where a visitor's AI key is kept, and five ways to adopt EqualView, with code.
- `npm run new-function`: adds a new agent function to `site-actions.js`, the manifest, the agent's tools and, for a change, the dialog, then tests check it.
- The proposed neuro-san-studio example was run in neuro-san-studio with a real model.

### Fixed

- A browser test that checked a tab before it had rendered.
- The Agents tab stopped the page when an agent it did not show started working. It now shows the journey agent, and ignores any agent it does not know.

## [1.0.0] - 2027-01-01

First public release: GitHub release `Release_v01`, archived on Zenodo as [10.5281/zenodo.25862473](https://doi.org/10.5281/zenodo.25862473).

### Added

- Two open agentic websites: EqualView (`web/`, seven agents, 31 page functions) and the Arrival Bus Desk (`bus-desk/`, one agent, 4 page functions). Both follow the Open Agentic Web Challenge specification.
- A cross-site call: EqualView asks the bus desk by its network address, only after the visitor allows it.
- Shared reads: nine EqualView functions and two bus desk functions that any agentic website may call.
- The Simulation desktop entry page: a ten-chapter story over the live 3D view, and a control desk.
- The bus desk's simulated day at the gate, and EqualView's Arrival Bus Desk tab.
- Virtual queue with hourly and daily limits, passes, a gate check and travel advice.
- Pod scheduling for one busy hour by first come, first served, simulated annealing and simulated quantum annealing on an ordinary computer, and the same problem as a QUBO.
- An exact alarm-response planner for up to four alarms at once.
- An energy estimate with sun and wind, and a power-cut plan.
- `embed.js`, `plugin.html`, panel mode (`?panel=1`) and a Chrome and Edge extension in `extension/`.
- An optional FastAPI server: AI gateway with limits, the planning model of the browser, and staff functions.
- `examples/quick-start.mjs` (`npm run example`): the planning models in Node, with no browser, server or key.
- `benchmarks/` (`npm run bench`, `benchmarks/exact_optimum.py`): the pod planners against an exact optimum, and bus spacing at 16 limits, with recorded results.
- `tests/documented-numbers.test.mjs`: the numbers quoted in the documents must match the code.
- `contrib/neuro-san-studio/`: a proposed example network for Cognizant's neuro-san-studio, with five Python coded tools and 12 tests. Not yet sent.
- Community and research files: `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `SUPPORT.md`, `AUTHORS.md`, `ROADMAP.md`, this changelog, and `ARCHITECTURE.md` with diagrams of how the web agents work, the frameworks used and a glossary.
- GitHub issue forms, a pull request template and Dependabot settings.

### Changed

- `CITATION.cff` is now the only citation and Zenodo metadata file, with the author's ORCID.
- The test workflow is now `.github/workflows/ci.yml`, and it also runs the quick-start example.
- `package.json` version set to 1.0.0, to match the planned release.

### Removed

- `.zenodo.json`. Zenodo reads `CITATION.cff` instead. When both exist, Zenodo uses `.zenodo.json`, so keeping both would risk two different records.

### Security

- Both pages have a Content Security Policy that allows scripts only from the site itself. The import map's hash is pinned and tested.
- The site's AI key exists only on the server. The gateway allows only the two sites' origins, and caps each answer, each visitor and each day.
