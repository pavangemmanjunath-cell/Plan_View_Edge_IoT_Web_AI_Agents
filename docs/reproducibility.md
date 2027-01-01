# Reproducibility guide

Every command on this page was run on 1 January 2027, on the computer listed below, and gave the result shown.

## Supported environment

| | Tested | Required |
| --- | --- | --- |
| Operating system | Windows 11 (x64) | Windows, macOS or Linux. The CI runs on Ubuntu |
| Node.js | v24.20.0 | 22 or newer |
| Python | 3.13.5 | 3.10 or newer, for the optional server and the exact optimum only |
| Browser | Google Chrome | A current Chromium-based browser, Firefox or Safari for the websites. Chromium or Chrome for the browser tests |
| Hardware | 13th Gen Intel Core i7-1355U laptop | Any recent computer. A GPU makes the 3D view smoother, but is not needed |

No GPU, no AI key and no internet access are needed for the tests, the example or the benchmarks.

## Installation

```shell
git clone https://github.com/pavangemmanjunath-cell/Plan_View_Edge_IoT_Web_AI_Agents.git
cd Plan_View_Edge_IoT_Web_AI_Agents
npm install                  # Playwright only; the websites have no build step and no runtime dependencies
```

For the server and the exact optimum:

```shell
python -m venv .venv
.venv/Scripts/python -m pip install -r server/requirements-dev.txt -r benchmarks/requirements.txt    # Windows
.venv/bin/python -m pip install -r server/requirements-dev.txt -r benchmarks/requirements.txt        # macOS and Linux
```

On Windows, if `pip` fails because the project folder's path is long, create the virtual environment in a short folder such as `C:\evv`.

## Dependencies

| Part | Dependencies | Pinned by |
| --- | --- | --- |
| Websites | None at run time. React, htm and three.js are included in `web/vendor/`, and the challenge's runtime in `runtime/` | The files in the repository |
| Tests | Playwright (`^1.66.1`) for the browser tests only | `package-lock.json` |
| Server | FastAPI, Uvicorn, Pydantic, HTTPX. Tests: NumPy, pytest | Ranges in `server/requirements*.txt` |
| Exact optimum | NumPy, SciPy 1.11 or newer (tested with 1.18.1) | Ranges in `benchmarks/requirements.txt` |

## Dataset preparation

None. There is no external dataset. Every input is an example value in the code. See [README.md](../README.md#dataset).

## Configuration

- No configuration is needed for the tests, the example or the benchmarks.
- To run the websites locally, `npm start` uses the local addresses in `web/config.js` and `tools/addresses.json`. `npm run connect -- --local` restores them.
- The server reads every setting from environment variables, listed in `server/app/settings.py` and `server/.env.example`. Without `AI_KEY`, its AI gateway is off.

## Random seeds

| Where | Seed |
| --- | --- |
| Pod problem generator (`podProblem`) | 7 |
| Annealers on the website (`planPods`) | 1 |
| Benchmarks (`benchmarks/run.mjs`) | 1, 2, 3, 4, 5 |
| Seeded simulation tests | `SIM_SEED`, default 20270111 |
| Day simulation, bus spacing, gate queue, energy, alarm planner | No random numbers |

To rerun the simulation tests with another seed: `SIM_SEED=123 npm test` (in PowerShell: `$env:SIM_SEED=123; npm test`).

## Reproduce the core example

```shell
npm run example
```

Expected: the output in [examples/README.md](../examples/README.md), identical on every run. Time: about 1 second.

## Reproduce the experiments

```shell
npm run bench                                   # about 6 seconds
python benchmarks/exact_optimum.py              # a few seconds, needs SciPy
```

Expected: the tables in [benchmarks/README.md](../benchmarks/README.md). The scores and bus numbers should be identical. Only the run times depend on the computer.

## Expected outputs

| Command | Writes |
| --- | --- |
| `npm run bench` | `benchmarks/results/pod-planner.json`, `bus-spacing.json`, `pod-instances.json` |
| `python benchmarks/exact_optimum.py` | `benchmarks/results/exact-optimum.json` |
| `npm run test:e2e` | Screenshots in `test-results/` |

## Evaluation commands

| Command | Result on 1 January 2027 |
| --- | --- |
| `npm test` | 38 / 38 pass |
| `npm run test:e2e` | 23 / 23 pass |
| `python -m pytest` in `server/` | 33 pass |
| `pytest tests/coded_tools/industry/crowd_visit_planner` in a neuro-san-studio clone with `neuro-san` 0.7.32 | 12 / 12 pass (see [contrib/neuro-san-studio/](../contrib/neuro-san-studio/README.md)) |
| `node conformance/check_site.mjs <site> --local-site --scripted-only` from [cognizant-ai-labs/agentic-web](https://github.com/cognizant-ai-labs/agentic-web), with `npm start` running | Stage 1 PASS on both sites |

## Troubleshooting

- **Port 8000 is taken.** Another program uses the server's port. Stop it, or run the websites without the server: they fall back to the browser model.
- **The browser tests time out on the bus desk call.** Headless Chrome without a GPU draws the 3D view in software, which can slow the bus desk's bridge frame. Run them on a computer with a GPU, or close other heavy programs.
- **`localhost` does not answer.** A browser may try IPv6 first. `npm start` also serves the bus desk on `::1`.
- **`pip` fails with a long path error on Windows.** Use a virtual environment in a short folder.
- **Playwright cannot find a browser.** Run `npx playwright install chromium`, or install Google Chrome.

## Known sources of non-determinism

- Run times in the benchmarks.
- The AI agents' wording, and their choice of function, when a real language model is used. The agent tests use a scripted model to avoid this.
- Dates: the virtual queue offers the next seven days from today. The tests fix the date.
- The 3D view's frame rate.

## Reproducibility limitations

- The browser tests and the benchmarks are not run in CI. Only `npm test`, the example and the server tests are.
- The challenge's conformance check needs the challenge's own repository, and its real-model check (P2) needs an Otari key. P2 has not been run.
- The demonstration film in `film/` needs Blender, large voice models and FFmpeg. Its scripts contain the folders of the computer they ran on, so they will not run unchanged elsewhere. The film is not needed to reproduce any result.
