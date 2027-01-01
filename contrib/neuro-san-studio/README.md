# Contribution to neuro-san-studio: Crowd Visit Planner

This folder is a proposed contribution to
[cognizant-ai-lab/neuro-san-studio](https://github.com/cognizant-ai-lab/neuro-san-studio), by Pavan Manjunath.
Its paths match the upstream repository, so you can copy it over a fork as it is.
It is not part of the EqualView websites, and nothing in EqualView loads it.

[ARCHITECTURE.md](../../ARCHITECTURE.md#4-the-agents) explains how EqualView maps onto Neuro SAN, and why this
contribution is the part that is new.

## What is in it

| Path in the fork | What it is |
|---|---|
| `registries/industry/crowd_visit_planner.hocon` | The agent network: a front man, three AAOSA specialists and five coded tools |
| `coded_tools/industry/crowd_visit_planner/visit_pass_desk.py` | `FindVisitTimes`, `BookVisitTime`: a free virtual queue. The pass code goes only into `sly_data` |
| `coded_tools/industry/crowd_visit_planner/surge_arithmetic.py` | `SurgeArithmetic`: what a daily limit means on a surge day |
| `coded_tools/industry/crowd_visit_planner/bus_spacer.py` | `BusSpacer`: holds buses at their start so the gate stays calm, and runs the gate queue minute by minute |
| `coded_tools/industry/crowd_visit_planner/departure_annealer.py` | `DepartureAnnealer`: one busy hour of departures by simulated annealing, compared with first come first served |
| `coded_tools/industry/crowd_visit_planner/crowd_math.py` | Shared helpers, and `CrowdTool`, which runs each tool off the event loop |
| `tests/coded_tools/industry/crowd_visit_planner/` | 12 unit tests |
| `docs/examples/industry/crowd_visit_planner.md` | The example page, in the format of the other industry examples |
| `HEADER.txt` | The licence header the upstream project puts on every source file. Not copied into the fork |

The tools need no extra packages, call no network and keep no state of their own. Fixed seeds make the same question
give the same answer.

## What was checked

All of this ran on 1 January 2027 against `neuro-san==0.7.32`, the version upstream pins, on Python 3.13:

| Check | Result |
|---|---|
| `pytest tests/coded_tools/industry/crowd_visit_planner` | 12 passed, 98% line coverage |
| `ruff format --check` and `ruff check` (v0.11.12, upstream `pyproject.toml`) | clean |
| `pylint coded_tools tests` (upstream settings, fail-under 10) | 10.00/10 |
| neuro-san `AgentNetworkRestorer` on the HOCON | restores; the front man is `visit_planner` |
| neuro-san `ManifestNetworkValidator` and `LintNetworkValidator` | no errors, no warnings |
| `BusSpacer` against the JavaScript bus desk in EqualView | the same numbers: busiest hour 7,000 → 4,000, gate queue 5,000 people (75 min) → 133 people (2 min) |

| A live conversation in neuro-san-studio, with a real model (Claude Haiku 5.5 through `langchain-anthropic`, the tester's own key in an environment variable) | One four-part question reached all three specialists. `SurgeArithmetic`, `FindVisitTimes` and `BusSpacer` ran; `DepartureAnnealer` asked for the arrival pattern first. Bus spacing: busiest hour 7,000 → 3,900, gate queue 5,001 people (75 min) → 83 people (1 min), 365 buses held |

On Windows, set `AGENT_TOOL_PATH=coded_tools` (without the trailing slash the Makefile uses on Linux and macOS), or
neuro-san cannot find the coded tools. To try it from the command line instead of nsflow:

```bash
export AGENT_MANIFEST_FILE=registries/manifest.hocon AGENT_TOOL_PATH=coded_tools PYTHONPATH=.
python -m neuro_san.client.agent_cli --connection direct --agent industry/crowd_visit_planner
```

Run it again with your own key before you open the pull request (step 5 below).

## How to contribute it

CONTRIBUTING.md asks for a Discussion before a new idea, so start there.

1. **Open a Discussion** in the upstream repository, under Ideas. You can paste this:

   > **Proposal: a Crowd Visit Planner industry example (AAOSA, coded tools, sly_data)**
   >
   > I would like to add `registries/industry/crowd_visit_planner.hocon`: a fair visit planner for crowded places
   > such as festivals and stadiums. A front man hands requests to three AAOSA specialists. Five coded tools do
   > every sum: quiet hours in a free virtual queue, what a daily limit means on a surge day, a bus timetable that
   > keeps the gate calm, and one busy hour of departures by simulated annealing, compared with first come first
   > served. The pass code of a booking travels only in `sly_data`, so the model never sees it. No extra
   > dependencies, no network calls, 12 unit tests, ruff and pylint clean. It comes from my Open Agentic Web
   > Challenge entry, EqualView. Would you welcome it under `industry/`?

2. **Fork** the repository on GitHub (the Fork button), then clone your fork:

   ```bash
   git clone https://github.com/<your-user>/neuro-san-studio.git
   cd neuro-san-studio
   git checkout -b feature/crowd-visit-planner
   ```

3. **Copy this folder in**, without `README.md` and `HEADER.txt`:

   ```bash
   cp -r <equalview>/contrib/neuro-san-studio/registries .
   cp -r <equalview>/contrib/neuro-san-studio/coded_tools .
   cp -r <equalview>/contrib/neuro-san-studio/tests .
   cp -r <equalview>/contrib/neuro-san-studio/docs .
   ```

4. **Add the network to the manifest.** In `registries/industry/manifest.hocon`, in alphabetical order:

   ```hocon
   "industry/crowd_visit_planner.hocon": true,
   ```

   Then list it in `docs/examples.md`, under "Industry-Specific Examples", with a link in that section's contents:

   ```markdown
   ### Crowd Visit Planner

   [Crowd Visit Planner](examples/industry/crowd_visit_planner.md) gives crowded places a free, fair virtual queue,
   spaces arriving buses and plans a busy hour by simulated annealing. The pass code travels only in sly_data.

   **Tags:** `AAOSA`, `tool`, `sly_data`
   ```

5. **Check it in the fork:**

   ```bash
   make install          # or: pip install -r requirements.txt -r requirements-build.txt
   make lint && make lint-tests
   python -m pytest tests/coded_tools/industry/crowd_visit_planner
   ns run                # then pick industry/crowd_visit_planner in nsflow and try the sample queries
   ```

6. **Commit as yourself.** Your global git name is already `Pavan Manjunath`. Check before you commit:

   ```bash
   git config user.name          # must print: Pavan Manjunath
   git add registries coded_tools tests docs
   git commit -m "Add Crowd Visit Planner industry example with AAOSA, coded tools and sly_data"
   git push -u origin feature/crowd-visit-planner
   ```

   The commit carries only your name and the email in your own git settings. Add no co-author line.

7. **Open the pull request** from your branch, with the upstream template. A draft:

   > ## Description
   > Adds the Crowd Visit Planner, an industry example for places that draw big crowds. A front man
   > (`visit_planner`) hands requests to three AAOSA specialists. Five coded tools do every sum, so the agents
   > never invent times, waits or counts. The pass code of a booking travels only in `sly_data`
   > (`allow.to_upstream`), so the model never sees it.
   >
   > ## Impact
   > A new network and its tools under `industry/`. No new dependencies and no change to existing code.
   >
   > ## Type of Change
   > - [x] New agent / tool
   > - [x] Documentation
   >
   > ## Checklist
   > - [x] Tested locally
   > - [x] Added/updated tests
   > - [x] Updated relevant documentation
   > - [x] No new dependencies

## Licence

Upstream is Apache 2.0, and its pull request template says a contribution is made under that licence. Every source
file here carries the header the project uses on all its files, followed by the line `Contributed by Pavan Manjunath`.
Your name is also in the commit and in the example page. If you want different wording in the header, ask the
maintainers in the Discussion before you open the pull request.
