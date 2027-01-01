# Contributing

## Welcome

Thank you for your interest in EqualView. It is a simulation of crowd planning, made of two open agentic websites and an optional Python server. Bug reports, fixes, tests, documentation and research extensions are all welcome, as long as they keep the project honest: it is a simulation with example numbers, and it must say so.

Please read the [Code of Conduct](CODE_OF_CONDUCT.md) first. For security problems, follow [SECURITY.md](SECURITY.md) and do not open a public issue.

## Ways to contribute

- **Bug fixes.** Something in the websites, the agents, the server or the tests does not work as documented.
- **Features.** New page functions for the agents, new views, or new planning models.
- **Research extensions.** Other schedulers for the pod problem, other bus-spacing rules, or better crowd and energy models.
- **Benchmark additions.** New problem sizes or baselines in [benchmarks/](benchmarks/README.md), with the commands to rerun them.
- **Adapters.** Ways to feed the models with a real site's own limits and timetables. Licensing and privacy rules are under [Data contributions](#data-contributions).
- **Documentation.** Clearer steps, corrections, translations.
- **Tests.** Cases that the present tests miss, especially refusals and limits.
- **Reproducibility checks.** Rerun the benchmarks on your computer and report what you get, even when it matches.

## Development setup

You need [Node.js 22 or newer](https://nodejs.org) and, for the optional server, [Python 3.10 or newer](https://www.python.org).

```shell
git clone https://github.com/<your-account>/Plan_View_Edge_IoT_Web_AI_Agents.git
cd Plan_View_Edge_IoT_Web_AI_Agents
npm install                       # Playwright, for the browser tests only
npm test                          # build check, unit, simulation and documented-number tests
npm start                         # EqualView on http://127.0.0.1:8080, the bus desk on http://localhost:8081
```

For the server:

```shell
python -m venv server/.venv
server/.venv/Scripts/python -m pip install -r server/requirements-dev.txt    # Windows
server/.venv/bin/python -m pip install -r server/requirements-dev.txt        # macOS and Linux
cd server
.venv/Scripts/python -m pytest                                              # macOS and Linux: .venv/bin/python -m pytest
```

On Windows, if `pip` fails on long paths, create the virtual environment in a short folder such as `C:\evv` and use that Python instead.

## Forking

1. Press **Fork** on the repository's GitHub page.
2. Clone your fork, as above.
3. Add the original repository as `upstream`, so you can keep your fork up to date:

   ```shell
   git remote add upstream https://github.com/pavangemmanjunath-cell/Plan_View_Edge_IoT_Web_AI_Agents.git
   git fetch upstream
   git merge upstream/main
   ```

## Branch naming

| Kind of change | Branch name |
| --- | --- |
| New capability | `feature/<description>` |
| Bug fix | `fix/<description>` |
| Documentation | `docs/<description>` |
| Research extension | `research/<description>` |
| Benchmark | `benchmark/<description>` |

Use short, lowercase words joined by hyphens, for example `fix/bus-desk-reset`.

## Making changes

The project's rules are in [CLAUDE.md](CLAUDE.md). The most important ones:

- **Business rules live in `web/src/`**, never in agent instructions. Agents state only facts that a function returned.
- **A new agent function goes in three places:** `web/site-actions.js`, `actions.agentTools` in `web/agent-manifest.json`, and the `tools` of the agent that uses it in `web/equalview_control.hocon`. A test checks this.
- **Anything that changes the site asks first.** Give it `effect: "irreversible"`, words in `DIALOGS` and details in `reviewDetails` in `web/site.js`.
- **A function that refuses returns `{ ok: false, reason }`** and changes nothing. It does not throw.
- **`web/src/engine.js` and `server/app/engine.py` must give the same results.** A test compares them.
- **The bridge shares reads only.** Never share a write with every site.
- **The websites must work with the server off.** `web/src/api.js` falls back to the browser model.
- **Run `npm run build`** after any change to a `.hocon` file or an `agent-manifest.json`. Never edit the built files by hand: `runtime/`, `*.network.json`, `agent-mcp.json`, `.well-known/`, `bridge/action-bridge.html` and `bridge/agent-manifest.json`.
- **If the import map in `web/index.html` changes,** update its sha256 in the Content Security Policy. A test checks this.

Coding style: plain JavaScript modules with no build step and no new dependencies unless they are needed. Python follows the existing server code. Keep comments in short, plain sentences.

### Content rules

- Say that it is a simulation. Do not claim that anything is certified, deployed or endorsed.
- No images or names of a specific deity, no real place of worship as a customer, and no news text or news figures on the websites.
- Never put an API key, a password or personal data in the repository.

## Testing

Before you open a pull request, run:

```shell
npm test                 # required
npm run test:e2e         # required when you change a page, an agent or the server integration
cd server && python -m pytest   # required when you change server/
npm run bench            # only when you change a planning model; commit the new benchmarks/results/
```

Add tests for what you change. A test should check a rule or a documented number, not only raise the coverage.

## Documentation

A new capability needs:

- a line in [CHANGELOG.md](CHANGELOG.md) under **Unreleased**;
- the matching section of [README.md](README.md) or [ARCHITECTURE.md](ARCHITECTURE.md) updated;
- if a number in the documents changes, the same number updated in `tests/documented-numbers.test.mjs`.

## Research contributions

A pull request that adds or changes a model should say, in its description:

- **the research problem** it addresses;
- **the proposed method,** in enough detail to reimplement;
- **the assumptions,** especially any value that is assumed rather than measured;
- **the evaluation:** the baseline, the metric, the problem sizes, the seeds and the commands;
- **supporting references,** where the method comes from published work.

Report results that are worse, too. A method that loses to first come, first served on some sizes is still worth knowing about.

## Pull request process

1. Fork the repository.
2. Create a branch with a name from the table above.
3. Make your change, following the rules above.
4. Run the tests.
5. Update the documentation and the changelog.
6. Open a pull request and fill in the template.

A maintainer reviews it. Small fixes may be merged quickly. Larger changes may need discussion first, so for a large change, please open an issue before you start.

## Data contributions

Only data you have the right to share may be added. Do not contribute:

- proprietary datasets;
- private customer data;
- confidential company data;
- personal data of any kind without the people's authorisation;
- copyrighted datasets without redistribution rights;
- news text or figures for the websites.

Synthetic or simulated data is welcome when it is labelled as such, with the code that makes it.

## Contributor attribution

Every merged contribution is recorded in the git history under the contributor's name. Contributors are listed in [AUTHORS.md](AUTHORS.md) with the kind of contribution (software, methodology, validation, documentation, testing, data or visualisation). Authorship of a paper about the project is decided separately, by the contribution to that paper. It is not given automatically for a code contribution.

By contributing, you agree that your contribution is licensed under the [Apache License 2.0](LICENSE), like the rest of the project.
