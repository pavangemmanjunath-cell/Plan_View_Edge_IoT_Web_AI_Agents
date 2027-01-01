# EqualView and Neuro SAN

[Neuro SAN](https://github.com/cognizant-ai-lab/neuro-san) is Cognizant's framework for networks of agents. Each
network is declared in a HOCON file. [neuro-san-studio](https://github.com/cognizant-ai-lab/neuro-san-studio) is its
playground, with 98 example networks. The Open Agentic Web Challenge runs the same HOCON format in the
visitor's browser, and both EqualView networks are written in it.

This page covers three things:

- how EqualView maps onto each part of Neuro SAN's high-level architecture;
- what the browser version cannot do, and how EqualView handles that instead;
- what we can give back to neuro-san-studio, and how.

![EqualView drawn as a Neuro SAN agent network](DEVPOST/images/16-architecture-neuro-san-view.png)

The picture is [DEVPOST/images/16-architecture-neuro-san-view.png](DEVPOST/images/16-architecture-neuro-san-view.png).
Its source is [DEVPOST/source/architecture-neuro-san.html](DEVPOST/source/architecture-neuro-san.html), and
`node tools/devpost-images.mjs` draws it again.

## 1. How each part maps

Neuro SAN's architecture picture shows a user, a front man agent with an LLM, logs, sly data and a toolbox,
specialist agents, and an external agent network. EqualView has each of these, as follows.

| Neuro SAN part | In EqualView | Where |
|---|---|---|
| **Agent network in HOCON** | `equalview_control.hocon`, with 7 agents, and `arrival_bus_desk.hocon`, with 1. Both are published as data-only JSON | `web/`, `bus-desk/` |
| **Front man**: the first agent, with no function parameters | `site_coordinator` on EqualView, and `bus_desk_agent` on the bus desk | first entry of `tools` |
| **Specialist agents** | `virtual_queue_agent`, `crowd_planner`, `pod_optimizer`, `energy_manager`, `safety_dispatcher`, `visitor_helper` | `tools` of the front man |
| **LLM** (`llm_config`) | `alibaba/qwen3.8-flash` through the Otari router by default. The visitor can pick another model or bring their own key | `llm_config`, `llm_router` in the manifest |
| **Toolbox**: coded tools and API calls | 35 page functions: 31 on EqualView and 4 on the bus desk. Each has a JSON schema and an `effect` | `web/site-actions.js`, `bus-desk/site-actions.js` |
| **External agent network** | The Arrival Bus Desk. EqualView's front man names it by URL, `…/arrival_bus_desk`, the way a Neuro SAN network names an external agent | last entry of the front man's `tools` |
| **Inter-agent communication** | Inside a network, the front man calls specialists as tools. Between sites, the runtime's partner bridge calls the other site by URL, and only after the visitor clicks Allow | spec §3.2; `link_labels` |
| **Logs** | The Agents page shows each call in order. The runtime also has a developer panel. No chat is stored on a server | `web/src/agentsmap.js` |
| **Metadata** (description, sample_queries) | 11 sample questions for EqualView and 5 for the bus desk | `metadata` |
| **commondefs.replacement_strings** | `{ground}`, `{results}` and `{pictures}`, shared by every agent | `commondefs` |

## 2. What the browser runtime does not do, and what EqualView does instead

We searched the challenge's runtime bundle for `sly_data` and AAOSA and found no match for either. So the browser
version cannot use them. EqualView keeps to the ideas behind them another way.

| Neuro SAN feature | Why it matters | What EqualView does in the browser |
|---|---|---|
| **Sly data**: private data that code sees and the LLM does not | Secrets and identities stay out of the chat | The page keeps its own state. Functions hand the model only their results. A pass holds no name or number. The visitor's key goes only to the router they chose. Other sites get reads only |
| **AAOSA**: each specialist says how well it fits, then the best one answers | Routing by the specialists, not by a long prompt | The front man's instructions say which specialist handles what. Every fact comes from a function, so a wrong route shows up as a refusal, not as an invented answer |
| **Coded tools in Python** (`"class": "module.Class"`) | Business rules in code, with tests | The rules are in `web/src/` as JavaScript. The same model is in Python in `server/app/engine.py`, and a test checks that both give the same results |

The contribution in section 3 uses both sly data and AAOSA, so the same ideas run on a real Neuro SAN server too.

## 3. What we can give back

We read the registries in neuro-san-studio 0.7.32. Their industry examples cover airlines, banking, retail, telco,
insurance and travel booking. We found none about **crowds**: fair queues, daily limits, arrival spacing or scheduling
a busy hour. EqualView has all of these, and it already has tests. Three contributions follow from that, the first
one ready now.

### 3.1 Ready now: the Crowd Visit Planner industry example

In [contrib/neuro-san-studio/](../contrib/neuro-san-studio/README.md), with the same paths as upstream:

- **`registries/industry/crowd_visit_planner.hocon`**: the front man `visit_planner`, with three AAOSA specialists:
  `queue_desk`, `crowd_planner` and `bus_desk`.
- **Five coded tools**, ported from EqualView's JavaScript to Python:
    - `FindVisitTimes` and `BookVisitTime`. **The pass code goes into `sly_data` only.** The front man sends it to the
      client through `allow.to_upstream`. The model never sees the code, so it cannot repeat, leak or invent one.
      We found no current example that keeps a booking code away from the model. `coffee_finder_advanced`, for
      instance, returns its order IDs through the chat.
    - `SurgeArithmetic`: what a daily limit means on a surge day.
    - `BusSpacer`: holds buses at their start so the gate is not overrun, and simulates the gate queue minute by
      minute. Its numbers match the browser bus desk exactly.
    - `DepartureAnnealer`: plans a busy hour by simulated annealing. It also solves first come first served and
      returns both, so the agent explains a comparison. For 4,000 people arriving in bus waves on 2 levels, the
      longest wait falls from 15 to 10 minutes, and the groups waiting 10 minutes or more from 16 to 11.
- **Fair rules in code, not only in the prompts**: passes are free, nobody pays to go first, and step-free groups
  always use level 1.
- **12 unit tests, 98% coverage, ruff clean, pylint 10/10**, all with upstream's settings. neuro-san's own
  restorer and validators accept the network.
- **An example page** in upstream's format.

### 3.2 Next: a guide to publishing a network on the open agentic web

A page for `docs/`. It would show how to take a studio network to a website the challenge's runtime can run:

- publish the HOCON as data-only JSON;
- replace coded tools with page functions;
- link to another site by URL with `link_labels`;
- map `sly_data` to page state.

EqualView is the worked example. This is for after the challenge, and only if the maintainers want it.

### 3.3 Later: simulated quantum annealing as a shared coded tool

EqualView's pod planner also runs simulated quantum annealing (path-integral Monte Carlo), on an ordinary computer.
We could offer it as a general scheduling tool under `coded_tools/tools/`, with the caveat that no quantum hardware is
used. Ask in the Discussion first.

## 4. How to contribute

The full steps are in [contrib/neuro-san-studio/README.md](../contrib/neuro-san-studio/README.md). In short:

1. Open a Discussion upstream, because CONTRIBUTING.md asks for one before a new idea. A draft text is in the README.
2. Fork `cognizant-ai-lab/neuro-san-studio` on GitHub. Make the branch `feature/crowd-visit-planner`.
3. Copy the folder in, add one line to `registries/industry/manifest.hocon`, and list the example in
   `docs/examples.md`.
4. Run `make lint`, `make lint-tests` and the tests. Try the sample queries in nsflow with your own model key.
5. Commit as **Pavan Manjunath**, your git name, with no co-author line. Push, then open the pull request with the
   upstream template. A draft is in the README.

Nothing has been forked, pushed or posted yet. Each of those steps is yours to take, under your own GitHub account.

## 5. Terms used

- **Front man**: the agent that talks to the user. It is the first in `tools` and has no function parameters.
- **Coded tool**: a Python class a network calls like an agent, named with `"class": "module.Class"`.
- **Sly data**: a dictionary that travels with a request, seen by code and never by the model. `allow` rules say
  what may go up to the client or down to other agents.
- **AAOSA**: Neuro SAN's routing pattern. Each specialist first says whether and how well it can help, then the
  best ones answer.
- **External agent network**: another network, named in `tools` by its path or URL.
